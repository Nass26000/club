-- =====================================================================
-- CLUB XI — 0031 · le staff ne touche pas à SA propre fiche (D128)
--
-- Audit de sécurité du 16 décembre 2026. Un même compte peut être joueur ET
-- entraîneur (ou responsable) du club : le cumul est permis (PRD §2). Les
-- règles du comportement (0024, 0028) et de la saisie des notes (0010) ne
-- regardaient que « j'encadre ce joueur » : l'entraîneur-joueur lisait donc
-- ses propres cartons et « comportements inadaptés », pouvait les effacer, et
-- pouvait se mettre 99 dans chaque qualité.
--   · D100 : les événements de comportement, « jamais le joueur ».
--   · D67 : les notes sont saisies par le staff, pas par le joueur noté.
--
-- Cette migration :
--   · ajoute `mes_joueurs_encadres_hors_moi()` : les joueurs que j'encadre
--     (comme `mes_joueurs_encadres`, 0028), moins mes propres fiches ;
--   · comportement : lecture, ajout et effacement passent par elle ;
--   · notes : la saisie, et l'effacement par le responsable, excluent ma
--     propre fiche (la lecture ne change pas : un joueur lit ses notes, D67) ;
--   · journal : le responsable qui est aussi joueur n'y lit plus les lignes
--     du comportement qui portent sur SA fiche (le type du fait y est écrit,
--     0024).
-- Format D119 : `colonne in (select …)`, jamais une fonction ligne par ligne.
-- Ne change PAS la modification de sa propre fiche (identité, poste) par un
-- responsable ou un entraîneur, ni l'effacement de sa propre fiche par
-- `effacer_joueur` (0027) : question posée à Nassim (n° 37).
--
-- Suppose 0024, 0027 et 0028 jouées. Non destructive : aucune donnée
-- touchée, seules six règles sont réécrites.
-- Retours en arrière : jouer celui de la 0031 AVANT celui de la 0028 (la
-- règle des notes ci-dessous dépend de `mes_fiches()`, créée par la 0028).
-- Rien n'est ouvert à `anon`.
-- TOUT OU RIEN : joué d'un bloc.
-- Retour en arrière : supabase/retours/0031_staff_hors_de_sa_fiche.sql
-- =====================================================================

begin;
set local lock_timeout = '3s';

-- Les joueurs que j'encadre, sauf moi.
create or replace function public.mes_joueurs_encadres_hors_moi()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id from public.mes_joueurs_encadres() as e(id)
  except
  select f.id from public.mes_fiches() as f(id);
$$;

revoke all on function public.mes_joueurs_encadres_hors_moi() from public, anon, authenticated;
-- Une politique s'exécute avec les droits de qui lit : il faut l'ouvrir aux connectés.
grant execute on function public.mes_joueurs_encadres_hors_moi() to authenticated;

-- Comportement (D100) : jamais sur sa propre fiche, même membre du staff.
alter policy evenement_lecture_du_staff on public.evenements_comportement
  using (
    joueur_id in (select public.mes_joueurs_encadres_hors_moi())
    and date_fait >= ((now() at time zone 'Europe/Paris')::date - interval '12 months')::date
  );

alter policy evenement_saisie_du_staff on public.evenements_comportement
  with check (joueur_id in (select public.mes_joueurs_encadres_hors_moi()));

alter policy evenement_effacement_du_staff on public.evenements_comportement
  using (joueur_id in (select public.mes_joueurs_encadres_hors_moi()));

-- Notes (D67) : on ne se note pas soi-même.
alter policy note_saisie_par_le_staff on public.notes_joueur
  with check (
    public.modifie_le_joueur(joueur_id)
    and joueur_id not in (select public.mes_fiches())
  );

alter policy note_suppression_par_le_responsable on public.notes_joueur
  using (
    public.a_role(club_id, 'responsable')
    and joueur_id not in (select public.mes_fiches())
  );

-- Journal : les faits de comportement sur SA fiche ne se lisent pas non plus là.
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

select 'OK : la 0031 est jouée ; le staff ne voit ni ne note plus sa propre fiche' as resultat;
