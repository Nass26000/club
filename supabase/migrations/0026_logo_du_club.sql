-- =====================================================================
-- CLUB XI — 0026 · le logo du club (D110)
--
-- Nassim (10 décembre 2026) : le logo de SON club (le FCM), à côté du nom
-- du club dans l'application, et dans la fiche du club, déposé par le
-- responsable comme une photo de joueur.
--
-- Même construction que la photo du joueur (0009) :
--   · compartiment PRIVÉ `logos-clubs` : aucune adresse publique, une
--     adresse signée d'une heure, que seul un membre du club obtient ;
--   · l'emplacement ne se choisit pas : toujours `{club_id}/logo.webp`. La
--     base ne garde que la DATE du dépôt (`clubs.logo_le`), jamais un chemin
--     libre qui pourrait viser le dossier d'un autre club ;
--   · lire : les membres du club (même règle que la ligne `clubs`) ;
--     déposer, remplacer, retirer : le responsable du club seul ;
--   · WebP ou JPEG, 512 Ko au plus (le navigateur réduit l'image à 512 px).
--     Jamais de SVG déposé : un SVG peut porter du code.
--   · `clubs.logo_le` est journalisé par le déclencheur `journaliser` déjà
--     posé sur `clubs` (0002).
--
-- Le logo n'est PAS montré aux supporters ni aux autres clubs (règle « aucun
-- logo de club tiers ») : seulement aux membres du club.
--
-- Non destructive : une colonne ajoutée, un compartiment, une fonction et
-- quatre règles. Retour en arrière : `supabase/retours/0026_logo_du_club.sql`.
--
-- Suppose 0002 jouée.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. La date du dépôt
-- ---------------------------------------------------------------------

alter table public.clubs
  add column if not exists logo_le timestamptz;

comment on column public.clubs.logo_le is
  'Date du dépôt du logo, dans logos-clubs/{id}/logo.webp. NULL = pas de logo.';

-- Le responsable la modifie (politique « club_modification_par_le_responsable »).
grant update (logo_le) on table public.clubs to authenticated;

-- ---------------------------------------------------------------------
-- 2. Le compartiment de stockage
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos-clubs', 'logos-clubs', false, 524288,
        array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Le club que désigne un nom de fichier, ou NULL si le nom n'a pas EXACTEMENT
-- la forme `{club_id}/logo.webp`. La forme est vérifiée AVANT la conversion en
-- uuid (plpgsql) : un nom étranger rend NULL, il ne fait pas échouer la
-- lecture des autres fichiers (voir 0009). Elle ne lit aucune table (et ne dit
-- donc pas si un club existe) : `est_membre` et `a_role` répondent « non »
-- pour un club qui n'existe pas.
create or replace function public.club_du_logo(p_nom text)
returns uuid
language plpgsql
set search_path = ''
immutable
as $$
begin
  if p_nom is null
     or p_nom !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/logo\.webp$' then
    return null;
  end if;

  return split_part(p_nom, '/', 1)::uuid;
end;
$$;

revoke all on function public.club_du_logo(text) from public, anon;
grant execute on function public.club_du_logo(text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Les politiques sur les fichiers
-- ---------------------------------------------------------------------

-- Lire : les membres du club. Aucun logo ne passe d'un club à l'autre.
drop policy if exists "logo_club_lecture" on storage.objects;
create policy "logo_club_lecture"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'logos-clubs'
    and public.est_membre(public.club_du_logo(name))
  );

-- Déposer, remplacer, retirer : le responsable du club.
drop policy if exists "logo_club_depot" on storage.objects;
create policy "logo_club_depot"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'logos-clubs'
    and public.a_role(public.club_du_logo(name), 'responsable')
  );

drop policy if exists "logo_club_remplacement" on storage.objects;
create policy "logo_club_remplacement"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'logos-clubs'
    and public.a_role(public.club_du_logo(name), 'responsable')
  )
  with check (
    bucket_id = 'logos-clubs'
    and public.a_role(public.club_du_logo(name), 'responsable')
  );

drop policy if exists "logo_club_retrait" on storage.objects;
create policy "logo_club_retrait"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'logos-clubs'
    and public.a_role(public.club_du_logo(name), 'responsable')
  );
