-- =====================================================================
-- CLUB XI — 0034 · lire le journal vite, avec les MÊMES droits (D136)
--
-- Diagnostic du 18 décembre 2026 (EXPLAIN ANALYZE joué par Nassim, compte
-- d'aucun club) : la règle de lecture de `audit_log` (0028, puis 0031)
-- obligeait la base à parcourir TOUT le journal, une ligne après l'autre
-- (« Seq Scan », 128 506 lignes, 6,2 s), même pour quelqu'un qui n'a le
-- droit d'en lire aucune. Le journal grossit vite (24 tables journalisées,
-- gardé 12 mois) : la limite de 4 s du test `lectures-rapides` est dépassée.
--
-- Cause : `club_id in (select …)` dans une règle RLS devient un filtre
-- (liste calculée une fois, « hashed SubPlan ») appliqué à CHAQUE ligne lue :
-- l'index `audit_par_club (club_id, horodatage desc)` (0002) ne sert pas. Écrit `club_id = any (array(select …))`, la liste
-- « mes clubs » est calculée UNE fois (comme avant, D119) et la base va
-- directement, par l'index, aux seules lignes de ces clubs : aucune pour un
-- joueur ou un étranger, celles de son club pour le responsable.
--
-- Droits INCHANGÉS, mot pour mot ceux de la 0031 :
--   · responsable du club seulement, 12 derniers mois ;
--   · jamais les faits de comportement sur SA propre fiche (D128).
-- Les deux écritures se valent : les identifiants comparés ne sont jamais
-- nuls (`coalesce` d'un côté, des identifiants de fiche de l'autre).
--
-- Non destructive : une seule règle réécrite, aucune donnée touchée, rien
-- d'ouvert à `anon`. Suppose 0028 et 0031 jouées. TOUT OU RIEN.
-- Retour en arrière : supabase/retours/0034_journal_lecture_rapide.sql
-- =====================================================================

begin;
set local lock_timeout = '3s';

alter policy audit_lecture_par_le_responsable on public.audit_log
  using (
    club_id = any (array(select public.mes_clubs('responsable')))
    and horodatage >= now() - interval '12 months'
    and not (
      table_cible = 'evenements_comportement'
      and coalesce(details ->> 'joueur_id', '')
          = any (array(select f.id::text from public.mes_fiches() as f(id)))
    )
  );

commit;

select 'OK : la 0034 est jouée ; le journal se lit vite' as resultat;
