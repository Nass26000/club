-- =====================================================================
-- CLUB XI — 0019 · plus personne n'écrit d'actu : elles se font toutes seules (D88)
--
-- Nassim (3 décembre 2026), après avoir vu le module « Actus du club » de la
-- 0018 : « l'accès aux informations du club se fera tout seul ». L'onglet
-- Actus du supporter se remplit désormais à partir des matchs et du classement
-- du club, calculés à la volée par l'application (rien n'est stocké), et de
-- liens vers les sites officiels (FFF, Ligue, District).
--
-- Ce que fait cette migration :
--   · plus aucune écriture dans `actualites` (ni le responsable, ni les
--     entraîneurs, ni personne) ;
--   · plus de lecture des actus écrites par les supporters
--     (`supporter_actualites`).
--
-- Non destructive : la table `actualites`, ses lignes (des actus d'essai), sa
-- politique de lecture et la fonction restent en place, seulement fermées ;
-- seules ses trois politiques d'écriture, devenues sans usage, sont retirées.
-- Retour en arrière (rend les droits de la 0018 ; ses trois politiques
-- d'écriture se recréent en rejouant sa section « 3. Les actualités ») :
--   grant insert (id, club_id, titre, texte, publie_le) on table public.actualites to authenticated;
--   grant update (titre, texte, publie_le, archive_le) on table public.actualites to authenticated;
--   grant delete on table public.actualites to authenticated;
--   grant execute on function public.supporter_actualites(uuid) to authenticated;
-- Suppose 0018 jouée.
-- =====================================================================

revoke insert, update, delete on table public.actualites from public, anon, authenticated;
revoke execute on function public.supporter_actualites(uuid) from public, anon, authenticated;

-- Les règles d'écriture de la 0018 n'ont plus d'usage : on les retire aussi,
-- pour qu'un droit rendu un jour par erreur ne rouvre rien. La lecture des
-- membres (actus d'essai) reste. Aucune donnée n'est touchée.
drop policy if exists "actualites : écriture du staff" on public.actualites;
drop policy if exists "actualites : modification du staff" on public.actualites;
drop policy if exists "actualites : suppression du staff" on public.actualites;

comment on table public.actualites is
  'D87, fermée par D88 (0019) : plus personne n''écrit d''actu, les actus du supporter sont calculées depuis les matchs et le classement. Gardée pour ne rien détruire.';
