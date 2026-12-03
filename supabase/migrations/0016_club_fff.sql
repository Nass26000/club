-- =====================================================================
-- CLUB XI — 0016 · la fiche du club, la compétition d'un match et le
-- classement de la poule (D85)
--
-- Demande de Nassim (3 décembre 2026) : remplir la fiche du club avec les
-- informations publiques de la FFF, mettre le calendrier de l'année et créer
-- un module « Classement ». Le site de la FFF refuse les programmes (réponse
-- 403 anti-robots) : l'application NE LIT PAS la FFF. Les données arrivent par
-- le fichier `supabase/donnees/fcm-2026-2027.sql`, puis le responsable met le
-- classement à jour à la main après chaque journée.
--
-- Ce qui est ajouté :
--   1. `clubs` : identité (affiliation, ligue, district), siège, couleurs,
--      e-mail OFFICIEL du club, nombre d'équipes. Colonnes facultatives.
--   2. `club_stades` et `club_bureau` : les stades, et les dirigeants par leur
--      NOM ET LEUR RÔLE SEULEMENT. Aucune colonne téléphone ni e-mail, exprès :
--      les coordonnées personnelles des dirigeants n'entrent pas (choix de Nassim).
--   3. `evenements.competition` : « Régional 3 · Journée 9 », facultatif.
--   4. `classements` et `classement_lignes` : le classement d'une poule, UN par
--      équipe du club, recopié de la FFF. La place est l'ORDRE PUBLIÉ par la FFF
--      (départage aux confrontations directes, que l'application ne peut pas
--      recalculer) : une donnée saisie, pas un rang calculé (D85).
--   5. `enregistrer_classement(...)` : remplace d'un coup toutes les lignes.
--
-- Droits (RLS) :
--   · lecture : tout membre actif du club (« tout le club », choix de Nassim) ;
--   · écriture : le responsable seul ;
--   · aucun accès pour anon ; rien ne passe d'un club à l'autre (clés composées
--     (club_id, …) comme `evenements`).
-- Journal : stades, bureau et en-tête du classement (`journaliser`). Les lignes du
-- classement ne le sont pas : remplacées à chaque journée, données publiques,
-- l'en-tête suffit à dire qui a mis à jour et quand.
--
-- Non destructive : des colonnes, des tables, une fonction. Retour en arrière :
--   drop function if exists public.enregistrer_classement(uuid, text, integer, date, jsonb);
--   drop table if exists public.classement_lignes;
--   drop table if exists public.classements;
--   drop table if exists public.club_bureau;
--   drop table if exists public.club_stades;
--   alter table public.evenements drop column if exists competition;
--   alter table public.clubs drop column if exists numero_affiliation,
--     drop column if exists ligue, drop column if exists district,
--     drop column if exists siege, drop column if exists couleurs,
--     drop column if exists email_officiel, drop column if exists nombre_equipes;
-- (ce retour en arrière EFFACE la fiche enrichie, les stades, le bureau, les
-- compétitions des matchs et les classements ; les matchs eux-mêmes restent.)
-- Suppose 0001, 0002 et 0005 jouées.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. La fiche du club
-- ---------------------------------------------------------------------

-- Une instruction par colonne : `tests/unit/colonnes.test.ts` lit les migrations ainsi.
alter table public.clubs add column if not exists numero_affiliation text
    check (numero_affiliation is null or numero_affiliation ~ '^[0-9]{1,12}$');
alter table public.clubs add column if not exists ligue text
    check (ligue is null or (char_length(btrim(ligue)) between 1 and 80 and ligue !~ '[[:cntrl:]]'));
alter table public.clubs add column if not exists district text
    check (district is null or (char_length(btrim(district)) between 1 and 80 and district !~ '[[:cntrl:]]'));
-- Le siège tient sur plusieurs lignes (BP, rue, stade, code postal) : retours à la ligne permis.
alter table public.clubs add column if not exists siege text
    check (siege is null or (char_length(btrim(siege)) between 1 and 200
                             and siege !~ '[\x01-\x09\x0B\x0C\x0E-\x1F\x7F]'));
alter table public.clubs add column if not exists couleurs text
    check (couleurs is null or (char_length(btrim(couleurs)) between 1 and 60 and couleurs !~ '[[:cntrl:]]'));
-- L'adresse OFFICIELLE du club (ex. celle donnée par la ligue), jamais celle d'une personne.
alter table public.clubs add column if not exists email_officiel text
    check (email_officiel is null or (char_length(email_officiel) <= 120
                                      and email_officiel ~ '^[^@[:space:][:cntrl:]]+@[^@[:space:][:cntrl:]]+\.[^@[:space:][:cntrl:]]+$'));
alter table public.clubs add column if not exists nombre_equipes integer
    check (nombre_equipes is null or nombre_equipes between 0 and 99);

comment on column public.clubs.email_officiel is
  'L''adresse officielle du club. Jamais l''e-mail personnel d''un dirigeant (D85).';

grant update (numero_affiliation, ligue, district, siege, couleurs, email_officiel, nombre_equipes)
  on table public.clubs to authenticated;
-- La politique « club_modification_par_le_responsable » (0002) s'applique : le
-- responsable seul. Le journal et `modifie_le` sont déjà branchés sur `clubs`.

-- ---------------------------------------------------------------------
-- 2. Les stades et le bureau
-- ---------------------------------------------------------------------

create table if not exists public.club_stades (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  nom        text not null check (char_length(btrim(nom)) between 1 and 80 and nom !~ '[[:cntrl:]]'),
  adresse    text not null default '' check (char_length(adresse) <= 200 and adresse !~ '[[:cntrl:]]'),
  ordre      integer not null default 0 check (ordre between 0 and 99),
  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);

create index if not exists club_stades_club on public.club_stades (club_id, ordre);

comment on table public.club_stades is
  'Les stades du club (nom, adresse). Lecture : membres ; écriture : responsable (D85).';

-- Le NOM et le RÔLE seulement : aucune colonne pour un téléphone ou un e-mail.
create table if not exists public.club_bureau (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  -- Ni « @ » ni suite de chiffres façon téléphone : noms et rôles seulement.
  nom        text not null check (char_length(btrim(nom)) between 1 and 80 and nom !~ '[[:cntrl:]]'
                                  and nom !~ '@' and nom !~ '[0-9][0-9 .]{7,}'),
  role       text not null check (char_length(btrim(role)) between 1 and 80 and role !~ '[[:cntrl:]]'
                                  and role !~ '@' and role !~ '[0-9][0-9 .]{7,}'),
  ordre      integer not null default 0 check (ordre between 0 and 99),
  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);

create index if not exists club_bureau_club on public.club_bureau (club_id, ordre);

comment on table public.club_bureau is
  'Les dirigeants du club : nom et rôle seulement, jamais de coordonnées personnelles (D85).';

-- ---------------------------------------------------------------------
-- 3. La compétition d'un match
-- ---------------------------------------------------------------------

alter table public.evenements
  add column if not exists competition text
    check (competition is null or (char_length(btrim(competition)) between 1 and 80
                                   and competition !~ '[[:cntrl:]]'));

-- Une séance n'a pas de compétition.
alter table public.evenements
  drop constraint if exists evenement_competition_seulement_pour_un_match;
alter table public.evenements
  add constraint evenement_competition_seulement_pour_un_match
  check (competition is null or type = 'match');

comment on column public.evenements.competition is
  'La compétition et le tour d''un match (« Régional 3 · Journée 9 »). NULL = non précisé, ou séance.';

grant insert (competition), update (competition) on table public.evenements to authenticated;

-- ---------------------------------------------------------------------
-- 4. Le classement de la poule
-- ---------------------------------------------------------------------

create table if not exists public.classements (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  equipe_id   uuid not null,
  competition text not null check (char_length(btrim(competition)) between 1 and 80
                                   and competition !~ '[[:cntrl:]]'),
  -- Le classement est arrêté après cette journée (0 : avant la première).
  journee     integer not null check (journee between 0 and 50),
  -- La date à laquelle il a été relevé sur le site de la FFF.
  arrete_le   date not null,
  cree_le     timestamptz not null default now(),
  modifie_le  timestamptz not null default now(),

  constraint classement_equipe_du_meme_club
    foreign key (club_id, equipe_id) references public.equipes (club_id, id)
    on delete cascade,
  -- Un seul classement par équipe : la poule où elle joue.
  constraint classement_un_par_equipe unique (equipe_id),
  constraint classement_unique_dans_son_club unique (club_id, id)
);

create table if not exists public.classement_lignes (
  id             uuid primary key default gen_random_uuid(),
  club_id        uuid not null references public.clubs (id) on delete cascade,
  classement_id  uuid not null,
  -- L'ordre PUBLIÉ par la FFF : la place, telle quelle.
  ordre          integer not null check (ordre between 1 and 30),
  equipe         text not null check (char_length(btrim(equipe)) between 1 and 80 and equipe !~ '[[:cntrl:]]'),
  -- La ligne du club lui-même, surlignée à l'écran.
  est_nous       boolean not null default false,
  -- Négatif possible : une pénalité retire des points.
  points         integer not null check (points between -50 and 200),
  joues          integer not null check (joues between 0 and 60),
  gagnes         integer not null check (gagnes between 0 and 60),
  nuls           integer not null check (nuls between 0 and 60),
  perdus         integer not null check (perdus between 0 and 60),
  buts_pour      integer not null check (buts_pour between 0 and 300),
  buts_contre    integer not null check (buts_contre between 0 and 300),

  constraint classement_ligne_bilan check (gagnes + nuls + perdus <= joues),
  constraint classement_ligne_du_meme_club
    foreign key (club_id, classement_id) references public.classements (club_id, id)
    on delete cascade,
  constraint classement_ligne_ordre_unique unique (classement_id, ordre)
);

-- Une seule ligne « nous » par classement.
create unique index if not exists classement_une_ligne_nous
  on public.classement_lignes (classement_id)
  where est_nous;

create index if not exists classement_lignes_club on public.classement_lignes (club_id);

comment on table public.classements is
  'Le classement de la poule d''une équipe, recopié de la FFF (D85). Lecture : membres ; écriture : responsable.';
comment on table public.classement_lignes is
  'Une équipe de la poule. `ordre` = la place publiée par la FFF, pas un rang calculé (D85).';

-- ---------------------------------------------------------------------
-- Droits
-- ---------------------------------------------------------------------

alter table public.club_stades       enable row level security;
alter table public.club_bureau       enable row level security;
alter table public.classements       enable row level security;
alter table public.classement_lignes enable row level security;

revoke all on table public.club_stades       from public, anon, authenticated;
revoke all on table public.club_bureau       from public, anon, authenticated;
revoke all on table public.classements       from public, anon, authenticated;
revoke all on table public.classement_lignes from public, anon, authenticated;

grant select, delete on table public.club_stades to authenticated;
grant insert (club_id, nom, adresse, ordre) on table public.club_stades to authenticated;
grant update (nom, adresse, ordre) on table public.club_stades to authenticated;

grant select, delete on table public.club_bureau to authenticated;
grant insert (club_id, nom, role, ordre) on table public.club_bureau to authenticated;
grant update (nom, role, ordre) on table public.club_bureau to authenticated;

grant select, delete on table public.classements to authenticated;
grant insert (club_id, equipe_id, competition, journee, arrete_le) on table public.classements to authenticated;
grant update (competition, journee, arrete_le) on table public.classements to authenticated;

grant select, delete on table public.classement_lignes to authenticated;
grant insert (club_id, classement_id, ordre, equipe, est_nous, points, joues, gagnes, nuls,
              perdus, buts_pour, buts_contre)
  on table public.classement_lignes to authenticated;
-- Aucune modification d'une ligne : on remplace le classement entier.

do $$
declare
  t text;
begin
  foreach t in array array['club_stades', 'club_bureau', 'classements', 'classement_lignes']
  loop
    execute format('drop policy if exists "%s_lecture" on public.%I', t, t);
    execute format(
      'create policy "%s_lecture" on public.%I for select to authenticated
         using (public.est_membre(club_id))', t, t);

    execute format('drop policy if exists "%s_creation" on public.%I', t, t);
    execute format(
      'create policy "%s_creation" on public.%I for insert to authenticated
         with check (public.a_role(club_id, ''responsable''))', t, t);

    execute format('drop policy if exists "%s_suppression" on public.%I', t, t);
    execute format(
      'create policy "%s_suppression" on public.%I for delete to authenticated
         using (public.a_role(club_id, ''responsable''))', t, t);
  end loop;

  foreach t in array array['club_stades', 'club_bureau', 'classements']
  loop
    execute format('drop policy if exists "%s_modification" on public.%I', t, t);
    execute format(
      'create policy "%s_modification" on public.%I for update to authenticated
         using (public.a_role(club_id, ''responsable''))
         with check (public.a_role(club_id, ''responsable''))', t, t);

    execute format('drop trigger if exists marquer_modification on public.%I', t);
    execute format(
      'create trigger marquer_modification before update on public.%I
         for each row execute function public.marquer_modification()', t);

    execute format('drop trigger if exists journaliser on public.%I', t);
    execute format(
      'create trigger journaliser after insert or update or delete on public.%I
         for each row execute function public.journaliser()', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Enregistrer un classement d'un coup
-- ---------------------------------------------------------------------
-- `security invoker` : la RLS de l'appelant s'applique à chaque écriture. La
-- vérification du rôle au début ne sert qu'à donner un refus clair ; c'est la
-- base qui refuse de toute façon. Tout se fait dans une transaction : une ligne
-- refusée annule l'ensemble, l'ancien classement reste.

create or replace function public.enregistrer_classement(
  p_equipe      uuid,
  p_competition text,
  p_journee     integer,
  p_arrete_le   date,
  p_lignes      jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_club  uuid;
  v_id    uuid;
  v_ligne jsonb;
  v_ordre integer := 0;
begin
  select e.club_id into v_club from public.equipes e where e.id = p_equipe;
  if v_club is null or not public.a_role(v_club, 'responsable') then
    raise exception 'classement_refuse' using errcode = '42501';
  end if;
  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array'
     or jsonb_array_length(p_lignes) not between 2 and 30 then
    raise exception 'classement_lignes_invalides' using errcode = '22023';
  end if;

  insert into public.classements (club_id, equipe_id, competition, journee, arrete_le)
  values (v_club, p_equipe, p_competition, p_journee, p_arrete_le)
  on conflict (equipe_id) do update
    set competition = excluded.competition,
        journee     = excluded.journee,
        arrete_le   = excluded.arrete_le
  returning id into v_id;

  delete from public.classement_lignes where classement_id = v_id;

  for v_ligne in select value from jsonb_array_elements(p_lignes)
  loop
    if jsonb_typeof(v_ligne) <> 'object' then
      raise exception 'classement_lignes_invalides' using errcode = '22023';
    end if;
    v_ordre := v_ordre + 1;
    insert into public.classement_lignes (
      club_id, classement_id, ordre, equipe, est_nous, points, joues, gagnes, nuls,
      perdus, buts_pour, buts_contre)
    values (
      v_club, v_id, v_ordre,
      v_ligne ->> 'equipe',
      coalesce((v_ligne ->> 'estNous')::boolean, false),
      (v_ligne ->> 'points')::integer,
      (v_ligne ->> 'joues')::integer,
      (v_ligne ->> 'gagnes')::integer,
      (v_ligne ->> 'nuls')::integer,
      (v_ligne ->> 'perdus')::integer,
      (v_ligne ->> 'butsPour')::integer,
      (v_ligne ->> 'butsContre')::integer);
  end loop;

  return v_id;
end;
$$;

comment on function public.enregistrer_classement(uuid, text, integer, date, jsonb) is
  'Remplace le classement d''une équipe (en-tête et lignes), d''un coup. Responsable seul ; RLS de l''appelant (D85).';

revoke all on function public.enregistrer_classement(uuid, text, integer, date, jsonb) from public, anon;
grant execute on function public.enregistrer_classement(uuid, text, integer, date, jsonb) to authenticated;
