-- CLUB XI — Palier 2 — club, saison, équipes, adhésions, invitations, journal d'audit
--
-- Spécification : docs/specs/palier-2.md
--
-- Règles non négociables appliquées ici (CLAUDE.md) :
--   · chaque table métier porte `club_id` et une politique RLS, dans CETTE migration ;
--   · aucune donnée ne passe d'un club à l'autre ;
--   · les permissions sont vérifiées par le serveur (RLS), jamais par l'affichage ;
--   · les modifications sensibles sont journalisées (`audit_log`).
--
-- Les rôles et périmètres sont du texte avec contrainte `check`, et non des types
-- `enum` : ajouter un rôle plus tard ne demandera pas de réécrire le type.
--
-- `force row level security` n'est volontairement activé sur aucune table : le
-- propriétaire des tables doit pouvoir écrire depuis les fonctions `security definer`
-- ci-dessous (création du club, acceptation d'une invitation, journal d'audit). Les
-- rôles du navigateur — `anon` et `authenticated` — restent entièrement contraints
-- par la RLS : ce sont eux qui comptent. Même raisonnement qu'au palier 0-1.

-- ===========================================================================
-- 1. Tables
-- ===========================================================================

-- --- clubs : la racine. Pas de `club_id` : c'est lui. ----------------------
create table if not exists public.clubs (
  id         uuid primary key default gen_random_uuid(),
  nom        text not null check (char_length(btrim(nom)) between 1 and 80),
  ville      text not null default '' check (char_length(ville) <= 80),
  pays       text not null default 'France' check (char_length(pays) <= 60),
  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);

comment on table public.clubs is
  'Un club. Racine de l''isolement : toute table métier porte son club_id.';

-- --- saisons : une seule active par club ----------------------------------
create table if not exists public.saisons (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  libelle    text not null check (char_length(btrim(libelle)) between 1 and 60),
  debut      date not null,
  fin        date not null,
  active     boolean not null default false,
  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now(),
  constraint saison_dates_dans_l_ordre check (fin > debut),
  -- Nécessaire pour que `equipes` puisse viser (club_id, saison_id) d'un seul tenant.
  constraint saison_unique_dans_son_club unique (club_id, id)
);

-- Une seule saison active par club, garanti par la base et non par l'écran (S-02).
create unique index if not exists saison_active_unique_par_club
  on public.saisons (club_id)
  where active;

-- --- equipes --------------------------------------------------------------
create table if not exists public.equipes (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  saison_id  uuid,
  nom        text not null check (char_length(btrim(nom)) between 1 and 60),
  categorie  text not null check (categorie in ('seniors_r3', 'reserve')),
  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now(),
  -- La saison doit appartenir AU MÊME club. Une liste déroulante trafiquée ne
  -- suffit donc pas à rattacher une équipe à la saison d'un autre club.
  -- Aucune action en cascade exprès : supprimer une saison qui porte encore des
  -- équipes est refusé par la base. L'écran détache les équipes d'abord et le dit.
  constraint equipe_saison_du_meme_club
    foreign key (club_id, saison_id) references public.saisons (club_id, id),
  -- Nécessaire pour que `adhesions` et `invitations` visent (club_id, equipe_id).
  constraint equipe_unique_dans_son_club unique (club_id, id)
);

comment on column public.equipes.saison_id is
  'Facultatif : un club peut avoir ses équipes avant d''avoir saisi sa saison.';

-- --- adhesions : qui est dans quel club, avec quel rôle -------------------
create table if not exists public.adhesions (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       text not null check (role in ('responsable', 'entraineur', 'joueur')),
  perimetre  text not null default 'club' check (perimetre in ('club', 'equipe')),
  equipe_id  uuid,
  debut      date not null default current_date,
  fin        date,
  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now(),
  constraint adhesion_perimetre_coherent check (
    (perimetre = 'equipe' and equipe_id is not null)
    or (perimetre = 'club' and equipe_id is null)
  ),
  -- Un responsable administre tout le club : il n'est jamais limité à une équipe.
  constraint adhesion_responsable_au_perimetre_club check (
    role <> 'responsable' or perimetre = 'club'
  ),
  constraint adhesion_dates_dans_l_ordre check (fin is null or fin >= debut),
  -- `restrict` et non `cascade` : supprimer une équipe ne doit pas effacer en
  -- silence le rôle de son entraîneur. L'écran détache les membres d'abord et le
  -- dit. (`set null` est impossible : la contrainte de périmètre ci-dessus
  -- l'interdirait.)
  constraint adhesion_equipe_du_meme_club
    foreign key (club_id, equipe_id) references public.equipes (club_id, id)
    on delete restrict
);

-- Pas deux fois le même rôle actif sur le même périmètre pour la même personne.
create unique index if not exists adhesion_unique_active
  on public.adhesions (
    club_id,
    user_id,
    role,
    coalesce(equipe_id, '00000000-0000-0000-0000-000000000000'::uuid)
  )
  where fin is null;

create index if not exists adhesion_par_personne on public.adhesions (user_id);
create index if not exists adhesion_par_club on public.adhesions (club_id);

comment on table public.adhesions is
  'Appartenance d''une personne à un club avec un rôle. Une personne peut cumuler plusieurs rôles et plusieurs clubs (PRD §2).';

-- --- invitations : rejoindre un club par lien (S-01) ----------------------
create table if not exists public.invitations (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  jeton        uuid not null default gen_random_uuid() unique,
  role         text not null check (role in ('responsable', 'entraineur', 'joueur')),
  perimetre    text not null default 'club' check (perimetre in ('club', 'equipe')),
  equipe_id    uuid,
  email        text check (email is null or char_length(email) <= 180),
  cree_par     uuid references public.profiles (id) on delete set null,
  cree_le      timestamptz not null default now(),
  expire_le    timestamptz not null default now() + interval '14 days',
  utilisee_le  timestamptz,
  utilisee_par uuid references public.profiles (id) on delete set null,
  revoquee_le  timestamptz,
  modifie_le   timestamptz not null default now(),
  constraint invitation_perimetre_coherent check (
    (perimetre = 'equipe' and equipe_id is not null)
    or (perimetre = 'club' and equipe_id is null)
  ),
  constraint invitation_responsable_au_perimetre_club check (
    role <> 'responsable' or perimetre = 'club'
  ),
  -- Un lien d'invitation ne doit pas pouvoir être prolongé indéfiniment : la
  -- durée est bornée en base, et pas seulement par le défaut de 14 jours.
  constraint invitation_duree_bornee check (
    expire_le > cree_le and expire_le <= cree_le + interval '60 days'
  ),
  -- `cascade` ici, à la différence des adhésions : une invitation vers une
  -- équipe supprimée n'a plus de sens, et personne ne perd de droit.
  constraint invitation_equipe_du_meme_club
    foreign key (club_id, equipe_id) references public.equipes (club_id, id)
    on delete cascade
);

comment on table public.invitations is
  'Lien d''invitation à usage unique. Le jeton n''est lisible que par le staff responsable du club ; une personne invitée passe par les fonctions lire_invitation() et rejoindre_club().';

-- --- audit_log : écrit par les déclencheurs, jamais par le navigateur -----
create table if not exists public.audit_log (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid references public.clubs (id) on delete cascade,
  user_id     uuid,
  action      text not null check (action in ('creation', 'modification', 'suppression', 'acces')),
  table_cible text not null,
  ligne_id    uuid,
  details     jsonb,
  horodatage  timestamptz not null default now()
);

create index if not exists audit_par_club on public.audit_log (club_id, horodatage desc);

comment on table public.audit_log is
  'Journal des modifications sensibles. Lisible par le responsable du club uniquement. Le journal des ACCÈS aux fiches et aux vidéos arrive avec elles (paliers 3 et 5).';

-- ===========================================================================
-- 2. Fonctions d'aide des politiques (TRD §4)
--
-- `security definer` est indispensable : les politiques de `adhesions`
-- appellent ces fonctions, qui lisent `adhesions`. Sans `definer`, lire une
-- adhésion demanderait de lire une adhésion — récursion infinie.
-- `search_path` vide : aucun schéma ne peut être détourné par un appelant.
-- ===========================================================================

create or replace function public.est_membre(p_club uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.adhesions a
    where a.club_id = p_club
      and a.user_id = (select auth.uid())
      and a.debut <= current_date
      and (a.fin is null or a.fin >= current_date)
  );
$$;

create or replace function public.a_role(p_club uuid, p_role text)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.adhesions a
    where a.club_id = p_club
      and a.user_id = (select auth.uid())
      and a.role = p_role
      and a.debut <= current_date
      and (a.fin is null or a.fin >= current_date)
  );
$$;

create or replace function public.entraine_equipe(p_equipe uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.adhesions a
    join public.equipes e on e.id = p_equipe and e.club_id = a.club_id
    where a.user_id = (select auth.uid())
      and a.role = 'entraineur'
      and (a.perimetre = 'club' or a.equipe_id = p_equipe)
      and a.debut <= current_date
      and (a.fin is null or a.fin >= current_date)
  );
$$;

-- Quelqu'un d'autre est-il déjà membre de ce club ? Sert à empêcher un
-- responsable d'enrôler d'office un compte qui n'a rien demandé : on n'entre
-- dans un club que par un lien d'invitation (S-01).
create or replace function public.est_membre_du_club(p_club uuid, p_personne uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.adhesions a
    where a.club_id = p_club
      and a.user_id = p_personne
      and a.debut <= current_date
      and (a.fin is null or a.fin >= current_date)
  );
$$;

-- Le staff doit pouvoir lire le NOM des membres pour les afficher dans E05.
-- Traduction exacte de la matrice du PRD §2 : le responsable voit tout son
-- club, l'entraîneur SES ÉQUIPES seulement, le joueur rien que lui-même.
create or replace function public.est_staff_de_la_personne(p_personne uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.adhesions cible
    join public.adhesions moi on moi.club_id = cible.club_id
    where cible.user_id = p_personne
      and cible.debut <= current_date
      and (cible.fin is null or cible.fin >= current_date)
      and moi.user_id = (select auth.uid())
      and moi.debut <= current_date
      and (moi.fin is null or moi.fin >= current_date)
      and (
        moi.role = 'responsable'
        or (
          moi.role = 'entraineur'
          and cible.equipe_id is not null
          and (moi.perimetre = 'club' or moi.equipe_id = cible.equipe_id)
        )
      )
  );
$$;

revoke all on function public.est_membre(uuid) from public, anon;
revoke all on function public.a_role(uuid, text) from public, anon;
revoke all on function public.entraine_equipe(uuid) from public, anon;
revoke all on function public.est_membre_du_club(uuid, uuid) from public, anon;
revoke all on function public.est_staff_de_la_personne(uuid) from public, anon;

grant execute on function public.est_membre(uuid) to authenticated;
grant execute on function public.a_role(uuid, text) to authenticated;
grant execute on function public.entraine_equipe(uuid) to authenticated;
grant execute on function public.est_membre_du_club(uuid, uuid) to authenticated;
grant execute on function public.est_staff_de_la_personne(uuid) to authenticated;

-- ===========================================================================
-- 3. Déclencheurs d'intendance
-- ===========================================================================

-- `modifie_le` tenu par la base : le navigateur ne peut pas mentir dessus.
create or replace function public.marquer_modification()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.modifie_le := now();
  return new;
end;
$$;

-- Une seule saison active par club : activer la nouvelle désactive l'ancienne,
-- dans la même transaction. L'index unique partiel refuserait l'inverse.
create or replace function public.une_seule_saison_active()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.active then
    update public.saisons
       set active = false
     where club_id = new.club_id
       and id <> new.id
       and active;
  end if;
  return new;
end;
$$;

-- Un club sans responsable actif ne serait plus administrable par personne.
create or replace function public.garder_un_responsable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid := old.club_id;
begin
  -- Le club lui-même est en train de disparaître : rien à défendre.
  if not exists (select 1 from public.clubs where id = v_club) then
    return old;
  end if;

  -- Compte supprimé (droit à l'effacement, RGPD) : la suppression en cascade de
  -- l'adhésion ne doit pas être bloquée. La ligne `profiles` a déjà disparu.
  if tg_op = 'DELETE'
     and not exists (select 1 from public.profiles where id = old.user_id) then
    return old;
  end if;

  -- On compte les AUTRES responsables (`a.id <> old.id`), jamais celui qu'on est
  -- en train de modifier. Se compter soi-même ouvrait deux trous : se donner la
  -- date du jour, ou celle de demain, laissait passer — et le club se retrouvait
  -- sans responsable le lendemain, sans aucun moyen d'en renommer un.
  --
  -- Tant qu'il est le seul, le dernier responsable reste responsable et SANS
  -- date de fin. Pour partir, il nomme d'abord quelqu'un d'autre. C'est la règle
  -- la plus simple à expliquer, et la seule qui ne laisse pas de club orphelin.
  if old.role = 'responsable'
     and not exists (
       select 1
       from public.adhesions a
       where a.club_id = v_club
         and a.id <> old.id
         and a.role = 'responsable'
         and a.debut <= current_date
         and (a.fin is null or a.fin > current_date)
     )
     and (tg_op = 'DELETE' or new.role <> 'responsable' or new.fin is not null)
  then
    raise exception 'DERNIER_RESPONSABLE'
      using hint = 'Nommez un autre responsable avant de retirer celui-ci.';
  end if;

  -- Déclencheur `after` : la valeur rendue est ignorée.
  return null;
end;
$$;

-- Journal d'audit. `security definer` parce qu'aucun rôle du navigateur n'a le
-- droit d'écrire dans `audit_log` : seuls ces déclencheurs y écrivent.
create or replace function public.journaliser()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_avant   jsonb;
  v_apres   jsonb;
  v_action  text;
  v_details jsonb;
  v_ligne   uuid;
  v_club    uuid;
begin
  if tg_op = 'DELETE' then
    v_action := 'suppression';
    v_avant := to_jsonb(old) - 'jeton';
    v_details := jsonb_build_object('avant', v_avant);
    v_apres := v_avant;
  elsif tg_op = 'UPDATE' then
    v_action := 'modification';
    v_avant := to_jsonb(old) - 'jeton';
    v_apres := to_jsonb(new) - 'jeton';
    v_details := jsonb_build_object('avant', v_avant, 'apres', v_apres);
  else
    v_action := 'creation';
    v_apres := to_jsonb(new) - 'jeton';
    v_details := jsonb_build_object('apres', v_apres);
  end if;

  v_ligne := (v_apres ->> 'id')::uuid;
  if tg_table_name = 'clubs' then
    v_club := v_ligne;
  else
    v_club := (v_apres ->> 'club_id')::uuid;
  end if;

  -- Le club lui-même a disparu (ou disparaît) : la ligne de journal n'aurait plus
  -- de club à viser, et sa clé étrangère serait refusée. Il n'y a d'ailleurs plus
  -- rien à auditer : les lignes d'audit du club partent avec lui.
  if v_club is null or not exists (select 1 from public.clubs where id = v_club) then
    return null;
  end if;

  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (v_club, (select auth.uid()), v_action, tg_table_name::text, v_ligne, v_details);

  return null;
end;
$$;

comment on function public.journaliser() is
  'Écrit une ligne d''audit. Le jeton d''invitation est retiré des détails : un journal ne doit jamais recopier un secret.';

revoke all on function public.marquer_modification() from public, anon, authenticated;
revoke all on function public.une_seule_saison_active() from public, anon, authenticated;
revoke all on function public.garder_un_responsable() from public, anon, authenticated;
revoke all on function public.journaliser() from public, anon, authenticated;

-- Branchements
do $$
declare
  t text;
begin
  foreach t in array array['clubs', 'saisons', 'equipes', 'adhesions', 'invitations']
  loop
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

drop trigger if exists une_seule_saison_active on public.saisons;
create trigger une_seule_saison_active
  before insert or update of active on public.saisons
  for each row execute function public.une_seule_saison_active();

drop trigger if exists garder_un_responsable on public.adhesions;
create trigger garder_un_responsable
  after update or delete on public.adhesions
  for each row execute function public.garder_un_responsable();

-- ===========================================================================
-- 4. Permissions : rien par défaut, puis le strict nécessaire
-- ===========================================================================

alter table public.clubs       enable row level security;
alter table public.saisons     enable row level security;
alter table public.equipes     enable row level security;
alter table public.adhesions   enable row level security;
alter table public.invitations enable row level security;
alter table public.audit_log   enable row level security;

revoke all on table public.clubs       from public, anon, authenticated;
revoke all on table public.saisons     from public, anon, authenticated;
revoke all on table public.equipes     from public, anon, authenticated;
revoke all on table public.adhesions   from public, anon, authenticated;
revoke all on table public.invitations from public, anon, authenticated;
revoke all on table public.audit_log   from public, anon, authenticated;

-- Les colonnes techniques (`id`, `club_id`, `cree_le`, `modifie_le`) ne sont
-- jamais écrites depuis le navigateur : elles ne sont pas dans les droits.
-- Un club se crée par `creer_club()` et ne se supprime pas depuis l'application.
grant select                           on table public.clubs       to authenticated;
grant update (nom, ville, pays)        on table public.clubs       to authenticated;

grant select, delete                            on table public.saisons to authenticated;
grant insert (club_id, libelle, debut, fin, active) on table public.saisons to authenticated;
grant update (libelle, debut, fin, active)      on table public.saisons to authenticated;

grant select, delete                             on table public.equipes to authenticated;
grant insert (club_id, saison_id, nom, categorie) on table public.equipes to authenticated;
grant update (saison_id, nom, categorie)         on table public.equipes to authenticated;

grant select, delete                                            on table public.adhesions to authenticated;
grant insert (club_id, user_id, role, perimetre, equipe_id, debut) on table public.adhesions to authenticated;
-- Ni `club_id` ni `user_id` ne se modifient : une adhésion ne change pas de club
-- ni de titulaire. On la termine (`fin`) et on en crée une autre.
grant update (role, perimetre, equipe_id, fin)                  on table public.adhesions to authenticated;

grant select                                             on table public.invitations to authenticated;
grant insert (club_id, role, perimetre, equipe_id, email, cree_par, expire_le)
                                                         on table public.invitations to authenticated;
-- Une invitation ne se modifie pas : elle se révoque.
grant update (revoquee_le)                               on table public.invitations to authenticated;

grant select on table public.audit_log to authenticated;

-- --- clubs ----------------------------------------------------------------
drop policy if exists "club_lecture_par_ses_membres" on public.clubs;
create policy "club_lecture_par_ses_membres"
  on public.clubs for select to authenticated
  using (public.est_membre(id));

drop policy if exists "club_modification_par_le_responsable" on public.clubs;
create policy "club_modification_par_le_responsable"
  on public.clubs for update to authenticated
  using (public.a_role(id, 'responsable'))
  with check (public.a_role(id, 'responsable'));

-- Aucune politique d'insertion : un club naît par `creer_club()`, qui crée son
-- responsable dans la même transaction. Aucune politique de suppression.

-- --- saisons --------------------------------------------------------------
drop policy if exists "saison_lecture_par_les_membres" on public.saisons;
create policy "saison_lecture_par_les_membres"
  on public.saisons for select to authenticated
  using (public.est_membre(club_id));

drop policy if exists "saison_creation_par_le_responsable" on public.saisons;
create policy "saison_creation_par_le_responsable"
  on public.saisons for insert to authenticated
  with check (public.a_role(club_id, 'responsable'));

drop policy if exists "saison_modification_par_le_responsable" on public.saisons;
create policy "saison_modification_par_le_responsable"
  on public.saisons for update to authenticated
  using (public.a_role(club_id, 'responsable'))
  with check (public.a_role(club_id, 'responsable'));

drop policy if exists "saison_suppression_par_le_responsable" on public.saisons;
create policy "saison_suppression_par_le_responsable"
  on public.saisons for delete to authenticated
  using (public.a_role(club_id, 'responsable'));

-- --- equipes --------------------------------------------------------------
drop policy if exists "equipe_lecture_par_les_membres" on public.equipes;
create policy "equipe_lecture_par_les_membres"
  on public.equipes for select to authenticated
  using (public.est_membre(club_id));

drop policy if exists "equipe_creation_par_le_responsable" on public.equipes;
create policy "equipe_creation_par_le_responsable"
  on public.equipes for insert to authenticated
  with check (public.a_role(club_id, 'responsable'));

drop policy if exists "equipe_modification_par_le_responsable" on public.equipes;
create policy "equipe_modification_par_le_responsable"
  on public.equipes for update to authenticated
  using (public.a_role(club_id, 'responsable'))
  with check (public.a_role(club_id, 'responsable'));

drop policy if exists "equipe_suppression_par_le_responsable" on public.equipes;
create policy "equipe_suppression_par_le_responsable"
  on public.equipes for delete to authenticated
  using (public.a_role(club_id, 'responsable'));

-- --- adhesions ------------------------------------------------------------
-- Lecture : la sienne ; tout le club si responsable ; ses équipes si entraîneur.
-- C'est la fondation de T03 : un joueur ne lit que sa propre ligne.
drop policy if exists "adhesion_lecture" on public.adhesions;
create policy "adhesion_lecture"
  on public.adhesions for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.a_role(club_id, 'responsable')
    or (equipe_id is not null and public.entraine_equipe(equipe_id))
  );

-- Le responsable ajoute un RÔLE à quelqu'un qui est déjà dans le club ; il ne
-- fait pas entrer un inconnu. Sans cette condition, connaître l'identifiant
-- d'un compte (ils circulent) suffirait à l'enrôler sans son accord, puis à
-- lire son nom par la politique sur `profiles`. On n'entre dans un club que
-- par un lien d'invitation, c'est-à-dire par `rejoindre_club()`, qui est
-- `security definer` et n'est pas soumise à cette politique.
drop policy if exists "adhesion_creation_par_le_responsable" on public.adhesions;
create policy "adhesion_creation_par_le_responsable"
  on public.adhesions for insert to authenticated
  with check (
    public.a_role(club_id, 'responsable')
    and (user_id = (select auth.uid()) or public.est_membre_du_club(club_id, user_id))
  );

drop policy if exists "adhesion_modification_par_le_responsable" on public.adhesions;
create policy "adhesion_modification_par_le_responsable"
  on public.adhesions for update to authenticated
  using (public.a_role(club_id, 'responsable'))
  with check (public.a_role(club_id, 'responsable'));

drop policy if exists "adhesion_suppression_par_le_responsable" on public.adhesions;
create policy "adhesion_suppression_par_le_responsable"
  on public.adhesions for delete to authenticated
  using (public.a_role(club_id, 'responsable'));

-- --- invitations ----------------------------------------------------------
-- Le jeton est un secret : personne d'autre que le staff responsable du club ne
-- lit cette table. La personne invitée passe par les deux fonctions dédiées.
drop policy if exists "invitation_lecture_par_le_responsable" on public.invitations;
create policy "invitation_lecture_par_le_responsable"
  on public.invitations for select to authenticated
  using (public.a_role(club_id, 'responsable'));

drop policy if exists "invitation_creation_par_le_responsable" on public.invitations;
create policy "invitation_creation_par_le_responsable"
  on public.invitations for insert to authenticated
  with check (
    public.a_role(club_id, 'responsable')
    and (cree_par is null or cree_par = (select auth.uid()))
  );

-- La révocation est à SENS UNIQUE : `revoquee_le` ne peut pas repasser à null,
-- donc un lien annulé ne ressuscite jamais.
drop policy if exists "invitation_revocation_par_le_responsable" on public.invitations;
create policy "invitation_revocation_par_le_responsable"
  on public.invitations for update to authenticated
  using (public.a_role(club_id, 'responsable'))
  with check (public.a_role(club_id, 'responsable') and revoquee_le is not null);

-- --- audit_log ------------------------------------------------------------
drop policy if exists "audit_lecture_par_le_responsable" on public.audit_log;
create policy "audit_lecture_par_le_responsable"
  on public.audit_log for select to authenticated
  using (club_id is not null and public.a_role(club_id, 'responsable'));

-- Aucune politique d'écriture : seuls les déclencheurs `security definer`
-- écrivent dans le journal. Personne ne peut l'effacer ni le réécrire.

-- --- profiles : le staff lit le nom des membres qu'il encadre -------------
-- Sans cela, E05 afficherait une liste de membres sans nom. Le responsable voit
-- tout son club, l'entraîneur ses équipes seulement, et un joueur continue de
-- ne lire que sa propre ligne (palier 0-1).
drop policy if exists "profil_lecture_par_le_responsable_du_club" on public.profiles;
drop policy if exists "profil_lecture_par_le_staff_du_club" on public.profiles;
create policy "profil_lecture_par_le_staff_du_club"
  on public.profiles for select to authenticated
  using (public.est_staff_de_la_personne(id));

-- ===========================================================================
-- 5. Écritures qui demandent plus qu'une politique
-- ===========================================================================

-- Créer un club et devenir son responsable : indivisible. Une politique
-- d'insertion sur `clubs` laisserait exister un club sans responsable.
create or replace function public.creer_club(
  p_nom             text,
  p_ville           text default '',
  p_pays            text default 'France',
  p_avec_structure  boolean default true,
  p_saison_libelle  text default null,
  p_saison_debut    date default null,
  p_saison_fin      date default null,
  p_equipe_seniors  text default null,
  p_equipe_reserve  text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := (select auth.uid());
  v_club   uuid;
  v_saison uuid;
  v_nom    text := btrim(coalesce(p_nom, ''));
begin
  if v_user is null then
    raise exception 'CONNEXION_REQUISE' using errcode = '42501';
  end if;
  if char_length(v_nom) = 0 or char_length(v_nom) > 80 then
    raise exception 'NOM_DE_CLUB_INVALIDE' using errcode = '22023';
  end if;

  -- Garde-fou contre une boucle de création : personne n'administre 20 clubs.
  if (
    select count(*)
    from public.adhesions a
    where a.user_id = v_user
      and a.role = 'responsable'
      and a.fin is null
  ) >= 20 then
    raise exception 'TROP_DE_CLUBS' using errcode = '54000';
  end if;

  insert into public.clubs (nom, ville, pays)
  values (v_nom, left(btrim(coalesce(p_ville, '')), 80), left(btrim(coalesce(p_pays, 'France')), 60))
  returning id into v_club;

  insert into public.adhesions (club_id, user_id, role, perimetre)
  values (v_club, v_user, 'responsable', 'club');

  if p_avec_structure then
    insert into public.saisons (club_id, libelle, debut, fin, active)
    values (
      v_club,
      left(btrim(coalesce(nullif(btrim(coalesce(p_saison_libelle, '')), ''), 'Saison en cours')), 60),
      coalesce(p_saison_debut, current_date),
      coalesce(p_saison_fin, coalesce(p_saison_debut, current_date) + 365),
      true
    )
    returning id into v_saison;

    insert into public.equipes (club_id, saison_id, nom, categorie)
    values
      (v_club, v_saison,
       left(btrim(coalesce(nullif(btrim(coalesce(p_equipe_seniors, '')), ''), 'Seniors R3')), 60),
       'seniors_r3'),
      (v_club, v_saison,
       left(btrim(coalesce(nullif(btrim(coalesce(p_equipe_reserve, '')), ''), 'Réserve')), 60),
       'reserve');
  end if;

  return v_club;
end;
$$;

-- Ce qu'une personne NON encore membre peut voir d'une invitation : le nom du
-- club et le rôle proposé, rien d'autre. Un jeton inconnu rend « inconnue »
-- sans dire s'il a existé.
create or replace function public.lire_invitation(p_jeton uuid)
returns table (etat text, club_nom text, role text, perimetre text, equipe_nom text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation public.invitations;
  v_club_nom   text;
  v_equipe_nom text;
  v_etat       text;
begin
  select * into v_invitation from public.invitations i where i.jeton = p_jeton;

  if not found then
    return query select 'inconnue'::text, null::text, null::text, null::text, null::text;
    return;
  end if;

  if v_invitation.revoquee_le is not null then
    v_etat := 'revoquee';
  elsif v_invitation.utilisee_le is not null then
    v_etat := 'utilisee';
  elsif v_invitation.expire_le <= now() then
    v_etat := 'perimee';
  else
    v_etat := 'valide';
  end if;

  select c.nom into v_club_nom from public.clubs c where c.id = v_invitation.club_id;
  if v_invitation.equipe_id is not null then
    select e.nom into v_equipe_nom from public.equipes e where e.id = v_invitation.equipe_id;
  end if;

  return query
    select v_etat, v_club_nom, v_invitation.role, v_invitation.perimetre, v_equipe_nom;
end;
$$;

-- Rejoindre un club avec un lien. Idempotent : deux clics ne créent pas deux
-- adhésions. La fonction ne rend jamais d'erreur technique : elle rend un état
-- que l'écran traduit en français.
create or replace function public.rejoindre_club(p_jeton uuid)
returns table (etat text, club_id uuid, club_nom text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user       uuid := (select auth.uid());
  v_invitation public.invitations;
  v_club_nom   text;
  v_deja       boolean;
begin
  if v_user is null then
    raise exception 'CONNEXION_REQUISE' using errcode = '42501';
  end if;

  -- Verrou : deux clics simultanés ne consomment pas deux fois l'invitation.
  select * into v_invitation
    from public.invitations i
   where i.jeton = p_jeton
     for update;

  if not found then
    return query select 'inconnue'::text, null::uuid, null::text;
    return;
  end if;

  select c.nom into v_club_nom from public.clubs c where c.id = v_invitation.club_id;

  if v_invitation.revoquee_le is not null then
    return query select 'revoquee'::text, null::uuid, v_club_nom;
    return;
  end if;
  if v_invitation.expire_le <= now() then
    return query select 'perimee'::text, null::uuid, v_club_nom;
    return;
  end if;

  -- Lien déjà consommé : refusé, et ce test vient AVANT celui du doublon de
  -- rôle. Dans l'autre ordre, un membre qui ouvre par erreur le lien destiné à
  -- quelqu'un d'autre le brûlerait, et l'écran afficherait « déjà membre » là
  -- où le lien était en réalité épuisé.
  if v_invitation.utilisee_le is not null then
    return query select 'utilisee'::text, null::uuid, v_club_nom;
    return;
  end if;

  select exists (
    select 1
    from public.adhesions a
    where a.club_id = v_invitation.club_id
      and a.user_id = v_user
      and a.role = v_invitation.role
      and coalesce(a.equipe_id, '00000000-0000-0000-0000-000000000000'::uuid)
        = coalesce(v_invitation.equipe_id, '00000000-0000-0000-0000-000000000000'::uuid)
      and a.fin is null
  ) into v_deja;

  -- Déjà membre avec exactement ce rôle : rien à créer. On ne consomme pas le
  -- lien non plus, il reste valable pour la personne à qui il était destiné.
  if v_deja then
    return query select 'deja_membre'::text, v_invitation.club_id, v_club_nom;
    return;
  end if;

  insert into public.adhesions (club_id, user_id, role, perimetre, equipe_id)
  values (
    v_invitation.club_id, v_user, v_invitation.role,
    v_invitation.perimetre, v_invitation.equipe_id
  );

  update public.invitations
     set utilisee_le = now(), utilisee_par = v_user
   where id = v_invitation.id;

  return query select 'rejoint'::text, v_invitation.club_id, v_club_nom;
end;
$$;

revoke all on function public.creer_club(text, text, text, boolean, text, date, date, text, text)
  from public, anon;
revoke all on function public.lire_invitation(uuid) from public;
revoke all on function public.rejoindre_club(uuid) from public, anon;

grant execute on function public.creer_club(text, text, text, boolean, text, date, date, text, text)
  to authenticated;
-- `lire_invitation` est ouverte aux visiteurs : il faut pouvoir lire « vous êtes
-- invité au club X comme entraîneur » AVANT de créer son compte. Elle ne rend
-- que le nom du club et le rôle, et seulement à qui détient déjà le jeton.
grant execute on function public.lire_invitation(uuid) to anon, authenticated;
grant execute on function public.rejoindre_club(uuid) to authenticated;
