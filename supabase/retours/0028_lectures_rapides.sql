-- =====================================================================
-- CLUB XI — retour en arrière de la 0028 (lectures rapides, D119)
--
-- Remet les règles de lecture et la vue des notes d'avant, puis enlève les
-- fonctions et les index ajoutés. Mêmes droits, seule la lenteur revient.
-- À jouer D'UN BLOC. Ce fichier n'est PAS une migration.
-- Aucune donnée n'est touchée. La 0028 peut être rejouée ensuite.
-- =====================================================================

begin;
set local lock_timeout = '3s';

-- D'abord les règles d'avant : elles n'ont plus besoin des fonctions `mes_…`.
alter policy club_lecture_par_ses_membres on public.clubs
  using (public.est_membre(id));
alter policy equipe_lecture_par_les_membres on public.equipes
  using (public.est_membre(club_id));
alter policy saison_lecture_par_les_membres on public.saisons
  using (public.est_membre(club_id));
alter policy club_stades_lecture on public.club_stades
  using (public.est_membre(club_id));
alter policy club_bureau_lecture on public.club_bureau
  using (public.est_membre(club_id));
alter policy classements_lecture on public.classements
  using (public.est_membre(club_id));
alter policy classement_lignes_lecture on public.classement_lignes
  using (public.est_membre(club_id));
alter policy protocole_lecture on public.protocoles
  using (public.est_membre(club_id));
alter policy journee_lecture on public.journees_eval
  using (public.est_membre(club_id));
alter policy atelier_lecture on public.ateliers
  using (public.est_membre(club_id));
alter policy "actualites : lecture des membres" on public.actualites
  using ((public.a_role(club_id, 'responsable'::text) OR public.a_role(club_id, 'entraineur'::text) OR (public.est_membre(club_id) AND (publie_le <= now()) AND (archive_le IS NULL))));
alter policy invitation_lecture_par_le_responsable on public.invitations
  using (public.a_role(club_id, 'responsable'::text));
alter policy "modules_fermes : lecture du responsable" on public.modules_fermes
  using (public.a_role(club_id, 'responsable'::text));
alter policy "shorts : lecture du responsable" on public.shorts
  using (( SELECT public.a_role(shorts.club_id, 'responsable'::text) AS a_role));
alter policy audit_lecture_par_le_responsable on public.audit_log
  using (((club_id IS NOT NULL) AND (horodatage >= (now() - '1 year'::interval)) AND public.a_role(club_id, 'responsable'::text)));
alter policy adhesion_lecture on public.adhesions
  using (((user_id = ( SELECT auth.uid() AS uid)) OR public.a_role(club_id, 'responsable'::text) OR ((equipe_id IS NOT NULL) AND public.entraine_equipe(equipe_id))));
alter policy profil_lecture_par_le_staff_du_club on public.profiles
  using (public.est_staff_de_la_personne(id));
alter policy evenement_lecture on public.evenements
  using (public.voit_l_equipe(equipe_id));
alter policy regle_lecture on public.regles_selection
  using (public.voit_l_equipe(equipe_id));
alter policy composition_lecture on public.compositions
  using (public.encadre_l_equipe(equipe_id));
alter policy composition_ligne_lecture on public.composition_joueurs
  using ((EXISTS ( SELECT 1
   FROM public.compositions c
  WHERE ((c.id = composition_joueurs.composition_id) AND public.encadre_l_equipe(c.equipe_id)))));
alter policy tactique_lecture on public.tactiques
  using (public.encadre_l_equipe(equipe_id));
alter policy joueur_lecture on public.joueurs
  using ((((user_id = ( SELECT auth.uid() AS uid)) AND public.est_membre(club_id)) OR public.a_role(club_id, 'responsable'::text) OR public.entraine_ce_joueur(id)));
alter policy rattachement_lecture on public.joueurs_equipes
  using (public.voit_le_joueur(joueur_id));
alter policy note_lecture on public.notes_joueur
  using (public.voit_le_joueur(joueur_id));
alter policy evenement_lecture_du_staff on public.evenements_comportement
  using ((public.modifie_le_joueur(joueur_id) AND (date_fait >= ((((now() AT TIME ZONE 'Europe/Paris'::text))::date - '1 year'::interval))::date)));
alter policy convocation_lecture on public.convocations
  using ((public.est_le_joueur(joueur_id) OR public.encadre_l_evenement(evenement_id)));
alter policy feuille_lecture on public.feuille_match
  using ((public.est_le_joueur(joueur_id) OR public.encadre_l_evenement(evenement_id)));
alter policy tentative_lecture on public.tentatives
  using (public.voit_la_tentative(atelier_id, joueur_id));
alter policy video_lecture on public.videos_mesure
  using ((EXISTS ( SELECT 1
   FROM public.tentatives t
  WHERE ((t.id = videos_mesure.tentative_id) AND public.voit_la_tentative(t.atelier_id, t.joueur_id)))));

-- La vue des notes, telle que la 0010.
create or replace view public.v_notes_actuelles
with (security_invoker = true) as
select club_id, joueur_id, attribut, note, note_precedente, evalue_le
from (
  select
    n.club_id,
    n.joueur_id,
    n.attribut,
    n.note,
    lead(n.note) over (
      partition by n.joueur_id, n.attribut order by n.evalue_le desc, n.cree_le desc
    ) as note_precedente,
    n.evalue_le,
    row_number() over (
      partition by n.joueur_id, n.attribut order by n.evalue_le desc, n.cree_le desc
    ) as rang
  from public.notes_joueur n
) t
where rang = 1;

-- Les fonctions, dans l'ordre inverse de leur création.
drop function if exists public.mes_personnes_encadrees();
drop function if exists public.mes_ateliers_publies();
drop function if exists public.mes_ateliers_tenus();
drop function if exists public.mes_evenements_encadres();
drop function if exists public.mes_joueurs_encadres();
drop function if exists public.mes_joueurs_entraines();
drop function if exists public.mes_equipes_visibles();
drop function if exists public.mes_fiches();
drop function if exists public.mes_equipes_encadrees();
drop function if exists public.mes_equipes_entrainees();
drop function if exists public.mes_clubs(text);

-- Les index.
drop index if exists public.note_par_club;
drop index if exists public.rattachement_par_club;
drop index if exists public.convocation_par_club;
drop index if exists public.regle_par_club;
drop index if exists public.tactique_par_club;
drop index if exists public.invitation_par_club;
drop index if exists public.atelier_par_evaluateur;
drop index if exists public.quete_profil_par_personne;
drop index if exists public.quete_journee_par_personne;

commit;
