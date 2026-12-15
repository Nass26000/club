-- =====================================================================
-- CLUB XI — 0028 · des lectures rapides, avec les MÊMES droits (D119)
--
-- L'audit du 14 décembre 2026 a mesuré deux causes de lenteur :
--
--   1. LA VUE DES NOTES lisait les notes de TOUS les clubs, puis ne gardait que
--      celles du club demandé : la fenêtre n'était découpée que par joueur et
--      qualité, et Postgres ne sait pas filtrer avant elle sur une autre
--      colonne. On ajoute `club_id` au découpage (un joueur n'est que dans un
--      club : le résultat est le même), et l'index qui va avec.
--
--   2. LES RÈGLES DE LECTURE étaient recalculées LIGNE PAR LIGNE : pour lire
--      750 notes, la base cherchait 750 fois l'adhésion de la même personne
--      (environ 1 ms chaque fois). Une lecture sans filtre, que tout compte
--      inscrit peut demander, occupait la base jusqu'à sa limite de 8 secondes.
--      On demande maintenant UNE fois « mes clubs », « mes équipes », « mes
--      joueurs », puis on regarde si la ligne est dans la liste.
--
-- CE QUI NE CHANGE PAS : personne ne voit une ligne de plus ni de moins. Les
-- fonctions de droits d'avant (`a_role`, `est_membre`, `voit_le_joueur`…)
-- restent, et servent toujours aux écritures et aux autres fonctions.
--
-- LE PIÈGE (déjà payé, 0004) : `insert … returning` relit la ligne qu'il vient
-- de créer, et une fonction ne la voit pas encore dans la table. Une règle ne
-- dépend donc jamais de la ligne en cours de création : elle compare ses
-- colonnes (`club_id`, `equipe_id`, `joueur_id`) à des lignes d'avant.
--
-- Les politiques sont modifiées sur place (`alter policy`) : à aucun moment une
-- table ne se trouve sans règle. Rien n'est ouvert à `anon`. Aucune donnée
-- n'est touchée. Le code de l'application ne change pas : l'ordre est libre.
-- TOUT OU RIEN : le fichier est joué d'un bloc. S'il attend une table plus de 3
-- secondes, ou si le contrôle de la fin échoue, RIEN n'est enregistré : il
-- suffit de le relancer en entier, à un moment calme.
-- Retour en arrière : supabase/retours/0028_lectures_rapides.sql
-- Suppose 0001 à 0014 et 0016 à 0027 jouées (la 0015 n'est pas nécessaire).
-- =====================================================================

begin;
set local lock_timeout = '3s';

-- =====================================================================
-- 1. La vue des notes
-- =====================================================================

create index if not exists note_par_club
  on public.notes_joueur (club_id, joueur_id, attribut, evalue_le desc, cree_le desc);

create or replace view public.v_notes_actuelles
with (security_invoker = true) as
select club_id, joueur_id, attribut, note, note_precedente, evalue_le
from (
  select
    n.club_id,
    n.joueur_id,
    n.attribut,
    n.note,
    lead(n.note) over derniere as note_precedente,
    n.evalue_le,
    row_number() over derniere as rang
  from public.notes_joueur n
  window derniere as (
    partition by n.club_id, n.joueur_id, n.attribut order by n.evalue_le desc, n.cree_le desc
  )
) t
where rang = 1;

-- =====================================================================
-- 2. Ce qui est à moi, demandé une seule fois par lecture
--
-- Chaque fonction reprend mot pour mot les conditions de la fonction de droits
-- qu'elle remplace dans les lectures. Elles ne rendent que des identifiants, et
-- seulement ceux de la personne connectée : sans session, la liste est vide.
-- =====================================================================

-- Comme `est_membre` (sans rôle) et `a_role` (avec).
create or replace function public.mes_clubs(p_role text default null)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.club_id
  from public.adhesions a
  where a.user_id = (select auth.uid())
    and (p_role is null or a.role = p_role)
    and a.debut <= current_date
    and (a.fin is null or a.fin >= current_date);
$$;

-- Comme `entraine_equipe`.
create or replace function public.mes_equipes_entrainees()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id
  from public.adhesions a
  join public.equipes e on e.club_id = a.club_id
  where a.user_id = (select auth.uid())
    and a.role = 'entraineur'
    and (a.perimetre = 'club' or a.equipe_id = e.id)
    and a.debut <= current_date
    and (a.fin is null or a.fin >= current_date);
$$;

-- Comme `encadre_l_equipe`.
create or replace function public.mes_equipes_encadrees()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id from public.equipes e
  where e.club_id in (select public.mes_clubs('responsable'))
  union
  select public.mes_equipes_entrainees();
$$;

-- Comme `est_le_joueur` : mes fiches, dans les clubs dont je suis membre.
create or replace function public.mes_fiches()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select j.id from public.joueurs j
  where j.user_id = (select auth.uid())
    and j.club_id in (select public.mes_clubs());
$$;

-- Comme `voit_l_equipe` : celles que j'encadre, et celles où je joue.
create or replace function public.mes_equipes_visibles()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select public.mes_equipes_encadrees()
  union
  select je.equipe_id from public.joueurs_equipes je
  where je.joueur_id in (select public.mes_fiches())
    and je.depuis <= current_date
    and (je.jusqu is null or je.jusqu >= current_date);
$$;

-- Comme `entraine_ce_joueur`.
create or replace function public.mes_joueurs_entraines()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select je.joueur_id from public.joueurs_equipes je
  where je.equipe_id in (select public.mes_equipes_entrainees())
    and je.depuis <= current_date
    and (je.jusqu is null or je.jusqu >= current_date);
$$;

-- Comme `modifie_le_joueur`. Avec `mes_fiches()`, comme `voit_le_joueur`.
create or replace function public.mes_joueurs_encadres()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select j.id from public.joueurs j
  where j.club_id in (select public.mes_clubs('responsable'))
  union
  select public.mes_joueurs_entraines();
$$;

-- Comme `encadre_l_evenement`.
create or replace function public.mes_evenements_encadres()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id from public.evenements e
  where e.equipe_id in (select public.mes_equipes_encadrees());
$$;

-- Comme `tient_l_atelier` : le rôle d'entraîneur se revérifie à chaque lecture.
create or replace function public.mes_ateliers_tenus()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.id from public.ateliers a
  where a.evaluateur_id = (select auth.uid())
    and a.club_id in (select public.mes_clubs('entraineur'));
$$;

-- Les ateliers des journées publiées de mes clubs : ce qui ouvre à un joueur
-- SES mesures (avec `mes_fiches()`), comme `journee_publiee`.
create or replace function public.mes_ateliers_publies()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.id
  from public.ateliers a
  join public.journees_eval j on j.id = a.journee_id and j.statut = 'publiee'
  where a.club_id in (select public.mes_clubs());
$$;

-- Comme `est_staff_de_la_personne`.
create or replace function public.mes_personnes_encadrees()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cible.user_id
  from public.adhesions moi
  join public.adhesions cible on cible.club_id = moi.club_id
  where moi.user_id = (select auth.uid())
    and moi.debut <= current_date
    and (moi.fin is null or moi.fin >= current_date)
    and cible.debut <= current_date
    and (cible.fin is null or cible.fin >= current_date)
    and (
      moi.role = 'responsable'
      or (
        moi.role = 'entraineur'
        and cible.equipe_id is not null
        and (moi.perimetre = 'club' or moi.equipe_id = cible.equipe_id)
      )
    );
$$;

revoke all on function public.mes_clubs(text) from public, anon, authenticated;
revoke all on function public.mes_equipes_entrainees() from public, anon, authenticated;
revoke all on function public.mes_equipes_encadrees() from public, anon, authenticated;
revoke all on function public.mes_fiches() from public, anon, authenticated;
revoke all on function public.mes_equipes_visibles() from public, anon, authenticated;
revoke all on function public.mes_joueurs_entraines() from public, anon, authenticated;
revoke all on function public.mes_joueurs_encadres() from public, anon, authenticated;
revoke all on function public.mes_evenements_encadres() from public, anon, authenticated;
revoke all on function public.mes_ateliers_tenus() from public, anon, authenticated;
revoke all on function public.mes_ateliers_publies() from public, anon, authenticated;
revoke all on function public.mes_personnes_encadrees() from public, anon, authenticated;

-- Une politique s'exécute avec les droits de qui lit : il faut l'ouvrir aux connectés.
grant execute on function public.mes_clubs(text) to authenticated;
grant execute on function public.mes_equipes_entrainees() to authenticated;
grant execute on function public.mes_equipes_encadrees() to authenticated;
grant execute on function public.mes_fiches() to authenticated;
grant execute on function public.mes_equipes_visibles() to authenticated;
grant execute on function public.mes_joueurs_entraines() to authenticated;
grant execute on function public.mes_joueurs_encadres() to authenticated;
grant execute on function public.mes_evenements_encadres() to authenticated;
grant execute on function public.mes_ateliers_tenus() to authenticated;
grant execute on function public.mes_ateliers_publies() to authenticated;
grant execute on function public.mes_personnes_encadrees() to authenticated;

-- =====================================================================
-- 3. Les index qui manquaient : chaque écran filtre par club ou par personne.
-- Avant les règles : construire un index ne doit pas retenir une table déjà prise.
-- =====================================================================

create index if not exists rattachement_par_club on public.joueurs_equipes (club_id);
create index if not exists convocation_par_club on public.convocations (club_id);
create index if not exists regle_par_club on public.regles_selection (club_id);
create index if not exists tactique_par_club on public.tactiques (club_id);
create index if not exists invitation_par_club on public.invitations (club_id);
create index if not exists atelier_par_evaluateur on public.ateliers (evaluateur_id);
create index if not exists quete_profil_par_personne on public.quete_profils (user_id);
create index if not exists quete_journee_par_personne on public.quete_journees (user_id);

-- =====================================================================
-- 4. Les règles de lecture. Aucune règle d'écriture ne change.
-- =====================================================================

-- Ce que tout membre du club lit (avant : `est_membre(club_id)`).
alter policy club_lecture_par_ses_membres on public.clubs
  using (id in (select public.mes_clubs()));
alter policy equipe_lecture_par_les_membres on public.equipes
  using (club_id in (select public.mes_clubs()));
alter policy saison_lecture_par_les_membres on public.saisons
  using (club_id in (select public.mes_clubs()));
alter policy club_stades_lecture on public.club_stades
  using (club_id in (select public.mes_clubs()));
alter policy club_bureau_lecture on public.club_bureau
  using (club_id in (select public.mes_clubs()));
alter policy classements_lecture on public.classements
  using (club_id in (select public.mes_clubs()));
alter policy classement_lignes_lecture on public.classement_lignes
  using (club_id in (select public.mes_clubs()));
alter policy protocole_lecture on public.protocoles
  using (club_id in (select public.mes_clubs()));
alter policy journee_lecture on public.journees_eval
  using (club_id in (select public.mes_clubs()));
alter policy atelier_lecture on public.ateliers
  using (club_id in (select public.mes_clubs()));

-- Les actus : le staff les lit toutes, un membre celles qui sont en ligne.
alter policy "actualites : lecture des membres" on public.actualites
  using (
    club_id in (select public.mes_clubs('responsable'))
    or club_id in (select public.mes_clubs('entraineur'))
    or (club_id in (select public.mes_clubs()) and publie_le <= now() and archive_le is null)
  );

-- Ce que seul le responsable lit (avant : `a_role(club_id, 'responsable')`).
alter policy invitation_lecture_par_le_responsable on public.invitations
  using (club_id in (select public.mes_clubs('responsable')));
alter policy "modules_fermes : lecture du responsable" on public.modules_fermes
  using (club_id in (select public.mes_clubs('responsable')));
alter policy "shorts : lecture du responsable" on public.shorts
  using (club_id in (select public.mes_clubs('responsable')));
alter policy audit_lecture_par_le_responsable on public.audit_log
  using (
    club_id in (select public.mes_clubs('responsable'))
    and horodatage >= now() - interval '12 months'
  );

-- Les personnes : soi, et celles qu'on encadre.
alter policy adhesion_lecture on public.adhesions
  using (
    user_id = (select auth.uid())
    or club_id in (select public.mes_clubs('responsable'))
    or equipe_id in (select public.mes_equipes_entrainees())
  );
alter policy profil_lecture_par_le_staff_du_club on public.profiles
  using (id in (select public.mes_personnes_encadrees()));

-- Les équipes : ce qu'on encadre, ou l'équipe où l'on joue.
alter policy evenement_lecture on public.evenements
  using (equipe_id in (select public.mes_equipes_visibles()));
alter policy regle_lecture on public.regles_selection
  using (equipe_id in (select public.mes_equipes_visibles()));
alter policy composition_lecture on public.compositions
  using (equipe_id in (select public.mes_equipes_encadrees()));
alter policy composition_ligne_lecture on public.composition_joueurs
  using (
    exists (
      select 1 from public.compositions c
      where c.id = composition_id
        and c.equipe_id in (select public.mes_equipes_encadrees())
    )
  );
alter policy tactique_lecture on public.tactiques
  using (equipe_id in (select public.mes_equipes_encadrees()));

-- Les joueurs. Ici la ligne EST le joueur : on compare ses colonnes, sinon
-- créer une fiche se refuserait lui-même (0004).
alter policy joueur_lecture on public.joueurs
  using (
    (user_id = (select auth.uid()) and club_id in (select public.mes_clubs()))
    or club_id in (select public.mes_clubs('responsable'))
    or id in (select public.mes_joueurs_entraines())
  );
alter policy rattachement_lecture on public.joueurs_equipes
  using (
    joueur_id in (select public.mes_fiches())
    or joueur_id in (select public.mes_joueurs_encadres())
  );
alter policy note_lecture on public.notes_joueur
  using (
    joueur_id in (select public.mes_fiches())
    or joueur_id in (select public.mes_joueurs_encadres())
  );
alter policy evenement_lecture_du_staff on public.evenements_comportement
  using (
    joueur_id in (select public.mes_joueurs_encadres())
    and date_fait >= ((now() at time zone 'Europe/Paris')::date - interval '12 months')::date
  );

-- Les matchs : sa propre ligne, ou le staff de l'équipe.
alter policy convocation_lecture on public.convocations
  using (
    joueur_id in (select public.mes_fiches())
    or evenement_id in (select public.mes_evenements_encadres())
  );
alter policy feuille_lecture on public.feuille_match
  using (
    joueur_id in (select public.mes_fiches())
    or evenement_id in (select public.mes_evenements_encadres())
  );

-- Les mesures : l'évaluateur, le staff du joueur, et le joueur une fois la
-- journée publiée (EVAL-F08).
alter policy tentative_lecture on public.tentatives
  using (
    atelier_id in (select public.mes_ateliers_tenus())
    or joueur_id in (select public.mes_joueurs_encadres())
    or (
      joueur_id in (select public.mes_fiches())
      and atelier_id in (select public.mes_ateliers_publies())
    )
  );
alter policy video_lecture on public.videos_mesure
  using (
    exists (
      select 1 from public.tentatives t
      where t.id = tentative_id
        and (
          t.atelier_id in (select public.mes_ateliers_tenus())
          or t.joueur_id in (select public.mes_joueurs_encadres())
          or (
            t.joueur_id in (select public.mes_fiches())
            and t.atelier_id in (select public.mes_ateliers_publies())
          )
        )
    )
  );

-- Le contrôle : s'il manque quelque chose, tout s'annule.
do $$
begin
  if (select count(*) from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and p.proname in ('mes_clubs', 'mes_equipes_entrainees', 'mes_equipes_encadrees',
          'mes_fiches', 'mes_equipes_visibles', 'mes_joueurs_entraines', 'mes_joueurs_encadres',
          'mes_evenements_encadres', 'mes_ateliers_tenus', 'mes_ateliers_publies',
          'mes_personnes_encadrees')) <> 11
    or (select count(*) from pg_policies
        where schemaname = 'public' and cmd = 'SELECT' and permissive = 'PERMISSIVE'
          and qual like '%mes\_%') <> 30
  then
    raise exception 'La 0028 est incomplète : rien n''est enregistré, préviens Claude.';
  end if;
end;
$$;

commit;

-- Ce que l'éditeur affiche.
select 'OK : la 0028 est enregistrée' as resultat;
