-- =====================================================================
-- CLUB XI — 0029 · l'estimation par photo : le compteur et la date de
-- l'accord, seuls (D122, D123)
--
-- Depuis D122, le suivi Santé du joueur (repas, poids, eau, sommeil) est gardé
-- DANS SON TÉLÉPHONE : la base n'en reçoit rien. Seule l'estimation des kcal
-- par photo (D84) passe par le serveur, et elle doit rester bornée : 8 par jour
-- et par personne, 400 par jour pour toute l'application (coût).
--
-- Cette migration n'ajoute donc QUE :
--   · la table `sante_estimations` : un nombre par personne et par jour,
--     AUCUNE donnée de santé, aucun droit direct (exception à « club_id »
--     écrite en D84 : on compte tous clubs confondus) ;
--   · la table `sante_accords_photo` (D123) : QUAND le joueur a donné, puis
--     retiré, son accord pour l'envoi de ses photos chez Anthropic, et
--     l'empreinte du texte qu'il a accepté. C'est la preuve que demande le
--     RGPD (art. 7.1). Aucune donnée de santé. Personne ne la lit depuis
--     l'application, pas même le responsable : la voir dirait qui se sert de
--     la Santé (D83 : jamais au staff). C'est pourquoi elle n'est PAS dans
--     `audit_log`, que le responsable lit. Seul l'éditeur SQL la consulte ;
--   · `sante_age_autorise` : 15 ans ou plus, d'après SA fiche joueur (D84) ;
--   · `sante_noter_accord_photo` : donner l'accord (joueur actif du club,
--     15 ans ou plus, module Santé ouvert aux joueurs) ou le retirer
--     (toujours, même hors du club : RGPD). La date est celle de la base,
--     jamais celle du téléphone. Un nouveau texte, ou un retour au club après
--     un départ, ferme l'ancien accord et en ouvre un nouveau ;
--   · `sante_reserver_estimation_telephone` : « ok » seulement pour un joueur
--     actif du club, de 15 ans ou plus, module ouvert, dont l'accord est noté,
--     pas retiré et donné pendant son adhésion en cours, sous ses 8 du jour et
--     sous les 400. Sinon la raison : « ferme », « sans-accord » ou « plafond ».
-- Le ménage, fait au passage par ces deux fonctions : les compteurs de plus
-- de 2 jours ; un accord est FERMÉ 12 mois après avoir été donné (le joueur
-- coche alors à nouveau la case), et une ligne fermée s'efface 12 mois après
-- sa fermeture : la preuve reste 12 mois après la dernière photo possible.
--
-- Mêmes noms et mêmes formes que dans la 0015 pour le compteur et l'âge (la
-- 0015 reste à ne pas jouer avant l'avis sur l'hébergement) : jouée plus
-- tard, elle les retrouvera sans conflit (`if not exists`, `create or replace`).
-- Non destructive. Rien n'est ouvert à `anon`. TOUT OU RIEN : joué d'un bloc.
-- Retour en arrière : supabase/retours/0029_sante_estimations_telephone.sql
-- Suppose 0001 à 0028 jouées (`profiles`, `clubs`, `joueurs`, `adhesions`,
-- `a_role`, `jour_paris`, `module_ferme` de la 0025).
-- =====================================================================

begin;
set local lock_timeout = '3s';

-- 1. L'âge : 15 ans ou plus, d'après la date de naissance de MA fiche joueur,
--    reliée à mon compte et non archivée. Sans fiche reliée : non (D84).
create or replace function public.sante_age_autorise(p_club uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.joueurs j
    where j.club_id = p_club
      and j.user_id = (select auth.uid())
      and j.archive_le is null
      and j.date_naissance <= (public.jour_paris() - interval '15 years')::date
  );
$$;

revoke all on function public.sante_age_autorise(uuid) from public, anon;
grant execute on function public.sante_age_autorise(uuid) to authenticated;

-- 2. Le compteur : personne ne le lit ni ne l'écrit directement.
create table if not exists public.sante_estimations (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  jour         date not null,
  nombre       smallint not null check (nombre between 1 and 8),
  primary key (user_id, jour)
);

create index if not exists sante_estimations_jour on public.sante_estimations (jour);

alter table public.sante_estimations enable row level security;
revoke all on table public.sante_estimations from public, anon, authenticated;

-- 3. Les accords photo (D123) : une ligne par accord donné, fermée à son
--    retrait. Personne ne la lit ni ne l'écrit directement.
create table if not exists public.sante_accords_photo (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  club_id    uuid not null references public.clubs (id) on delete cascade,
  -- L'empreinte (SHA-256, 64 signes) du texte affiché au joueur : on sait
  -- ainsi quelle version il a acceptée (le texte lui-même est dans git).
  texte      text not null check (texte ~ '^[0-9a-f]{64}$'),
  donne_le   timestamptz not null default now(),
  retire_le  timestamptz,
  check (retire_le is null or retire_le >= donne_le)
);

-- Un seul accord en cours par personne et par club.
create unique index if not exists sante_accords_photo_en_cours
  on public.sante_accords_photo (user_id, club_id) where retire_le is null;

alter table public.sante_accords_photo enable row level security;
revoke all on table public.sante_accords_photo from public, anon, authenticated;

comment on table public.sante_accords_photo is
  'D123 : dates de l''accord photo (envoi chez Anthropic, D84), preuve RGPD art. 7.1. Aucune donnée de santé. Lu seulement par l''éditeur SQL : jamais le staff.';

-- 4. Le ménage des accords (appelé par les deux fonctions ci-dessous) : un
--    accord dure 12 mois, puis il est FERMÉ (pas effacé : il prouve encore les
--    photos envoyées avant) ; une ligne fermée s'efface 12 mois après.
create or replace function public.sante_menage_accords_photo()
returns void
language sql
security definer
set search_path = ''
volatile
as $$
  update public.sante_accords_photo
     set retire_le = donne_le + interval '12 months'
   where retire_le is null and donne_le < now() - interval '12 months';
  delete from public.sante_accords_photo
   where retire_le < now() - interval '12 months';
$$;

revoke all on function public.sante_menage_accords_photo() from public, anon, authenticated;

-- 5. Le début de MON adhésion de joueur en cours dans ce club : un accord
--    donné avant (puis départ, puis retour) ne vaut plus.
create or replace function public.sante_debut_adhesion_joueur(p_club uuid)
returns date
language sql
security definer
set search_path = ''
stable
as $$
  select max(a.debut)
    from public.adhesions a
   where a.club_id = p_club
     and a.user_id = (select auth.uid())
     and a.role = 'joueur'
     and a.debut <= current_date
     and (a.fin is null or a.fin >= current_date);
$$;

revoke all on function public.sante_debut_adhesion_joueur(uuid) from public, anon, authenticated;

-- 6. Donner ou retirer son accord. Rend la date notée par la base, ou `null`
--    quand donner n'est pas permis (pas joueur actif du club, moins de 15 ans,
--    module Santé fermé aux joueurs, texte qui n'est pas une empreinte).
create or replace function public.sante_noter_accord_photo(p_club uuid, p_accord boolean, p_texte text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
volatile
as $$
declare
  v_moi uuid := (select auth.uid());
  v_debut date;
  v_le timestamptz;
begin
  if v_moi is null or p_accord is null then
    return null;
  end if;
  perform public.sante_menage_accords_photo();

  if not p_accord then
    -- Retirer est toujours permis, même hors du club (RGPD art. 7.3).
    -- Sans club : tous mes accords (un joueur parti n'a plus de club actif).
    update public.sante_accords_photo
       set retire_le = now()
     where user_id = v_moi and retire_le is null
       and (p_club is null or club_id = p_club);
    return now();
  end if;

  if p_club is null
     or not public.a_role(p_club, 'joueur')
     or not public.sante_age_autorise(p_club)
     or public.module_ferme(p_club, 'sante', 'joueur')
     or p_texte is null
     or p_texte !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  v_debut := public.sante_debut_adhesion_joueur(p_club);
  -- L'accord en cours vaut s'il porte ce texte et date de l'adhésion en
  -- cours : il garde sa première date. Sinon il est fermé, et un nouveau suit.
  update public.sante_accords_photo
     set retire_le = now()
   where user_id = v_moi and club_id = p_club and retire_le is null
     and (texte <> p_texte or donne_le < v_debut);
  insert into public.sante_accords_photo (user_id, club_id, texte)
  values (v_moi, p_club, p_texte)
  on conflict (user_id, club_id) where retire_le is null do nothing;
  select a.donne_le into v_le
    from public.sante_accords_photo a
   where a.user_id = v_moi and a.club_id = p_club and a.retire_le is null;
  return v_le;
end;
$$;

revoke all on function public.sante_noter_accord_photo(uuid, boolean, text) from public, anon;
grant execute on function public.sante_noter_accord_photo(uuid, boolean, text) to authenticated;

-- 7. Réserver une estimation, avant tout appel à l'IA.
create or replace function public.sante_reserver_estimation_telephone(p_club uuid)
returns text
language plpgsql
security definer
set search_path = ''
volatile
as $$
declare
  v_moi uuid := (select auth.uid());
  v_nombre smallint;
begin
  if v_moi is null
     or not public.a_role(p_club, 'joueur')
     or not public.sante_age_autorise(p_club)
     or public.module_ferme(p_club, 'sante', 'joueur') then
    return 'ferme';
  end if;
  -- Le ménage : un compteur de plus de 2 jours ne sert plus ; les accords
  -- comme plus haut.
  delete from public.sante_estimations where jour < public.jour_paris() - 2;
  perform public.sante_menage_accords_photo();
  -- L'accord photo doit être noté, pas retiré, et dater de l'adhésion en
  -- cours (D84, D123).
  if not exists (
    select 1 from public.sante_accords_photo a
     where a.user_id = v_moi and a.club_id = p_club and a.retire_le is null
       and a.donne_le >= public.sante_debut_adhesion_joueur(p_club)
  ) then
    return 'sans-accord';
  end if;
  -- Coupe-circuit : 400 estimations par jour pour toute l'application.
  if (select coalesce(sum(e.nombre), 0) from public.sante_estimations e
      where e.jour = public.jour_paris()) >= 400 then
    return 'plafond';
  end if;
  insert into public.sante_estimations as e (user_id, jour, nombre)
  values (v_moi, public.jour_paris(), 1)
  on conflict (user_id, jour)
    do update set nombre = e.nombre + 1 where e.nombre < 8
  returning e.nombre into v_nombre;
  return case when v_nombre is null then 'plafond' else 'ok' end;
end;
$$;

revoke all on function public.sante_reserver_estimation_telephone(uuid) from public, anon;
grant execute on function public.sante_reserver_estimation_telephone(uuid) to authenticated;

-- Le contrôle : s'il manque quelque chose, tout s'annule.
do $$
begin
  if to_regclass('public.sante_estimations') is null
     or to_regclass('public.sante_accords_photo') is null
     or (select count(*) from pg_proc p
         where p.pronamespace = 'public'::regnamespace
           and p.proname in ('sante_age_autorise', 'sante_noter_accord_photo',
                             'sante_reserver_estimation_telephone', 'sante_menage_accords_photo',
                             'sante_debut_adhesion_joueur')) <> 5
     or not (select relrowsecurity from pg_class where oid = 'public.sante_estimations'::regclass)
     or not (select relrowsecurity from pg_class where oid = 'public.sante_accords_photo'::regclass)
     or has_table_privilege('authenticated', 'public.sante_accords_photo', 'select')
     or has_function_privilege('anon', 'public.sante_reserver_estimation_telephone(uuid)', 'execute')
     or has_function_privilege('anon', 'public.sante_noter_accord_photo(uuid, boolean, text)', 'execute')
     or has_function_privilege('authenticated', 'public.sante_menage_accords_photo()', 'execute')
     or has_function_privilege('authenticated', 'public.sante_debut_adhesion_joueur(uuid)', 'execute')
  then
    raise exception 'La 0029 est incomplète : rien n''est enregistré, préviens Claude.';
  end if;
end;
$$;

commit;

-- Ce que l'éditeur affiche.
select 'OK : la 0029 est enregistrée' as resultat;
