-- =====================================================================
-- CLUB XI — retour en arrière de la 0034 (journal lu vite, D136)
--
-- Remet la règle de lecture du journal telle que la 0031 l'avait écrite
-- (mêmes droits, lecture lente sur un gros journal). Aucune donnée touchée.
-- À jouer D'UN BLOC. Ce fichier n'est PAS une migration.
-- =====================================================================

begin;
set local lock_timeout = '3s';

alter policy audit_lecture_par_le_responsable on public.audit_log
  using (
    club_id in (select public.mes_clubs('responsable'))
    and horodatage >= now() - interval '12 months'
    and not (
      table_cible = 'evenements_comportement'
      and coalesce(details ->> 'joueur_id', '') in (select f.id::text from public.mes_fiches() as f(id))
    )
  );

commit;

select 'OK : la 0034 est retirée' as resultat;
