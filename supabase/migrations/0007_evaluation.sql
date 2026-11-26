-- CLUB XI — Centre d'évaluation (EVAL-F01 à F06, XI-01, XI-03)
--
-- Spécification : docs/specs/module-evaluation.md
-- Suppose les migrations 0001 à 0006 jouées.
--
-- C'est le cœur du produit : ce qui permettra de dire, le 3 mars, « voici ce
-- qu'on a mesuré, et voici ce qu'on ne sait pas ».
--
-- Trois règles non négociables de CLAUDE.md gouvernent ce fichier :
--   · aucune note globale, aucun score sur 100 : on stocke la MESURE BRUTE et
--     l'unité, rien d'autre. Aucune colonne « note » n'existe, exprès ;
--   · un protocole utilisé n'est plus modifiable : on en crée une version
--     (EVAL-F02), et deux versions ne se comparent jamais ;
--   · les résultats ne sont visibles du joueur qu'une fois la journée publiée.

-- ===========================================================================
-- 1. Protocoles
-- ===========================================================================

create table if not exists public.protocoles (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs (id) on delete cascade,

  nom           text not null check (char_length(btrim(nom)) between 1 and 80),
  version       integer not null default 1 check (version >= 1),
  dimension     text not null check (char_length(btrim(dimension)) between 1 and 60),

  materiel      text check (materiel is null or char_length(materiel) <= 500),
  consignes     text check (consignes is null or char_length(consignes) <= 2000),
  nb_tentatives integer not null default 1 check (nb_tentatives between 1 and 10),

  unite         text not null check (char_length(btrim(unite)) between 1 and 10),
  sens          text not null check (sens in ('plus_haut', 'plus_bas')),
  methode       text not null check (methode in ('video', 'saisie')),
  decimales     integer not null default 2 check (decimales between 0 and 3),

  /*
   * L'erreur type : l'écart qu'on ne sait pas distinguer du bruit. Elle décide
   * des ex aequo au classement et du seuil de « progrès » (écart > 2 × erreur
   * type). Elle se mesure entre l'essai à blanc et la semaine 0 : avant cela,
   * c'est une estimation, et `erreur_type_mesuree` dit laquelle des deux.
   */
  erreur_type         numeric(10, 4) not null check (erreur_type >= 0),
  erreur_type_mesuree boolean not null default false,

  -- Un protocole qui a servi ne bouge plus (EVAL-F02).
  verrouille    boolean not null default false,
  remplace_par  uuid references public.protocoles (id) on delete set null,

  cree_le       timestamptz not null default now(),
  modifie_le    timestamptz not null default now(),

  constraint protocole_unique_dans_son_club unique (club_id, id),
  constraint protocole_version_unique unique (club_id, nom, version)
);

create index if not exists protocole_par_club on public.protocoles (club_id);

comment on table public.protocoles is
  'Un test, dans une version donnée. Aucune note : seulement une unité, un sens, et l''erreur type qui dit ce qu''on ne sait pas distinguer du bruit.';

-- ===========================================================================
-- 2. Journées d'évaluation et ateliers
-- ===========================================================================

create table if not exists public.journees_eval (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,

  libelle    text not null check (char_length(btrim(libelle)) between 1 and 80),
  date       date not null,
  lieu       text check (lieu is null or char_length(lieu) <= 120),
  conditions text check (conditions is null or char_length(conditions) <= 500),

  type       text not null default 'retest'
               check (type in ('essai_blanc', 'reference', 'retest')),
  statut     text not null default 'brouillon'
               check (statut in ('brouillon', 'en_cours', 'publiee')),
  publiee_le timestamptz,

  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now(),

  constraint journee_publiee_datee check (
    (statut = 'publiee') = (publiee_le is not null)
  ),
  constraint journee_unique_dans_son_club unique (club_id, id)
);

create index if not exists journee_par_club on public.journees_eval (club_id, date desc);

-- Un atelier : un protocole, un évaluateur, un groupe de postes (EVAL-F01).
create table if not exists public.ateliers (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  journee_id   uuid not null,
  protocole_id uuid not null,
  -- L'éducateur qui tient l'atelier. Lui seul y saisit des résultats.
  evaluateur_id uuid references public.profiles (id) on delete set null,
  groupe       text not null
                 check (groupe in ('gardiens_defenseurs', 'milieux', 'attaquants', 'tous')),

  cree_le      timestamptz not null default now(),
  modifie_le   timestamptz not null default now(),

  constraint atelier_journee_du_meme_club
    foreign key (club_id, journee_id) references public.journees_eval (club_id, id)
    on delete cascade,
  constraint atelier_protocole_du_meme_club
    foreign key (club_id, protocole_id) references public.protocoles (club_id, id)
    on delete restrict,

  constraint atelier_unique unique (journee_id, protocole_id, groupe),
  constraint atelier_unique_dans_son_club unique (club_id, id)
);

create index if not exists atelier_par_journee on public.ateliers (journee_id);

-- ===========================================================================
-- 3. Tentatives et vidéos
-- ===========================================================================

create table if not exists public.tentatives (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs (id) on delete cascade,
  atelier_id    uuid not null,
  joueur_id     uuid not null,
  -- Dans un duel, chacun des deux reçoit SON résultat (EVAL-F04).
  adversaire_id uuid,

  -- La mesure brute, et rien d'autre. Pas de note, pas de score sur 100.
  valeur_brute  numeric(10, 4) not null,
  horodatage    timestamptz not null default now(),
  valide        boolean not null default true,
  -- Pourquoi on écarte une tentative : faux départ, chute, matériel.
  motif_invalide text check (motif_invalide is null or char_length(motif_invalide) <= 200),

  -- Point d'entrée prévu pour les capteurs (TRD §1), sans les coder.
  source        text not null default 'saisie'
                  check (source in ('video_telephone', 'saisie', 'capteur')),

  cree_le       timestamptz not null default now(),
  modifie_le    timestamptz not null default now(),

  constraint tentative_atelier_du_meme_club
    foreign key (club_id, atelier_id) references public.ateliers (club_id, id)
    on delete cascade,
  constraint tentative_joueur_du_meme_club
    foreign key (club_id, joueur_id) references public.joueurs (club_id, id)
    on delete cascade,
  constraint tentative_adversaire_du_meme_club
    foreign key (club_id, adversaire_id) references public.joueurs (club_id, id)
    on delete set null,
  constraint tentative_pas_contre_soi check (adversaire_id is distinct from joueur_id),
  -- Une tentative écartée dit pourquoi.
  constraint tentative_motif_si_invalide check (valide or motif_invalide is not null),

  constraint tentative_unique_dans_son_club unique (club_id, id)
);

create index if not exists tentative_par_atelier on public.tentatives (atelier_id);
create index if not exists tentative_par_joueur on public.tentatives (joueur_id);

-- --- vidéos de mesure (XI-03) ---------------------------------------------
create table if not exists public.videos_mesure (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs (id) on delete cascade,
  tentative_id  uuid not null,

  chemin_fichier text not null check (char_length(btrim(chemin_fichier)) between 1 and 400),
  -- La cadence LUE DANS LE FICHIER, jamais devinée (TRD §6).
  fps_reel      numeric(8, 3) not null check (fps_reel > 0),
  image_depart  integer not null check (image_depart >= 0),
  image_arrivee integer not null check (image_arrivee >= 0),
  marque_par    uuid references public.profiles (id) on delete set null,

  cree_le       timestamptz not null default now(),
  modifie_le    timestamptz not null default now(),

  constraint video_images_dans_l_ordre check (image_arrivee > image_depart),
  -- Sous 120 images/s, on ne mesure ni un sprint ni une détente (TRD §6).
  constraint video_cadence_suffisante check (fps_reel >= 120),

  constraint video_tentative_du_meme_club
    foreign key (club_id, tentative_id) references public.tentatives (club_id, id)
    on delete cascade,
  constraint video_une_par_tentative unique (tentative_id)
);

comment on table public.videos_mesure is
  'La vidéo qui justifie une mesure. La cadence vient du fichier : une vidéo sous 120 images/s est refusée par la base, pas seulement par l''écran.';

-- ===========================================================================
-- 4. Intendance
-- ===========================================================================

do $$
declare
  t text;
begin
  foreach t in array array['protocoles', 'journees_eval', 'ateliers', 'tentatives', 'videos_mesure']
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

/*
 * EVAL-F02 : un protocole qui a servi n'est plus modifiable.
 *
 * « A servi » veut dire : une tentative existe sur l'un de ses ateliers. À
 * partir de là, seuls `verrouille` et `remplace_par` peuvent encore bouger —
 * tout le reste changerait le sens des mesures déjà prises.
 */
create or replace function public.proteger_protocole_utilise()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_utilise boolean;
begin
  select exists (
    select 1
    from public.tentatives t
    join public.ateliers a on a.id = t.atelier_id
    where a.protocole_id = old.id
  ) into v_utilise;

  if not v_utilise then
    return new;
  end if;

  if new.nom is distinct from old.nom
     or new.version is distinct from old.version
     or new.dimension is distinct from old.dimension
     or new.materiel is distinct from old.materiel
     or new.consignes is distinct from old.consignes
     or new.nb_tentatives is distinct from old.nb_tentatives
     or new.unite is distinct from old.unite
     or new.sens is distinct from old.sens
     or new.methode is distinct from old.methode
     or new.decimales is distinct from old.decimales
     or new.erreur_type is distinct from old.erreur_type then
    raise exception 'PROTOCOLE_VERROUILLE'
      using hint = 'Ce protocole a servi à mesurer. Créez-en une nouvelle version.';
  end if;

  return new;
end;
$$;

revoke all on function public.proteger_protocole_utilise() from public, anon, authenticated;

drop trigger if exists proteger_protocole_utilise on public.protocoles;
create trigger proteger_protocole_utilise
  before update on public.protocoles
  for each row execute function public.proteger_protocole_utilise();

-- Une journée publiée se fige : on ne réécrit pas des résultats annoncés.
create or replace function public.proteger_journee_publiee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_statut text;
  v_journee uuid;
begin
  if tg_table_name = 'tentatives' then
    select a.journee_id into v_journee
      from public.ateliers a
      where a.id = coalesce(new.atelier_id, old.atelier_id);
  else
    v_journee := coalesce(new.journee_id, old.journee_id);
  end if;

  select j.statut into v_statut from public.journees_eval j where j.id = v_journee;

  if v_statut = 'publiee' then
    raise exception 'JOURNEE_PUBLIEE'
      using hint = 'Cette journée est publiée. Dépubliez-la avant de corriger.';
  end if;

  return coalesce(new, old);
end;
$$;

revoke all on function public.proteger_journee_publiee() from public, anon, authenticated;

drop trigger if exists proteger_journee_publiee on public.tentatives;
create trigger proteger_journee_publiee
  before insert or update or delete on public.tentatives
  for each row execute function public.proteger_journee_publiee();

-- ===========================================================================
-- 5. Qui voit quoi, qui saisit quoi
-- ===========================================================================

-- Tient-on cet atelier ? La matrice dit : « Saisir résultats et vidéos :
-- Responsable = Non · Entraîneur = Son atelier · Joueur = Non ».
-- Le responsable organise, il ne mesure pas : c'est l'évaluateur qui mesure.
create or replace function public.tient_l_atelier(p_atelier uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.ateliers a
    where a.id = p_atelier
      and a.evaluateur_id = (select auth.uid())
      and public.est_membre(a.club_id)
  );
$$;

-- Voir une journée : tout membre du club. Les RÉSULTATS, eux, sont filtrés
-- ligne par ligne par la politique des tentatives.
create or replace function public.journee_publiee(p_journee uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.journees_eval j
    where j.id = p_journee and j.statut = 'publiee'
  );
$$;

/*
 * Voir une tentative. Trois cas, et un seul compte vraiment :
 *   · le staff qui encadre le joueur la voit toujours ;
 *   · l'évaluateur de l'atelier la voit, c'est lui qui l'a prise ;
 *   · le joueur concerné la voit UNE FOIS LA JOURNÉE PUBLIÉE (PRD §2).
 *
 * Lit `ateliers`, `joueurs` et `journees_eval`, jamais `tentatives` : un
 * `insert … returning` ne se refuse donc pas lui-même (D41).
 */
create or replace function public.voit_la_tentative(p_atelier uuid, p_joueur uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select
    public.tient_l_atelier(p_atelier)
    or public.modifie_le_joueur(p_joueur)
    or (
      public.est_le_joueur(p_joueur)
      and exists (
        select 1 from public.ateliers a
        where a.id = p_atelier and public.journee_publiee(a.journee_id)
      )
    );
$$;

revoke all on function public.tient_l_atelier(uuid) from public, anon;
revoke all on function public.journee_publiee(uuid) from public, anon;
revoke all on function public.voit_la_tentative(uuid, uuid) from public, anon;
grant execute on function public.tient_l_atelier(uuid) to authenticated;
grant execute on function public.journee_publiee(uuid) to authenticated;
grant execute on function public.voit_la_tentative(uuid, uuid) to authenticated;

-- ===========================================================================
-- 6. Permissions
-- ===========================================================================

alter table public.protocoles    enable row level security;
alter table public.journees_eval enable row level security;
alter table public.ateliers      enable row level security;
alter table public.tentatives    enable row level security;
alter table public.videos_mesure enable row level security;

revoke all on table public.protocoles    from public, anon, authenticated;
revoke all on table public.journees_eval from public, anon, authenticated;
revoke all on table public.ateliers      from public, anon, authenticated;
revoke all on table public.tentatives    from public, anon, authenticated;
revoke all on table public.videos_mesure from public, anon, authenticated;

grant select, delete on table public.protocoles to authenticated;
grant insert (id, club_id, nom, version, dimension, materiel, consignes, nb_tentatives,
              unite, sens, methode, decimales, erreur_type, erreur_type_mesuree)
  on table public.protocoles to authenticated;
grant update (nom, version, dimension, materiel, consignes, nb_tentatives, unite, sens,
              methode, decimales, erreur_type, erreur_type_mesuree, verrouille, remplace_par)
  on table public.protocoles to authenticated;

grant select, delete on table public.journees_eval to authenticated;
grant insert (id, club_id, libelle, date, lieu, conditions, type)
  on table public.journees_eval to authenticated;
grant update (libelle, date, lieu, conditions, type, statut, publiee_le)
  on table public.journees_eval to authenticated;

grant select, delete on table public.ateliers to authenticated;
grant insert (id, club_id, journee_id, protocole_id, evaluateur_id, groupe)
  on table public.ateliers to authenticated;
grant update (protocole_id, evaluateur_id, groupe) on table public.ateliers to authenticated;

grant select, delete on table public.tentatives to authenticated;
grant insert (id, club_id, atelier_id, joueur_id, adversaire_id, valeur_brute,
              horodatage, valide, motif_invalide, source)
  on table public.tentatives to authenticated;
grant update (valeur_brute, valide, motif_invalide, source)
  on table public.tentatives to authenticated;

grant select, delete on table public.videos_mesure to authenticated;
grant insert (id, club_id, tentative_id, chemin_fichier, fps_reel, image_depart,
              image_arrivee, marque_par)
  on table public.videos_mesure to authenticated;
grant update (chemin_fichier, fps_reel, image_depart, image_arrivee)
  on table public.videos_mesure to authenticated;

-- --- protocoles : la bibliothèque du club --------------------------------
drop policy if exists "protocole_lecture" on public.protocoles;
create policy "protocole_lecture"
  on public.protocoles for select to authenticated
  using (public.est_membre(club_id));

drop policy if exists "protocole_ecriture_par_le_staff" on public.protocoles;
create policy "protocole_ecriture_par_le_staff"
  on public.protocoles for insert to authenticated
  with check (
    public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur')
  );

drop policy if exists "protocole_modification_par_le_staff" on public.protocoles;
create policy "protocole_modification_par_le_staff"
  on public.protocoles for update to authenticated
  using (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'))
  with check (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'));

drop policy if exists "protocole_suppression_par_le_responsable" on public.protocoles;
create policy "protocole_suppression_par_le_responsable"
  on public.protocoles for delete to authenticated
  using (public.a_role(club_id, 'responsable'));

-- --- journées : tout le club les voit, le staff les organise -------------
drop policy if exists "journee_lecture" on public.journees_eval;
create policy "journee_lecture"
  on public.journees_eval for select to authenticated
  using (public.est_membre(club_id));

drop policy if exists "journee_ecriture_par_le_staff" on public.journees_eval;
create policy "journee_ecriture_par_le_staff"
  on public.journees_eval for insert to authenticated
  with check (
    public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur')
  );

drop policy if exists "journee_modification_par_le_staff" on public.journees_eval;
create policy "journee_modification_par_le_staff"
  on public.journees_eval for update to authenticated
  using (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'))
  with check (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'));

drop policy if exists "journee_suppression_par_le_responsable" on public.journees_eval;
create policy "journee_suppression_par_le_responsable"
  on public.journees_eval for delete to authenticated
  using (public.a_role(club_id, 'responsable'));

-- --- ateliers -------------------------------------------------------------
drop policy if exists "atelier_lecture" on public.ateliers;
create policy "atelier_lecture"
  on public.ateliers for select to authenticated
  using (public.est_membre(club_id));

drop policy if exists "atelier_ecriture_par_le_staff" on public.ateliers;
create policy "atelier_ecriture_par_le_staff"
  on public.ateliers for insert to authenticated
  with check (
    public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur')
  );

drop policy if exists "atelier_modification_par_le_staff" on public.ateliers;
create policy "atelier_modification_par_le_staff"
  on public.ateliers for update to authenticated
  using (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'))
  with check (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'));

drop policy if exists "atelier_suppression_par_le_staff" on public.ateliers;
create policy "atelier_suppression_par_le_staff"
  on public.ateliers for delete to authenticated
  using (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'));

-- --- tentatives : le cœur de la confidentialité --------------------------
drop policy if exists "tentative_lecture" on public.tentatives;
create policy "tentative_lecture"
  on public.tentatives for select to authenticated
  using (public.voit_la_tentative(atelier_id, joueur_id));

-- Seul l'évaluateur de l'atelier mesure (PRD §2). Le responsable organise.
drop policy if exists "tentative_saisie_par_l_evaluateur" on public.tentatives;
create policy "tentative_saisie_par_l_evaluateur"
  on public.tentatives for insert to authenticated
  with check (public.tient_l_atelier(atelier_id));

drop policy if exists "tentative_correction_par_l_evaluateur" on public.tentatives;
create policy "tentative_correction_par_l_evaluateur"
  on public.tentatives for update to authenticated
  using (public.tient_l_atelier(atelier_id))
  with check (public.tient_l_atelier(atelier_id));

drop policy if exists "tentative_suppression_par_l_evaluateur" on public.tentatives;
create policy "tentative_suppression_par_l_evaluateur"
  on public.tentatives for delete to authenticated
  using (public.tient_l_atelier(atelier_id));

-- --- vidéos : elles suivent leur tentative -------------------------------
drop policy if exists "video_lecture" on public.videos_mesure;
create policy "video_lecture"
  on public.videos_mesure for select to authenticated
  using (
    exists (
      select 1 from public.tentatives t
      where t.id = tentative_id
        and public.voit_la_tentative(t.atelier_id, t.joueur_id)
    )
  );

drop policy if exists "video_ecriture_par_l_evaluateur" on public.videos_mesure;
create policy "video_ecriture_par_l_evaluateur"
  on public.videos_mesure for insert to authenticated
  with check (
    exists (
      select 1 from public.tentatives t
      where t.id = tentative_id and public.tient_l_atelier(t.atelier_id)
    )
  );

drop policy if exists "video_modification_par_l_evaluateur" on public.videos_mesure;
create policy "video_modification_par_l_evaluateur"
  on public.videos_mesure for update to authenticated
  using (
    exists (
      select 1 from public.tentatives t
      where t.id = tentative_id and public.tient_l_atelier(t.atelier_id)
    )
  )
  with check (
    exists (
      select 1 from public.tentatives t
      where t.id = tentative_id and public.tient_l_atelier(t.atelier_id)
    )
  );

drop policy if exists "video_suppression_par_l_evaluateur" on public.videos_mesure;
create policy "video_suppression_par_l_evaluateur"
  on public.videos_mesure for delete to authenticated
  using (
    exists (
      select 1 from public.tentatives t
      where t.id = tentative_id and public.tient_l_atelier(t.atelier_id)
    )
  );
