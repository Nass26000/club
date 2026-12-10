-- =====================================================================
-- CLUB XI — retour en arrière de la 0025 (les Autorisations, D104)
--
-- SQL exact, à jouer D'UN BLOC (éditeur SQL de Supabase), seulement si l'on
-- veut défaire la 0025. Rouvre tout : les cases fermées sont effacées.
--
-- L'ordre compte : les fonctions d'avant sont rejouées et les règles
-- retirées AVANT d'effacer la table `modules_fermes` et les fonctions de la
-- 0025, car les fonctions et les règles d'aujourd'hui la lisent.
--
-- Corps recopiés à l'identique (vérifié par tests/unit/retour-0025.test.ts) :
--   · `supporter_club`, `supporter_matchs`, `supporter_classements`,
--     `supporter_joueurs`, `supporter_buteurs`, `supporter_actualites` : 0018,
--     avec les droits de la 0018 et de la 0022 (authenticated seulement) ;
--   · `enregistrer_tactique`, `supprimer_tactique` : 0011 ;
--   · `classement_quete` : 0014.
-- Ce fichier n'est PAS une migration : il n'est pas dans `migrations/`.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Les lectures du supporter (0018 ; droits 0018 et 0022)
-- ---------------------------------------------------------------------
create or replace function public.supporter_club(p_club uuid)
returns table (
  id uuid, nom text, ville text, ligue text, district text, couleurs text,
  nombre_equipes integer, stades jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.nom, c.ville, c.ligue, c.district, c.couleurs, c.nombre_equipes,
         coalesce((select jsonb_agg(jsonb_build_object('nom', s.nom, 'adresse', s.adresse)
                                    order by s.ordre, s.nom)
                     from public.club_stades s where s.club_id = c.id), '[]'::jsonb)
    from public.clubs c
   where c.id = p_club and c.supporter_publie_le is not null
     and (select public.est_supporter());
$$;

create or replace function public.supporter_matchs(p_club uuid)
returns table (
  id uuid, equipe_id uuid, equipe text, date date, heure time, lieu text,
  competition text, adversaire text, domicile boolean,
  score_pour integer, score_contre integer, annule boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.equipe_id, q.nom, e.date, e.heure, e.lieu, e.competition,
         e.adversaire, e.domicile, e.score_pour, e.score_contre, e.annule_le is not null
    from public.evenements e
    join public.equipes q on q.club_id = e.club_id and q.id = e.equipe_id
    join public.clubs c on c.id = e.club_id
   where e.club_id = p_club and c.supporter_publie_le is not null and e.type = 'match'
     and (select public.est_supporter())
   order by e.date, e.heure nulls last;
$$;

create or replace function public.supporter_classements(p_club uuid)
returns table (
  equipe_id uuid, equipe_club text, competition text, journee integer, arrete_le date,
  place integer, equipe text, est_nous boolean, points integer, joues integer,
  gagnes integer, nuls integer, perdus integer, buts_pour integer, buts_contre integer)
language sql
stable
security definer
set search_path = ''
as $$
  select k.equipe_id, q.nom, k.competition, k.journee, k.arrete_le,
         l.ordre, l.equipe, l.est_nous, l.points, l.joues, l.gagnes, l.nuls, l.perdus,
         l.buts_pour, l.buts_contre
    from public.classements k
    join public.classement_lignes l on l.classement_id = k.id and l.club_id = k.club_id
    join public.equipes q on q.club_id = k.club_id and q.id = k.equipe_id
    join public.clubs c on c.id = k.club_id
   where k.club_id = p_club and c.supporter_publie_le is not null
     and (select public.est_supporter())
   order by q.categorie, l.ordre;
$$;

create or replace function public.supporter_joueurs(p_club uuid)
returns table (equipe_id uuid, equipe text, prenom text, nom text, numero integer, postes text[])
language sql
stable
security definer
set search_path = ''
as $$
  select r.equipe_id, q.nom, j.prenom, j.nom, j.numero, j.postes
    from public.joueurs j
    join public.joueurs_equipes r on r.club_id = j.club_id and r.joueur_id = j.id
    join public.equipes q on q.club_id = r.club_id and q.id = r.equipe_id
    join public.clubs c on c.id = j.club_id
   where j.club_id = p_club and c.supporter_publie_le is not null
     and (select public.est_supporter())
     and r.depuis <= (now() at time zone 'Europe/Paris')::date
     and (r.jusqu is null or r.jusqu >= (now() at time zone 'Europe/Paris')::date)
     and public.supporter_nom_visible(j.club_id, j.user_id, j.date_naissance, j.nom_public_le,
                                      j.archive_le, (now() at time zone 'Europe/Paris')::date)
   order by r.equipe_id, j.numero nulls last, j.nom, j.prenom;
$$;

create or replace function public.supporter_buteurs(p_club uuid)
returns table (evenement_id uuid, prenom text, nom text, buts integer)
language sql
stable
security definer
set search_path = ''
as $$
  with b as (
    select f.evenement_id,
           public.supporter_nom_visible(j.club_id, j.user_id, j.date_naissance, j.nom_public_le,
                                        j.archive_le, e.date) as visible,
           j.prenom, j.nom, f.buts
      from public.feuille_match f
      join public.joueurs j on j.club_id = f.club_id and j.id = f.joueur_id
      join public.evenements e on e.club_id = f.club_id and e.id = f.evenement_id
      join public.clubs c on c.id = f.club_id
     where f.club_id = p_club and c.supporter_publie_le is not null
       and (select public.est_supporter())
       and e.type = 'match' and f.buts > 0
  )
  select evenement_id, prenom, nom, buts from b where visible
  union all
  select evenement_id, null, null, sum(buts)::integer from b where not visible
   group by evenement_id
  order by 1, 4 desc, 3 nulls last;
$$;

create or replace function public.supporter_actualites(p_club uuid)
returns table (id uuid, titre text, texte text, publie_le timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.titre, a.texte, a.publie_le
    from public.actualites a
    join public.clubs c on c.id = a.club_id
   where a.club_id = p_club and c.supporter_publie_le is not null
     and (select public.est_supporter())
     and a.publie_le is not null and a.publie_le <= now()
     and a.archive_le is null
   order by a.publie_le desc
   limit 50;
$$;

revoke all on function public.supporter_club(uuid) from public, anon;
revoke all on function public.supporter_matchs(uuid) from public, anon;
revoke all on function public.supporter_classements(uuid) from public, anon;
revoke all on function public.supporter_joueurs(uuid) from public, anon;
revoke all on function public.supporter_buteurs(uuid) from public, anon;
revoke all on function public.supporter_actualites(uuid) from public, anon;
grant execute on function public.supporter_club(uuid) to authenticated;
grant execute on function public.supporter_matchs(uuid) to authenticated;
grant execute on function public.supporter_classements(uuid) to authenticated;
grant execute on function public.supporter_joueurs(uuid) to authenticated;
grant execute on function public.supporter_buteurs(uuid) to authenticated;
grant execute on function public.supporter_actualites(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 2. Les tactiques (0011)
-- ---------------------------------------------------------------------
create or replace function public.enregistrer_tactique(
  p_id            uuid,
  p_equipe        uuid,
  p_nom           text,
  p_preselection  text,
  p_dispositif    text,
  p_style         text,
  p_approche      text,
  p_consignes     text[],
  p_roles         jsonb,
  p_activer       boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
  v_id   uuid;
begin
  if p_equipe is null or not public.encadre_l_equipe(p_equipe) then
    raise exception 'ACCES_REFUSE';
  end if;
  select club_id into v_club from public.equipes where id = p_equipe;

  if p_nom is null or p_nom ~ '[[:cntrl:]]' or char_length(btrim(p_nom)) not between 1 and 40
     or p_dispositif is null or p_style is null or p_approche is null
     or p_consignes is null or p_activer is null then
    raise exception 'TACTIQUE_INVALIDE' using hint = 'champ manquant';
  end if;
  perform public.verifier_roles_tactique(p_roles);

  if p_id is not null and not exists (
    select 1 from public.tactiques where id = p_id and equipe_id = p_equipe
  ) then
    raise exception 'ACCES_REFUSE';
  end if;

  -- Activer celle-ci désactive les autres de l'équipe, AVANT l'écriture
  -- (sinon l'index « une seule active » refuserait).
  if p_activer then
    update public.tactiques set active = false, modifie_le = now(), modifie_par = (select auth.uid())
    where equipe_id = p_equipe and active and (p_id is null or id <> p_id);
  end if;

  if p_id is null then
    insert into public.tactiques (club_id, equipe_id, nom, active, preselection, dispositif,
                                  style_construction, approche_defensive, consignes, roles, modifie_par)
    values (v_club, p_equipe, btrim(p_nom), p_activer, p_preselection, p_dispositif,
            p_style, p_approche, p_consignes, p_roles, (select auth.uid()))
    returning id into v_id;
  else
    update public.tactiques set
      nom = btrim(p_nom),
      active = p_activer or active,
      preselection = p_preselection,
      dispositif = p_dispositif,
      style_construction = p_style,
      approche_defensive = p_approche,
      consignes = p_consignes,
      roles = p_roles,
      modifie_le = now(),
      modifie_par = (select auth.uid())
    where id = p_id
    returning id into v_id;
  end if;

  -- Le dispositif de la tactique active est la formation de la composition,
  -- qu'on vienne de l'activer ou qu'on modifie celle qui l'est déjà.
  if exists (select 1 from public.tactiques where id = v_id and active) then
    update public.compositions
    set formation = p_dispositif, modifie_le = now(), modifie_par = (select auth.uid())
    where equipe_id = p_equipe and formation <> p_dispositif;
  end if;

  return v_id;
end;
$$;

create or replace function public.supprimer_tactique(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_equipe uuid;
begin
  select equipe_id into v_equipe from public.tactiques where id = p_id;
  if v_equipe is null or not public.encadre_l_equipe(v_equipe) then
    raise exception 'ACCES_REFUSE';
  end if;
  delete from public.tactiques where id = p_id;
end;
$$;

revoke all on function public.enregistrer_tactique(uuid, uuid, text, text, text, text, text, text[], jsonb, boolean) from public, anon;
grant execute on function public.enregistrer_tactique(uuid, uuid, text, text, text, text, text, text[], jsonb, boolean) to authenticated;
revoke all on function public.supprimer_tactique(uuid) from public, anon;
grant execute on function public.supprimer_tactique(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Le classement de la Quête (0014)
-- ---------------------------------------------------------------------
create or replace function public.classement_quete(p_club uuid, p_equipe uuid default null)
returns table (
  est_moi         boolean,
  visible         boolean,
  joueur_id       uuid,
  prenom          text,
  nom             text,
  photo_le        timestamptz,
  points          integer,
  points_semaine  integer,
  serie           integer,
  validees        integer,
  palier          integer
)
language plpgsql
security definer
set search_path = ''
stable
as $$
begin
  if p_equipe is null then
    if not public.est_membre(p_club) then
      return;
    end if;
  elsif not exists (select 1 from public.equipes e where e.id = p_equipe and e.club_id = p_club)
        or not public.voit_l_equipe(p_equipe) then
    return;
  end if;

  return query
  select
    j.user_id = (select auth.uid()) as est_moi,
    qp.visible_classement as visible,
    case when qp.visible_classement or j.user_id = (select auth.uid()) then j.id end,
    case when qp.visible_classement or j.user_id = (select auth.uid()) then j.prenom end,
    case when qp.visible_classement or j.user_id = (select auth.uid()) then j.nom end,
    case when qp.visible_classement or j.user_id = (select auth.uid()) then j.photo_le end,
    t.points,
    t.points_semaine,
    t.serie,
    t.validees,
    t.palier
  from public.joueurs j
  join public.quete_profils qp on qp.club_id = p_club and qp.user_id = j.user_id
  cross join lateral public.quete_totaux(p_club, j.user_id) as t
  where j.club_id = p_club
    and j.archive_le is null
    and j.user_id is not null
    -- Encore joueur actif du club.
    and exists (
      select 1 from public.adhesions a
      where a.club_id = p_club
        and a.user_id = j.user_id
        and a.role = 'joueur'
        and a.debut <= current_date
        and (a.fin is null or a.fin >= current_date)
    )
    -- Rattaché aujourd'hui à l'équipe demandée (ou à une équipe du club).
    and exists (
      select 1 from public.joueurs_equipes je
      where je.joueur_id = j.id
        and (p_equipe is null or je.equipe_id = p_equipe)
        and je.depuis <= current_date
        and (je.jusqu is null or je.jusqu >= current_date)
    )
  -- Un ordre tiré au hasard : il ne dit rien de l'identité d'un joueur masqué.
  order by random();
end;
$$;

revoke all on function public.classement_quete(uuid, uuid) from public, anon;
grant execute on function public.classement_quete(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 4. Les règles restrictives
-- ---------------------------------------------------------------------
drop policy if exists "module : quete ouverte (ajout)" on public.quete_profils;
drop policy if exists "module : quete ouverte (modification)" on public.quete_profils;
drop policy if exists "module : quete ouverte (ajout)" on public.quete_tests;
drop policy if exists "module : quete ouverte (ajout)" on public.quete_journees;
drop policy if exists "module : quete ouverte (modification)" on public.quete_journees;
drop policy if exists "module : entrainement ouvert (lecture)" on public.exercices;
drop policy if exists "module : entrainement ouvert (ajout)" on public.exercices;
drop policy if exists "module : actus ouvertes (lecture)" on public.actualites;
drop policy if exists "module : actus ouvertes (ajout)" on public.actualites;
drop policy if exists "module : actus ouvertes (modification)" on public.actualites;
drop policy if exists "module : effectif ouvert (lecture)" on public.tactiques;

-- ---------------------------------------------------------------------
-- 5. Seulement maintenant : les fonctions et la table de la 0025
-- ---------------------------------------------------------------------
drop function if exists public.mes_modules_fermes(uuid);
drop function if exists public.module_ouvert(uuid, text);
drop function if exists public.module_ferme(uuid, text, text);
drop table if exists public.modules_fermes;

commit;
