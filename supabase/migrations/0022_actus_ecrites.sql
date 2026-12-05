-- =====================================================================
-- CLUB XI — 0022 · le staff peut de nouveau écrire une actu (D96)
--
-- Nassim (5 décembre 2026) : « dans FCM / Actus / Actu club, crée la
-- possibilité de créer une actu ». L'Actu club des supporters garde ses actus
-- calculées depuis les matchs et le classement (D88), et reçoit en plus les
-- actus écrites par le staff du club (responsable et entraîneurs, comme D87).
--
-- Ce que fait cette migration : elle rouvre ce que la 0019 avait fermé, à
-- l'identique de la 0018 (section « 3. Les actualités du club ») :
--   · l'écriture dans `actualites` (responsable et entraîneurs du club) ;
--   · la lecture des actus publiées par les supporters (`supporter_actualites`,
--     colonnes listées, club publié seulement, jamais `anon`).
-- Les garde-fous de la table n'ont jamais bougé : titre 1 à 120 caractères,
-- texte 1 à 2 000, ni adresse e-mail ni numéro de téléphone, journal.
--
-- Non destructive : aucune table touchée ; les anciennes actus d'essai sont
-- seulement archivées (jamais effacées), voir plus bas.
-- Retour en arrière : rejouer la 0019 (elle referme tout, sans rien détruire).
-- Suppose 0018 et 0019 jouées.
-- =====================================================================

grant insert (id, club_id, titre, texte, publie_le) on table public.actualites to authenticated;
grant update (titre, texte, publie_le, archive_le) on table public.actualites to authenticated;
grant delete on table public.actualites to authenticated;

drop policy if exists "actualites : écriture du staff" on public.actualites;
create policy "actualites : écriture du staff" on public.actualites
  for insert to authenticated
  with check (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'));

drop policy if exists "actualites : modification du staff" on public.actualites;
create policy "actualites : modification du staff" on public.actualites
  for update to authenticated
  using (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'))
  with check (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'));

drop policy if exists "actualites : suppression du staff" on public.actualites;
create policy "actualites : suppression du staff" on public.actualites
  for delete to authenticated
  using (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'));

-- Les actus écrites avant la fermeture (0019) étaient des actus d'essai : on les
-- archive, pour qu'aucune ne réapparaisse chez les supporters à la réouverture.
-- Rien n'est effacé ; le journal garde la trace (déclencheur `journaliser`).
-- Retour en arrière de cette seule ligne : remettre `archive_le` à null pour les
-- lignes que le journal montre archivées ce jour-là.
update public.actualites
   set archive_le = now()
 where archive_le is null
   and cree_le < timestamptz '2026-12-05 00:00:00+01';

-- La lecture des supporters : la fonction de la 0018, inchangée, rouverte.
revoke all on function public.supporter_actualites(uuid) from public, anon;
grant execute on function public.supporter_actualites(uuid) to authenticated;

comment on table public.actualites is
  'D87, fermée par D88 (0019), rouverte par D96 (0022) : les actus écrites par le staff (responsable, entraîneurs), lues par les supporters par supporter_actualites(). Ni e-mail ni téléphone.';
