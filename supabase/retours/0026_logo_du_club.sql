-- =====================================================================
-- CLUB XI — retour en arrière de la 0026 (le logo du club, D110)
--
-- SQL exact, à jouer D'UN BLOC (éditeur SQL de Supabase), seulement si l'on
-- veut défaire la 0026. Supabase refuse d'effacer par une requête SQL un
-- fichier OU un compartiment du stockage : APRÈS ce bloc, dans l'onglet
-- Storage de Supabase, vider puis supprimer le compartiment `logos-clubs`.
-- Ce fichier n'est PAS une migration : il n'est pas dans `migrations/`.
-- =====================================================================

begin;

drop policy if exists "logo_club_lecture" on storage.objects;
drop policy if exists "logo_club_depot" on storage.objects;
drop policy if exists "logo_club_remplacement" on storage.objects;
drop policy if exists "logo_club_retrait" on storage.objects;

drop function if exists public.club_du_logo(text);

revoke update (logo_le) on table public.clubs from authenticated;
alter table public.clubs drop column if exists logo_le;

commit;
