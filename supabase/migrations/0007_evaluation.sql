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
  remplace_par  uuid,

  /*
   * Le test de référence dont ce protocole est la déclinaison du club.
   * Nullable : un club garde le droit d'inventer son test. C'est le seul axe
   * de comparaison solide entre deux clubs — un nom saisi à la main n'en est
   * pas un, « Sprint 30 m » et « sprint 30m » ne se rapprochent de rien.
   * La table de catalogue viendra ; la colonne s'ajoute MAINTENANT, pendant que
   * la base est vide : la remplir à rebours sur des protocoles verrouillés,
   * après la semaine 0, serait un chantier.
   */
  catalogue_code text check (catalogue_code is null
                   or char_length(btrim(catalogue_code)) between 1 and 60),

  cree_le       timestamptz not null default now(),
  modifie_le    timestamptz not null default now(),

  constraint protocole_unique_dans_son_club unique (club_id, id),
  constraint protocole_version_unique unique (club_id, nom, version),
  -- Une version remplaçante vient du MÊME club, et jamais de soi-même.
  constraint protocole_remplacant_du_meme_club
    foreign key (club_id, remplace_par) references public.protocoles (club_id, id)
    on delete set null,
  constraint protocole_pas_son_propre_remplacant check (remplace_par is distinct from id)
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

  -- `restrict` et non `cascade` : supprimer un atelier effaçait ses mesures
  -- en silence, y compris publiées, et déverrouillait son protocole au passage.
  constraint tentative_atelier_du_meme_club
    foreign key (club_id, atelier_id) references public.ateliers (club_id, id)
    on delete restrict,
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
create index if not exists tentative_par_club on public.tentatives (club_id);
-- `on delete set null` sans index = parcours complet à chaque joueur supprimé.
create index if not exists tentative_par_adversaire on public.tentatives (adversaire_id);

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
  -- Le chemin désigne un objet dans le dossier du club (TRD §4). Le
  -- téléversement vient plus tard, mais la ligne qui le désigne s'écrit
  -- maintenant : une politique Storage aura besoin d'un chemin fiable.
  constraint video_chemin_du_club check (
    chemin_fichier like 'club/' || club_id::text || '/%'
  ),

  /*
   * `restrict`, pas `cascade` : la même discipline que les tentatives avec leur
   * atelier, et pour la même raison. En cascade, supprimer une mesure emportait
   * sa vidéo, le déclencheur de gel cherchait la journée via une tentative déjà
   * partie, trouvait NULL, et refusait — même sur une journée en BROUILLON. Le
   * bouton « Retirer » ne pouvait donc jamais retirer une mesure vidéo, c'est-à-
   * dire exactement les tests sprint et détente de XI-03, et le message affiché
   * était faux par-dessus le marché. Le dépôt retire la vidéo d'abord.
   */
  constraint video_tentative_du_meme_club
    foreign key (club_id, tentative_id) references public.tentatives (club_id, id)
    on delete restrict,
  constraint video_une_par_tentative unique (tentative_id),

  /*
   * Un fichier, une mesure. Aujourd'hui sans effet — rien ne monte encore vers
   * le stockage — mais le chemin est un champ texte du formulaire : deux
   * mesures pouvaient désigner le même fichier. Le jour où les URL signées
   * arrivent, le joueur B obtiendrait une URL légitime sur la vidéo du joueur A.
   * Une ligne maintenant, contre une migration de rattrapage plus tard.
   */
  constraint video_un_fichier_par_mesure unique (club_id, chemin_fichier)
);

create index if not exists video_par_club on public.videos_mesure (club_id);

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
 * L'évaluateur d'un atelier est un ENTRAÎNEUR du club.
 *
 * Sans ce contrôle, le responsable nommait n'importe quel membre — y compris
 * un joueur, ou lui-même — et cette personne saisissait puis LISAIT les
 * résultats de tout l'atelier. La matrice dit « Saisir résultats : Responsable
 * = Non, Joueur = Non ». Le cumul de rôles reste permis (PRD §2) : il faut
 * simplement être entraîneur de ce club.
 */
create or replace function public.verifier_evaluateur()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.evaluateur_id is null then
    return new;
  end if;
  if not exists (
    select 1
    from public.adhesions a
    where a.club_id = new.club_id
      and a.user_id = new.evaluateur_id
      and a.role = 'entraineur'
      and a.debut <= current_date
      and (a.fin is null or a.fin >= current_date)
  ) then
    raise exception 'EVALUATEUR_PAS_ENTRAINEUR'
      using hint = 'Seul un entraîneur du club peut tenir un atelier.';
  end if;
  return new;
end;
$$;

revoke all on function public.verifier_evaluateur() from public, anon, authenticated;

/*
 * Deux ateliers qui se CHEVAUCHENT sur la même journée et le même protocole.
 *
 * La contrainte `atelier_unique` refuse déjà deux fois le même groupe. Mais un
 * atelier « tous » posé à côté d'un atelier « milieux » mesurerait les milieux
 * DEUX FOIS sur le même test, et leur rang ne voudrait plus rien dire : XI-01
 * classe « même journée, même protocole », il trouverait deux valeurs pour le
 * même joueur sans savoir laquelle compte.
 */
-- Quels postes un groupe couvre. La même table de correspondance que
-- `postesDuGroupe()` dans `src/lib/evaluation/types.ts` — si les deux
-- divergeaient, l'écran proposerait des joueurs que la base refuserait.
create or replace function public.postes_du_groupe(p_groupe text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_groupe
    when 'gardiens_defenseurs' then array['gardien', 'defenseur']
    when 'milieux'             then array['milieu']
    when 'attaquants'          then array['attaquant']
    else array['gardien', 'defenseur', 'milieu', 'attaquant']
  end;
$$;

create or replace function public.verifier_groupe_atelier()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_postes text[] := public.postes_du_groupe(new.groupe);
begin
  /*
   * On compare les POSTES COUVERTS, pas les étiquettes.
   *
   * Comparer « tous » à « milieux » fermait la moitié du trou seulement : un
   * joueur peut porter plusieurs postes (`joueurs.postes` est un tableau), donc
   * un défenseur-milieu entrait à la fois dans l'atelier « gardiens et
   * défenseurs » et dans l'atelier « milieux ». Il était mesuré deux fois sur
   * le même test et la même journée, et XI-01 trouvait deux valeurs pour lui
   * sans savoir laquelle compte — exactement ce que ce déclencheur existe pour
   * empêcher.
   */
  if exists (
    select 1
    from public.ateliers a
    where a.journee_id = new.journee_id
      and a.protocole_id = new.protocole_id
      and a.id <> new.id
      and public.postes_du_groupe(a.groupe) && v_postes
  ) then
    raise exception 'ATELIERS_QUI_SE_CHEVAUCHENT'
      using hint = 'Deux ateliers du même test couvriraient le même poste : un joueur y serait mesuré deux fois.';
  end if;

  return new;
end;
$$;

revoke all on function public.verifier_groupe_atelier() from public, anon, authenticated;

drop trigger if exists verifier_groupe_atelier on public.ateliers;
create trigger verifier_groupe_atelier
  before insert or update of groupe on public.ateliers
  for each row execute function public.verifier_groupe_atelier();

drop trigger if exists verifier_evaluateur on public.ateliers;
create trigger verifier_evaluateur
  before insert or update of evaluateur_id on public.ateliers
  for each row execute function public.verifier_evaluateur();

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

  -- Un protocole verrouillé à la main est figé lui aussi : un éducateur qui
  -- coche « verrouillé » avant la journée croit l'avoir figé. Il doit l'avoir
  -- vraiment fait.
  /*
   * Un protocole qui n'a JAMAIS mesuré et qui n'est pas verrouillé se modifie
   * librement : c'est un brouillon, et c'est très bien.
   *
   * On peut donc déverrouiller à la main un protocole jamais utilisé, puis le
   * modifier. Ce n'est pas un trou : EVAL-F02 parle d'un protocole « qui a
   * servi », et celui-là n'a rien mesuré. Un protocole qui A mesuré reste figé
   * même après `verrouille = false`, parce que `v_utilise` suffit à le fermer.
   */
  if not v_utilise and not old.verrouille then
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
     or new.catalogue_code is distinct from old.catalogue_code
     /*
      * L'erreur type est la seule exception, et elle est étroite : elle SE
      * MESURE entre l'essai à blanc du 24 février et la semaine 0 du 3 mars —
      * donc forcément après que des tentatives existent. La figer totalement
      * rendait le protocole de preuve impossible : la seule issue aurait été
      * une version 2, et deux versions ne se comparent jamais.
      *
      * Une seule transition est permise : d'estimée à mesurée, et elle emporte
      * la nouvelle valeur. Dans tous les autres cas, c'est refusé — y compris
      * cocher « mesurée » sans changer la valeur, ce qui présenterait une
      * estimation comme un étalonnage (EVAL-F06).
      */
     or (
       (new.erreur_type is distinct from old.erreur_type
        or new.erreur_type_mesuree is distinct from old.erreur_type_mesuree)
       and not (
         old.erreur_type_mesuree is false
         and new.erreur_type_mesuree is true
         -- La valeur doit changer AVEC le drapeau : cocher « mesurée » sans
         -- rien mesurer présenterait l'estimation comme un étalonnage (EVAL-F06).
         and new.erreur_type is distinct from old.erreur_type
       )
     ) then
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
  elsif tg_table_name = 'videos_mesure' then
    select a.journee_id into v_journee
      from public.tentatives t
      join public.ateliers a on a.id = t.atelier_id
      where t.id = coalesce(new.tentative_id, old.tentative_id);
  else
    v_journee := coalesce(new.journee_id, old.journee_id);
  end if;

  select j.statut into v_statut from public.journees_eval j where j.id = v_journee;

  /*
   * `v_statut is null` compte comme un refus, et ce n'est pas de la prudence
   * décorative : quand une cascade supprime l'atelier ou la journée, le parent
   * est déjà parti quand le déclencheur cherche le statut. Il trouvait NULL,
   * le test échouait, et des résultats PUBLIÉS disparaissaient sans un mot.
   * Un garde-fou qui s'ouvre quand il ne sait pas ne garde rien.
   */
  if v_statut is null or v_statut = 'publiee' then
    raise exception 'JOURNEE_PUBLIEE'
      using hint = 'Cette journée est publiée. Dépubliez-la avant de corriger.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.proteger_journee_publiee() from public, anon, authenticated;

-- `publiee_le` est la trace de « à partir de quand les joueurs ont vu leurs
-- résultats ». Elle ne s'écrit pas à la main : elle suit le statut.
create or replace function public.dater_publication()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.publiee_le := case
    when new.statut = 'publiee' then coalesce(old.publiee_le, now())
    else null
  end;
  return new;
end;
$$;

revoke all on function public.dater_publication() from public, anon, authenticated;

drop trigger if exists dater_publication on public.journees_eval;
create trigger dater_publication
  before insert or update of statut on public.journees_eval
  for each row execute function public.dater_publication();

drop trigger if exists proteger_journee_publiee on public.tentatives;
create trigger proteger_journee_publiee
  before insert or update or delete on public.tentatives
  for each row execute function public.proteger_journee_publiee();

-- La vidéo est la PREUVE de la mesure : elle gèle avec elle. Sans ce
-- déclencheur, on pouvait déplacer les images de départ et d'arrivée d'une
-- mesure déjà publiée, et la mesure affichée ne correspondait plus à sa vidéo.
drop trigger if exists proteger_journee_publiee on public.videos_mesure;
create trigger proteger_journee_publiee
  before insert or update or delete on public.videos_mesure
  for each row execute function public.proteger_journee_publiee();

/*
 * XI-03 : « chronométrage à la main refusé » pour les tests mesurés en vidéo.
 * La base le refuse, pas seulement l'écran — c'est ce que promet le TRD §6.
 *
 * Déclencheur `constraint … deferrable` : la vidéo s'écrit juste après la
 * tentative, dans la même transaction, donc on vérifie à la fin.
 */
create or replace function public.verifier_methode_video()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_methode text;
begin
  if not new.valide then
    return new;
  end if;

  select p.methode into v_methode
    from public.ateliers a
    join public.protocoles p on p.id = a.protocole_id
   where a.id = new.atelier_id;

  if v_methode <> 'video' then
    return new;
  end if;

  if new.source <> 'video_telephone' then
    raise exception 'MESURE_VIDEO_OBLIGATOIRE'
      using hint = 'Ce test se mesure en vidéo : le chronométrage à la main est refusé.';
  end if;
  if not exists (select 1 from public.videos_mesure v where v.tentative_id = new.id) then
    raise exception 'VIDEO_MANQUANTE'
      using hint = 'Enregistrez la vidéo qui justifie cette mesure.';
  end if;

  return new;
end;
$$;

revoke all on function public.verifier_methode_video() from public, anon, authenticated;

/*
 * Ce que l'écran filtrait tout seul, et que la base doit tenir aussi.
 *
 * Aucun des deux points n'est une fuite ; les deux abîment les chiffres du
 * protocole de preuve du 3 mars, et c'est pire : une fuite se voit, un chiffre
 * faux se publie.
 *
 *  - le POSTE : l'évaluateur de l'atelier « attaquants » pouvait enregistrer
 *    une mesure pour un gardien de la réserve. EVAL-F01 découpe par poste ;
 *  - le NOMBRE DE TENTATIVES : sept mesures pour un protocole qui en annonce
 *    trois. Le protocole dit combien d'essais comptent, il faut le tenir.
 */
create or replace function public.verifier_tentative()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_groupe text;
  v_protocole uuid;
  v_max integer;
  v_postes text[];
  v_deja integer;
begin
  select a.groupe, a.protocole_id into v_groupe, v_protocole
    from public.ateliers a where a.id = new.atelier_id;
  if v_groupe is null then
    raise exception 'ATELIER_INCONNU' using errcode = '42501';
  end if;

  -- « Tout l'effectif » prend aussi les joueurs sans poste renseigné : on ne
  -- devine personne milieu parce qu'il n'a rien coché.
  if v_groupe <> 'tous' then
    select j.postes into v_postes from public.joueurs j where j.id = new.joueur_id;
    if not (coalesce(v_postes, array[]::text[]) && public.postes_du_groupe(v_groupe)) then
      raise exception 'JOUEUR_HORS_DU_GROUPE'
        using hint = 'Ce joueur ne tient pas un poste de cet atelier.';
    end if;
  end if;

  select p.nb_tentatives into v_max
    from public.protocoles p where p.id = v_protocole;

  select count(*) into v_deja
    from public.tentatives t
   where t.atelier_id = new.atelier_id
     and t.joueur_id = new.joueur_id
     and t.id <> new.id;

  if v_deja >= coalesce(v_max, 1) then
    raise exception 'TROP_DE_TENTATIVES'
      using hint = 'Ce protocole ne prévoit pas davantage d''essais pour ce joueur.';
  end if;

  return new;
end;
$$;

revoke all on function public.verifier_tentative() from public, anon, authenticated;

drop trigger if exists verifier_tentative on public.tentatives;
create trigger verifier_tentative
  before insert on public.tentatives
  for each row execute function public.verifier_tentative();

drop trigger if exists verifier_methode_video on public.tentatives;
create constraint trigger verifier_methode_video
  after insert or update on public.tentatives
  deferrable initially deferred
  for each row execute function public.verifier_methode_video();

-- L'atelier gèle AVEC sa journée : ajouter ou retirer un atelier sur une
-- journée publiée changerait le rapport que les joueurs ont déjà lu.
--
-- Comme pour les tentatives, NULL compte comme un refus. Conséquence assumée :
-- supprimer une journée ne peut pas emporter ses ateliers par cascade, puisque
-- le parent serait déjà parti quand le déclencheur cherche son statut. Le dépôt
-- supprime donc les ateliers D'ABORD, puis la journée (`supprimerJournee`).
drop trigger if exists proteger_journee_publiee on public.ateliers;
create trigger proteger_journee_publiee
  before insert or update or delete on public.ateliers
  for each row execute function public.proteger_journee_publiee();

/*
 * Journal des accès aux VIDÉOS (CLAUDE.md : « accès aux fiches, aux vidéos et
 * modifications sensibles : journalisés »).
 *
 * `journaliser_acces` ne connaissait que `joueurs` et refusait tout le reste —
 * son propre commentaire disait « les vidéos arrivent au palier 5 ». Nous y
 * sommes. Même discipline : on ne journalise que ce qu'on a le droit de voir,
 * jamais l'accès d'un joueur à sa propre mesure, et pas deux fois en dix
 * minutes (un écran qui se recharge n'est pas une consultation de plus).
 */
create or replace function public.journaliser_acces(p_table text, p_ligne uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_club uuid;
  v_titulaire uuid;
begin
  if v_user is null or p_ligne is null then
    return;
  end if;

  if p_table = 'joueurs' then
    if not public.voit_le_joueur(p_ligne) then
      return;
    end if;
    select j.club_id, j.user_id into v_club, v_titulaire
      from public.joueurs j where j.id = p_ligne;

  elsif p_table = 'videos_mesure' then
    select v.club_id, j.user_id into v_club, v_titulaire
      from public.videos_mesure v
      join public.tentatives t on t.id = v.tentative_id
      join public.joueurs j on j.id = t.joueur_id
     where v.id = p_ligne
       and public.voit_la_tentative(t.atelier_id, t.joueur_id);

  else
    -- On refuse une table inconnue au lieu de l'accepter en silence.
    return;
  end if;

  if v_club is null or v_titulaire = v_user then
    return;
  end if;

  if exists (
    select 1
    from public.audit_log a
    where a.action = 'acces'
      and a.table_cible = p_table
      and a.ligne_id = p_ligne
      and a.user_id = v_user
      and a.horodatage > now() - interval '10 minutes'
  ) then
    return;
  end if;

  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (v_club, v_user, 'acces', p_table, p_ligne, jsonb_build_object('consultation', true));
end;
$$;

revoke all on function public.journaliser_acces(text, uuid) from public, anon;
grant execute on function public.journaliser_acces(text, uuid) to authenticated;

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
      /*
       * `a_role(…, 'entraineur')` et NON `est_membre` : le rôle se revérifie à
       * CHAQUE lecture, pas seulement le jour où on a été nommé.
       *
       * Avec `est_membre`, un évaluateur dont l'adhésion d'entraîneur se
       * terminait — et qui restait membre comme joueur, ce que le PRD permet —
       * gardait le droit de lire ET d'écrire toutes les mesures de son atelier,
       * y compris celles d'équipes qu'il n'a jamais encadrées. Deux lignes de
       * la matrice tombaient d'un coup (« Saisir : Joueur = Non », « Voir :
       * Joueur = les siens »), et T03 avec elles.
       */
      and public.a_role(a.club_id, 'entraineur')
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

/*
 * Nommer l'évaluateur d'un atelier. Réservé au responsable, parce que ce lien
 * DONNE le droit de saisir et de lire les résultats de l'atelier — la même
 * logique que pour le rattachement d'un compte à une fiche joueur (D34).
 *
 * `p_evaluateur` à NULL retire l'évaluateur.
 */
create or replace function public.nommer_evaluateur(p_atelier uuid, p_evaluateur uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
begin
  select a.club_id into v_club from public.ateliers a where a.id = p_atelier;

  -- Même message dans les deux cas : on ne confirme pas qu'il existe.
  if v_club is null or not public.a_role(v_club, 'responsable') then
    raise exception 'ATELIER_INCONNU' using errcode = '42501';
  end if;

  -- Le déclencheur `verifier_evaluateur` refusera un non-entraîneur.
  update public.ateliers set evaluateur_id = p_evaluateur where id = p_atelier;
end;
$$;

/*
 * XI-01 vu du JOUEUR : son rang, l'effectif mesuré, et s'il est ex aequo —
 * sans jamais lui donner les mesures des autres (T03).
 *
 * Le rang suit la règle D22 : on n'est devancé que par ceux dont on est sûr
 * qu'ils font mieux, c'est-à-dire de plus d'une erreur type. Même journée,
 * même protocole, même équipe : on ne compare jamais deux versions ni deux
 * journées.
 */
create or replace function public.rang_du_joueur(p_atelier uuid, p_joueur uuid)
returns table (rang integer, effectif integer, ex_aequo boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sens text;
  v_erreur numeric;
  v_valeur numeric;
  v_equipe uuid;
begin
  if not public.voit_la_tentative(p_atelier, p_joueur) then
    return;
  end if;

  /*
   * Le rang est « dans SON ÉQUIPE » (PRD, XI-01 : « 3e sur 22 au sprint 30 m »).
   *
   * L'atelier, lui, traverse les équipes : EVAL-F01 le découpe par poste sur
   * tout le club, et D51 l'assume pour la MESURE. Rien n'autorisait à l'assumer
   * pour le RANG — un joueur de la réserve se retrouvait classé parmi les
   * seniors, et l'effectif annoncé mélangeait les deux équipes.
   *
   * Sans équipe active, pas de rang : on ne sait pas parmi qui le situer, et un
   * rang inventé serait pire que pas de rang.
   */
  select je.equipe_id into v_equipe
    from public.joueurs_equipes je
   where je.joueur_id = p_joueur
     and je.depuis <= current_date
     and (je.jusqu is null or je.jusqu >= current_date)
   order by je.depuis desc
   limit 1;

  if v_equipe is null then
    return;
  end if;

  select p.sens, p.erreur_type into v_sens, v_erreur
    from public.ateliers a
    join public.protocoles p on p.id = a.protocole_id
   where a.id = p_atelier;

  /*
   * La tentative qui compte, c'est la MEILLEURE des tentatives valides — pas la
   * dernière. Un protocole à trois essais se lit sur le meilleur : c'est l'usage
   * du terrain, et une erreur de frappe se corrige ou s'écarte, elle ne se
   * répare pas en ajoutant une quatrième mesure (D53).
   *
   * `src/lib/evaluation/rapport.ts` applique EXACTEMENT la même règle : si les
   * deux divergeaient, le joueur et son éducateur ne liraient pas le même rang.
   */
  select t.valeur_brute into v_valeur
    from public.tentatives t
   where t.atelier_id = p_atelier and t.joueur_id = p_joueur and t.valide
   order by case when v_sens = 'plus_haut' then -t.valeur_brute else t.valeur_brute end
   limit 1;

  if v_valeur is null then
    return;
  end if;

  return query
  with mesures as (
    select distinct on (t.joueur_id) t.joueur_id, t.valeur_brute
      from public.tentatives t
      join public.joueurs_equipes je
        on je.joueur_id = t.joueur_id
       and je.equipe_id = v_equipe
       and je.depuis <= current_date
       and (je.jusqu is null or je.jusqu >= current_date)
     where t.atelier_id = p_atelier and t.valide
     order by t.joueur_id,
              case when v_sens = 'plus_haut' then -t.valeur_brute else t.valeur_brute end
  ),
  ecarts as (
    select
      case when v_sens = 'plus_haut'
           then m.valeur_brute - v_valeur
           else v_valeur - m.valeur_brute end as avance,
      m.joueur_id
    from mesures m
  )
  -- Pas de rang en dessous de deux joueurs mesurés : « 1er sur 1 » n'est pas un
  -- classement, c'est une illusion de classement. `construireRapport()` applique
  -- la même règle ; sans ce `having`, la fiche du joueur affichait « Rang 1 sur
  -- 1 » là où le rapport de son éducateur disait « pas de rang ».
  select
    (1 + count(*) filter (where e.avance > v_erreur and e.joueur_id <> p_joueur))::integer,
    count(*)::integer,
    (count(*) filter (where abs(e.avance) <= v_erreur and e.joueur_id <> p_joueur) > 0)
  from ecarts e
  having count(*) >= 2;
end;
$$;

revoke all on function public.nommer_evaluateur(uuid, uuid) from public, anon;
revoke all on function public.rang_du_joueur(uuid, uuid) from public, anon;
grant execute on function public.nommer_evaluateur(uuid, uuid) to authenticated;
grant execute on function public.rang_du_joueur(uuid, uuid) to authenticated;

revoke all on function public.tient_l_atelier(uuid) from public, anon;
revoke all on function public.journee_publiee(uuid) from public, anon;
revoke all on function public.voit_la_tentative(uuid, uuid) from public, anon;
grant execute on function public.tient_l_atelier(uuid) to authenticated;
grant execute on function public.journee_publiee(uuid) to authenticated;
grant execute on function public.voit_la_tentative(uuid, uuid) to authenticated;

/*
 * Enregistrer une mesure, ET sa vidéo, dans la MÊME transaction.
 *
 * Deux raisons, et aucune n'est du confort :
 *
 * 1. XI-03 exige qu'un test mesuré en vidéo porte sa vidéo. Le déclencheur qui
 *    le vérifie est `deferrable initially deferred` : il regarde à la fin de la
 *    transaction. Or deux appels séparés depuis le téléphone, ce sont DEUX
 *    transactions — la première n'a pas encore sa vidéo et serait refusée. Sans
 *    cette fonction, aucun test vidéo ne pourrait être saisi.
 *
 * 2. Hors réseau (TRD §5), le téléphone génère l'identifiant et peut renvoyer
 *    la même mesure plusieurs fois. Un identifiant déjà écrit rend la main
 *    sans rien faire : c'est la même mesure, pas une seconde tentative. Et le
 *    renvoi tardif d'une mesure déjà enregistrée ne se heurte pas au gel de la
 *    journée, puisqu'on n'écrit rien.
 *
 * `security invoker` (le défaut, écrit ici pour qu'on ne s'y trompe pas) : les
 * politiques décident, comme pour une écriture ordinaire. Seul l'évaluateur de
 * l'atelier passe.
 */
create or replace function public.enregistrer_mesure(
  p_id            uuid,
  p_atelier       uuid,
  p_joueur        uuid,
  p_valeur        numeric,
  p_source        text    default 'saisie',
  p_adversaire    uuid    default null,
  p_valide        boolean default true,
  p_motif         text    default null,
  p_video_chemin  text    default null,
  p_fps           numeric default null,
  p_image_depart  integer default null,
  p_image_arrivee integer default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_club uuid;
begin
  select a.club_id into v_club from public.ateliers a where a.id = p_atelier;
  if v_club is null then
    raise exception 'ATELIER_INCONNU' using errcode = '42501';
  end if;

  /*
   * Déjà écrite ? C'est un renvoi, pas une seconde mesure.
   *
   * La question se pose APRÈS avoir résolu le club de l'atelier, et elle se
   * pose sur CE club. Posée avant, et en `security invoker`, elle était filtrée
   * par la RLS : un identifiant appartenant à un autre club répondait « non »,
   * l'insertion partait, et la clé primaire cassait — deux réponses distinctes,
   * donc un moyen de confirmer qu'un UUID est une mesure d'un autre club.
   *
   * Et on vérifie que la ligne trouvée est bien LA MÊME mesure : un identifiant
   * réutilisé par erreur par le téléphone ferait sinon disparaître une mesure
   * en silence, avec un « c'est enregistré » en retour.
   */
  if exists (
    select 1 from public.tentatives t
    where t.id = p_id and t.club_id = v_club
      and t.atelier_id = p_atelier and t.joueur_id = p_joueur
  ) then
    return p_id;
  end if;
  /*
   * Et si l'identifiant est pris AILLEURS — autre club, autre atelier — on ne
   * le dit pas. On attrape la violation de clé et on refuse avec le même
   * message que pour un atelier inconnu, pour qu'aucune réponse ne permette de
   * deviner ce qui existe chez les autres. (Une fonction d'appoint qui répond
   * « pris / pas pris » rendrait l'oracle à qui l'appellerait en direct : il
   * faut que le refus vienne d'ici.)
   */
  begin
    insert into public.tentatives
      (id, club_id, atelier_id, joueur_id, adversaire_id, valeur_brute, valide, motif_invalide, source)
    values
      (p_id, v_club, p_atelier, p_joueur, p_adversaire, p_valeur, p_valide, p_motif, p_source);
  exception when unique_violation then
    raise exception 'MESURE_INCONNUE' using errcode = '42501';
  end;

  if p_video_chemin is not null then
    insert into public.videos_mesure
      (club_id, tentative_id, chemin_fichier, fps_reel, image_depart, image_arrivee, marque_par)
    values
      (v_club, p_id, p_video_chemin, p_fps, p_image_depart, p_image_arrivee, (select auth.uid()));
  end if;

  return p_id;
end;
$$;

revoke all on function public.enregistrer_mesure(
  uuid, uuid, uuid, numeric, text, uuid, boolean, text, text, numeric, integer, integer
) from public, anon;
grant execute on function public.enregistrer_mesure(
  uuid, uuid, uuid, numeric, text, uuid, boolean, text, text, numeric, integer, integer
) to authenticated;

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
grant update (libelle, date, lieu, conditions, type, statut)
  on table public.journees_eval to authenticated;

grant select, delete on table public.ateliers to authenticated;
-- Pas `evaluateur_id`, pas plus à l'insertion qu'à la modification : un
-- entraîneur créait un atelier en s'y inscrivant évaluateur, et gagnait le
-- droit de mesurer tous les joueurs du club, hors de ses équipes. D51 n'est
-- tenable que parce que D48 ferme le robinet — il était ouvert d'un côté.
-- L'atelier naît sans évaluateur ; le responsable le nomme ensuite.
grant insert (id, club_id, journee_id, protocole_id, groupe)
  on table public.ateliers to authenticated;
-- Ni `evaluateur_id` ni `protocole_id` : le premier DONNE le droit de lire et
-- de saisir (un entraîneur s'y inscrivait pour lire les résultats d'équipes
-- qu'il n'encadre pas), le second changerait le sens de mesures déjà prises
-- sans toucher au protocole — EVAL-F02 contourné par la bande.
grant update (groupe) on table public.ateliers to authenticated;

grant select, delete on table public.tentatives to authenticated;
-- Pas `horodatage` : une mesure datée à la main du 1er janvier 2020 fausse
-- l'historique et le calcul des progrès. La base la date elle-même.
grant insert (id, club_id, atelier_id, joueur_id, adversaire_id, valeur_brute,
              valide, motif_invalide, source)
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
  using (public.a_role(club_id, 'responsable') and statut <> 'publiee');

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
