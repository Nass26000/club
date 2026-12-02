-- =====================================================================
-- CLUB XI — 0014 · XI Quête : le classement (D80)
--
-- Demande de Nassim (2 décembre 2026) : un classement à côté de « Aujourd'hui »,
-- avec la place, le nom, le prénom, la photo de la fiche, le rang et les points.
--
-- Ses règles :
--   · chaque joueur CHOISIT d'apparaître avec son nom et sa photo
--     (`quete_profils.visible_classement`, non par défaut) ;
--   · celui qui refuse apparaît QUAND MÊME, avec ses points, mais anonyme :
--     personne ne passe devant le premier sans qu'on le voie arriver ;
--   · on se classe dans son équipe, ou dans tout le club ;
--   · le coach et le responsable voient le classement, rien de plus.
--
-- Rien n'est stocké de ce qui se calcule : les totaux (points, points de la
-- semaine, série, quêtes validées, palier) se recalculent DANS LA BASE, à chaque
-- lecture, en rejouant les journées (`quete_totaux`, la même règle que
-- `rejouer` dans src/lib/quete/calculs.ts, vérifiée des deux côtés). La
-- fonction `classement_quete` ne rend QUE ces totaux : jamais une journée, une
-- date, un exercice ni un test, et jamais le nom, la photo ni l'identifiant d'un
-- joueur qui ne l'a pas accepté. Les lignes sortent dans un ordre tiré au
-- hasard : leur ordre ne dit rien de l'identité d'un joueur masqué.
--
-- Photos : un joueur qui a accepté le classement a sa photo lisible par les
-- membres de son club (le classement « tout le club » la montre). Rien ne
-- change pour les autres photos.
--
-- Non destructive. Retour en arrière, DANS CET ORDRE (la politique des photos
-- dépend de `photo_au_classement`) :
--   drop policy if exists "photo_joueur_lecture" on storage.objects;
--   create policy "photo_joueur_lecture" on storage.objects for select to authenticated
--     using (bucket_id = 'photos-joueurs'
--            and public.voit_le_joueur(public.joueur_de_la_photo(name)));
--   drop function if exists public.classement_quete(uuid, uuid);
--   drop function if exists public.photo_au_classement(uuid);
--   drop function if exists public.quete_totaux(uuid, uuid);
--   drop function if exists public.quete_somme_xp(smallint[]);
--   drop function if exists public.quete_xp_exercice(integer);
--   drop policy if exists "quete_profil_modification" on public.quete_profils;
--   revoke update (visible_classement) on public.quete_profils from authenticated;
--   alter table public.quete_profils drop column if exists visible_classement;
-- Suppose 0001 à 0013 jouées.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Le choix du joueur : apparaître avec son nom et sa photo.
-- ---------------------------------------------------------------------
alter table public.quete_profils
  add column if not exists visible_classement boolean not null default false;

grant update (visible_classement) on table public.quete_profils to authenticated;

drop policy if exists "quete_profil_modification" on public.quete_profils;
-- Le consentement se retire TOUJOURS, même après avoir quitté le club (RGPD) ;
-- il ne se donne que tant qu'on est joueur actif.
create policy "quete_profil_modification"
  on public.quete_profils for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (not visible_classement or public.a_role(club_id, 'joueur'))
  );

-- ---------------------------------------------------------------------
-- 2. L'XP des 100 exercices (src/textes/quete-exercices.ts). La même règle
--    écrite à deux endroits : un test unitaire vérifie que ces 100 valeurs
--    sont exactement celles du catalogue (tests/unit/quete-classement.test.ts).
-- ---------------------------------------------------------------------
create or replace function public.quete_xp_exercice(p_numero integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce((array[
    10, 8, 14, 12, 10, 18, 20, 16, 14, 12,
    8, 12, 14, 10, 10, 10, 10, 18, 10, 18,
    12, 12, 14, 16, 16, 16, 10, 12, 14, 20,
    10, 12, 16, 12, 12, 20, 22, 28, 20, 14,
    14, 14, 16, 16, 22, 14, 16, 16, 26, 10,
    16, 14, 30, 12, 20, 22, 10, 10, 14, 16,
    12, 12, 18, 12, 8, 18, 20, 22, 14, 14,
    20, 20, 20, 20, 22, 12, 12, 14, 16, 16,
    20, 22, 16, 12, 12, 14, 12, 10, 10, 18,
    10, 16, 20, 22, 26, 26, 24, 28, 28, 14
  ])[p_numero], 0);
$$;

create or replace function public.quete_somme_xp(p_exercices smallint[])
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(sum(public.quete_xp_exercice(n)), 0)::integer from unnest(p_exercices) as n;
$$;

-- Fonctions internes : seules les fonctions du classement s'en servent.
revoke all on function public.quete_xp_exercice(integer) from public, anon, authenticated;
revoke all on function public.quete_somme_xp(smallint[]) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Les totaux d'un joueur, recalculés à chaque lecture : la règle de
--    `rejouer` (src/lib/quete/calculs.ts), écrite ici à l'identique.
--    · une quête validée compte pour la série, rapporte un jeton et de l'XP :
--      arrondi(somme × (1 + palier × 0,1) × bonus de série) + XP des défis ;
--    · un repos déclaré garde la série, un seul par semaine (lundi → dimanche) ;
--    · un jour passé sans rien casse la série, jamais le palier ;
--    · 10 / 14 / 18 quêtes pour monter ; à 30 jours de série, palier offert
--      si la barre est à moitié remplie.
--    Les calculs en `double precision`, dans le même ordre que JavaScript, et
--    l'arrondi de `Math.round` (floor(x + 0,5)) : les mêmes chiffres au point près.
--    Fonction interne : personne ne l'appelle directement.
-- ---------------------------------------------------------------------
create or replace function public.quete_totaux(p_club uuid, p_user uuid)
returns table (points integer, points_semaine integer, serie integer, validees integer, palier integer)
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  v_aujourdhui date := public.jour_paris();
  v_lundi      date := v_aujourdhui - (extract(isodow from v_aujourdhui)::integer - 1);
  v_quetes     integer[] := array[10, 10, 10, 10, 14, 14, 14, 18, 18];
  v_depart     smallint;
  v_debut      date;
  v_premier    date;
  v_palier     integer;
  v_jetons     integer := 0;
  v_serie      integer := 0;
  v_points     integer := 0;
  v_semaine    integer := 0;
  v_validees   integer := 0;
  v_repos_vu   date := null;
  v_semaine_du date;
  v_bonus      double precision;
  v_xp         integer;
  v_requis     integer;
  v_ligne      record;
begin
  select qp.palier_depart, qp.commence_le into v_depart, v_debut
  from public.quete_profils qp
  where qp.club_id = p_club and qp.user_id = p_user;
  if not found then
    return;
  end if;
  v_palier := least(10, greatest(1, v_depart));

  select min(qj.jour) into v_premier
  from public.quete_journees qj
  where qj.club_id = p_club and qj.user_id = p_user and qj.jour <= v_aujourdhui;
  if v_premier is null or v_premier > v_debut then
    v_premier := v_debut;
  end if;

  for v_ligne in
    select d::date as jour, qj.statut,
           coalesce(public.quete_somme_xp(qj.exercices), 0) as somme,
           coalesce(qj.defis, '{}'::text[]) as defis
    from generate_series(v_premier, v_aujourdhui, interval '1 day') as d
    left join public.quete_journees qj
      on qj.club_id = p_club and qj.user_id = p_user and qj.jour = d::date
    order by d
  loop
    if v_ligne.statut = 'validee' then
      null;
    elsif v_ligne.statut = 'repos' then
      v_semaine_du := v_ligne.jour - (extract(isodow from v_ligne.jour)::integer - 1);
      if v_repos_vu is not distinct from v_semaine_du then
        -- Deuxième repos de la semaine : il ne compte pas.
        if v_ligne.jour < v_aujourdhui then
          v_serie := 0;
        end if;
        continue;
      end if;
      v_repos_vu := v_semaine_du;
    else
      if v_ligne.jour < v_aujourdhui then
        v_serie := 0;
      end if;
      continue;
    end if;

    v_serie := v_serie + 1;

    if v_ligne.statut = 'validee' then
      v_validees := v_validees + 1;
      v_bonus := case
        when v_serie >= 100 then 2.5::double precision
        when v_serie >= 30 then 2.0::double precision
        when v_serie >= 14 then 1.5::double precision
        when v_serie >= 7 then 1.25::double precision
        when v_serie >= 3 then 1.1::double precision
        else 1.0::double precision
      end;
      v_xp := floor(
                v_ligne.somme::double precision
                * (1::double precision + v_palier::double precision * 0.1::double precision)
                * v_bonus
                + 0.5::double precision)::integer
              + coalesce((
                  select sum(case defi
                               when 'centurion' then 150
                               when 'mur' then 100
                               when 'pied_faible' then 120
                               when 'sans_faille' then 250
                               else 0 end)::integer
                  from unnest(v_ligne.defis) as defi), 0);
      v_points := v_points + v_xp;
      if v_ligne.jour >= v_lundi then
        v_semaine := v_semaine + v_xp;
      end if;
      v_jetons := v_jetons + 1;
      if v_palier < 10 and v_jetons >= v_quetes[v_palier] then
        v_palier := v_palier + 1;
        v_jetons := 0;
      end if;
    end if;

    -- À 30 jours de série, palier offert si la barre est à moitié remplie.
    if v_serie = 30 and v_palier < 10 then
      v_requis := v_quetes[v_palier];
      if v_jetons * 2 >= v_requis then
        v_palier := v_palier + 1;
        v_jetons := 0;
      end if;
    end if;
  end loop;

  return query select v_points, v_semaine, v_serie, v_validees, v_palier;
end;
$$;

revoke all on function public.quete_totaux(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Le classement d'une équipe (ou du club, `p_equipe` nul).
--    Appelable par : pour une équipe, qui la voit (ses joueurs actuels, son
--    encadrement) ; pour tout le club, tout membre actif du club. Sinon : rien.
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
-- 5. Les photos : celle d'un joueur qui a accepté le classement est lisible
--    par tout membre actif de son club, tant qu'il figure au classement (joueur
--    actif, rattaché aujourd'hui à une équipe, fiche non archivée). La règle de
--    0009 reste entière.
-- ---------------------------------------------------------------------
create or replace function public.photo_au_classement(p_joueur uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.joueurs j
    join public.quete_profils qp on qp.club_id = j.club_id and qp.user_id = j.user_id
    where j.id = p_joueur
      and j.archive_le is null
      and j.user_id is not null
      and qp.visible_classement
      and public.est_membre(j.club_id)
      and exists (
        select 1 from public.adhesions a
        where a.club_id = j.club_id
          and a.user_id = j.user_id
          and a.role = 'joueur'
          and a.debut <= current_date
          and (a.fin is null or a.fin >= current_date)
      )
      and exists (
        select 1 from public.joueurs_equipes je
        where je.joueur_id = j.id
          and je.depuis <= current_date
          and (je.jusqu is null or je.jusqu >= current_date)
      )
  );
$$;

revoke all on function public.photo_au_classement(uuid) from public, anon;
grant execute on function public.photo_au_classement(uuid) to authenticated;

drop policy if exists "photo_joueur_lecture" on storage.objects;
create policy "photo_joueur_lecture"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'photos-joueurs'
    and (
      public.voit_le_joueur(public.joueur_de_la_photo(name))
      or public.photo_au_classement(public.joueur_de_la_photo(name))
    )
  );
