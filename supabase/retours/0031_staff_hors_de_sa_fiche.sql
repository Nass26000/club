-- =====================================================================
-- CLUB XI — retour en arrière de la 0031 (le staff ne touche pas à sa
-- propre fiche, D128)
--
-- Remet les six règles telles que 0010, 0024 et 0028 les avaient écrites,
-- puis retire la fonction. À jouer AVANT un éventuel retour de la 0028.
-- Aucune donnée n'est touchée.
-- À jouer D'UN BLOC. Ce fichier n'est PAS une migration.
-- =====================================================================

begin;
set local lock_timeout = '3s';

alter policy evenement_lecture_du_staff on public.evenements_comportement
  using (
    joueur_id in (select public.mes_joueurs_encadres())
    and date_fait >= ((now() at time zone 'Europe/Paris')::date - interval '12 months')::date
  );

alter policy evenement_saisie_du_staff on public.evenements_comportement
  with check (public.modifie_le_joueur(joueur_id));

alter policy evenement_effacement_du_staff on public.evenements_comportement
  using (public.modifie_le_joueur(joueur_id));

alter policy note_saisie_par_le_staff on public.notes_joueur
  with check (public.modifie_le_joueur(joueur_id));

alter policy note_suppression_par_le_responsable on public.notes_joueur
  using (public.a_role(club_id, 'responsable'));

alter policy audit_lecture_par_le_responsable on public.audit_log
  using (
    club_id in (select public.mes_clubs('responsable'))
    and horodatage >= now() - interval '12 months'
  );

drop function if exists public.mes_joueurs_encadres_hors_moi();

commit;

select 'OK : la 0031 est retirée' as resultat;
