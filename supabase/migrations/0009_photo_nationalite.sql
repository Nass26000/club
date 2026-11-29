-- =====================================================================
-- CLUB XI — 0009 · la photo et la nationalité du joueur
--
-- Demandées par Nassim le 29 novembre 2026 pour la fenêtre joueur de
-- l'onglet « Gestion d'équipe » (capture 2 : photo, nom, drapeau).
-- Décision D65.
--
-- Deux principes :
--   · la photo est une donnée personnelle : compartiment PRIVÉ, lu
--     seulement par qui a déjà le droit de voir la fiche (même règle que
--     la ligne `joueurs`), écrit seulement par qui peut la modifier ;
--   · son emplacement ne se choisit pas : c'est toujours
--     `{club_id}/{joueur_id}.webp`. La base ne garde que la DATE du dépôt
--     (`photo_le`), jamais un chemin libre qui pourrait viser la photo
--     d'un autre club.
--
-- Suppose 0003, 0004 et 0008 déjà jouées.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Colonnes
-- ---------------------------------------------------------------------

alter table public.joueurs
  add column if not exists nationalite text;
alter table public.joueurs
  add column if not exists photo_le timestamptz;

-- Le code pays ISO 3166-1 à deux lettres (FR, DZ, MA, SN…). Le nom du pays
-- et le drapeau se déduisent du code à l'affichage : on ne stocke pas un
-- texte libre qui s'écrirait de trois façons.
alter table public.joueurs
  drop constraint if exists joueur_nationalite_code_iso;
alter table public.joueurs
  add constraint joueur_nationalite_code_iso
  check (nationalite is null or nationalite ~ '^[A-Z]{2}$');

comment on column public.joueurs.nationalite is
  'Code pays ISO 3166-1 alpha-2. Facultatif : NULL = non renseignée.';
comment on column public.joueurs.photo_le is
  'Date du dépôt de la photo, dans photos-joueurs/{club_id}/{id}.webp. NULL = pas de photo.';

-- Même liste de droits que les autres champs de la fiche : le staff qui
-- modifie la fiche peut les renseigner (politique « joueur_modification_par_le_staff »).
grant update (nationalite, photo_le) on table public.joueurs to authenticated;
grant insert (nationalite, photo_le) on table public.joueurs to authenticated;

-- ---------------------------------------------------------------------
-- 2. Le compartiment de stockage
-- ---------------------------------------------------------------------

-- Privé : aucune adresse publique. L'application demande une adresse
-- signée, valable une heure, que seule une personne autorisée obtient.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos-joueurs', 'photos-joueurs', false, 1048576,
        array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Le joueur que désigne un nom de fichier, ou NULL si le nom n'a pas
-- EXACTEMENT la forme `{club_id}/{joueur_id}.webp` ou si le club du chemin
-- n'est pas celui de la fiche. C'est ce qui empêche de déposer une photo
-- dans le dossier d'un autre club, ou sous un nom qui ne vise personne.
--
-- On vérifie la forme AVANT de convertir en uuid : un nom mal formé doit
-- rendre NULL (refus), pas faire échouer la requête. D'où le plpgsql : en SQL,
-- PostgreSQL ne garantit pas l'ordre des conditions d'un `where`, et pourrait
-- convertir avant de tester. Or la politique de lecture passe sur CHAQUE
-- fichier du stockage : un seul nom étranger (le `.emptyFolderPlaceholder` du
-- tableau de bord, une vidéo) ferait échouer toute lecture.
create or replace function public.joueur_de_la_photo(p_nom text)
returns uuid
language plpgsql
security definer
set search_path = ''
stable
as $$
begin
  if p_nom is null
     or p_nom !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$' then
    return null;
  end if;

  return (
    select j.id
    from public.joueurs j
    where j.id = replace(split_part(p_nom, '/', 2), '.webp', '')::uuid
      and j.club_id = split_part(p_nom, '/', 1)::uuid
  );
end;
$$;

revoke all on function public.joueur_de_la_photo(text) from public, anon;
grant execute on function public.joueur_de_la_photo(text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Les politiques sur les fichiers
-- ---------------------------------------------------------------------

-- Lire : la même règle que la fiche (titulaire, responsable, entraîneur
-- de ses équipes). Aucune photo ne passe d'un club à l'autre.
drop policy if exists "photo_joueur_lecture" on storage.objects;
create policy "photo_joueur_lecture"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'photos-joueurs'
    and public.voit_le_joueur(public.joueur_de_la_photo(name))
  );

-- Déposer, remplacer, retirer : qui peut modifier la fiche.
drop policy if exists "photo_joueur_depot" on storage.objects;
create policy "photo_joueur_depot"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos-joueurs'
    and public.modifie_le_joueur(public.joueur_de_la_photo(name))
  );

drop policy if exists "photo_joueur_remplacement" on storage.objects;
create policy "photo_joueur_remplacement"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'photos-joueurs'
    and public.modifie_le_joueur(public.joueur_de_la_photo(name))
  )
  with check (
    bucket_id = 'photos-joueurs'
    and public.modifie_le_joueur(public.joueur_de_la_photo(name))
  );

drop policy if exists "photo_joueur_retrait" on storage.objects;
create policy "photo_joueur_retrait"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'photos-joueurs'
    and public.modifie_le_joueur(public.joueur_de_la_photo(name))
  );
