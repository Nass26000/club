-- CLUB XI — Palier 0-1 — table du compte
--
-- `profiles` est la table du COMPTE, pas une table métier : elle n'a donc pas de
-- `club_id`. La première table métier et son `club_id` arrivent au palier 2
-- (docs/specs/palier-0-1.md).
--
-- Règle non négociable : RLS activée dans la même migration que la table.
-- Chacun lit et modifie sa propre ligne, et rien d'autre. Un visiteur non
-- connecté ne lit rien.

create table if not exists public.profiles (
  id      uuid primary key references auth.users (id) on delete cascade,
  nom     text not null check (char_length(btrim(nom)) between 1 and 80),
  cree_le timestamptz not null default now()
);

comment on table public.profiles is
  'Compte d''une personne. Pas de club_id : table du compte, pas table métier (palier 0-1).';

-- ---------------------------------------------------------------------------
-- Permissions : rien par défaut, puis le strict nécessaire.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;

-- Volontairement PAS de `force row level security` : le propriétaire de la table
-- resterait soumis aux politiques, et le déclencheur ci-dessous (qui crée la ligne
-- à l'inscription) serait refusé faute de politique d'insertion — toutes les
-- inscriptions échoueraient. Les rôles du navigateur, eux, restent entièrement
-- contraints par la RLS : c'est eux qui comptent.

revoke all on table public.profiles from public, anon, authenticated;

-- Une personne connectée peut lire sa ligne et corriger son nom.
-- Elle ne peut ni créer ni supprimer de ligne : c'est le déclencheur qui s'en charge.
grant select on table public.profiles to authenticated;
grant update (nom) on table public.profiles to authenticated;

drop policy if exists "profil_lecture_de_sa_ligne" on public.profiles;
create policy "profil_lecture_de_sa_ligne"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profil_modification_de_sa_ligne" on public.profiles;
create policy "profil_modification_de_sa_ligne"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Aucune politique d'insertion ni de suppression : elles sont donc interdites.
-- Aucune politique pour le rôle `anon` : un visiteur non connecté ne lit rien.

-- ---------------------------------------------------------------------------
-- Déclencheur : la ligne `profiles` naît avec le compte.
-- ---------------------------------------------------------------------------

create or replace function public.creer_profil_a_inscription()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- `raw_user_meta_data` vient du navigateur : on le borne ici, côté base.
  -- Sans cela, un nom trop long violerait la contrainte `check`, annulerait
  -- l'inscription entière et renverrait un message technique en anglais.
  insert into public.profiles (id, nom)
  values (
    new.id,
    left(
      coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'nom'), ''),
        -- Une inscription peut arriver sans adresse e-mail (lien magique,
        -- téléphone, fournisseur externe) : on ne laisse jamais `nom` à NULL.
        nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
        'membre-' || left(new.id::text, 8)
      ),
      80
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

comment on function public.creer_profil_a_inscription() is
  'Crée la ligne profiles à l''inscription. SECURITY DEFINER, search_path vide, aucune élévation de droits exposée.';

revoke all on function public.creer_profil_a_inscription() from public, anon, authenticated;

drop trigger if exists creer_profil_a_inscription on auth.users;
create trigger creer_profil_a_inscription
  after insert on auth.users
  for each row
  execute function public.creer_profil_a_inscription();
