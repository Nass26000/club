-- =====================================================================
-- CLUB XI — 0025 · les Autorisations : le responsable ferme un module (D104)
--
-- Nassim (10 décembre 2026) : un écran « Autorisations » (onglet de Réglages)
-- où le responsable coche, pour chaque module, les espaces qui le voient :
-- Staff (les entraîneurs), Joueur, Supporter. Le responsable (l'Admin) voit
-- toujours tous les modules. La grille ne peut que FERMER, sous le plafond
-- que les règles permettent (`src/lib/modules/registre.ts`).
--
-- Ce que fait cette migration :
--   1. la table `modules_fermes` : une ligne = une case décochée (club,
--      module, colonne). Lue, ajoutée et effacée par le RESPONSABLE du club
--      seul ; jamais modifiée ; rien pour `anon`. Journalisée (`journaliser`) ;
--   2. les questions : `module_ferme(p_club, p_module, p_colonne)` (la case de
--      CETTE colonne est-elle fermée ? c'est elle que lisent les règles) ;
--      `module_ouvert(p_club, p_module)` (vue d'ensemble : un de mes rôles
--      voit-il le module ?) ; `mes_modules_fermes(p_club)` (les cases fermées
--      qui me concernent ; pour un supporter : celles de sa colonne, dans le
--      club publié qu'il suit, seulement) ;
--   3. les lectures `supporter_*` (dernières versions : 0018, rouvertes par
--      la 0022 pour les actus) refont leur corps à l'identique, plus le
--      contrôle de l'onglet : Matchs fermé → aucun match ; Classement →
--      aucune ligne ; Actus → aucune actu ; Le club → ni joueurs ni buteurs,
--      et la fiche (`supporter_club`) ne garde que le nom et la ville ;
--   4. des règles RESTRICTIVES sur les tables propres à un seul module :
--      `quete_profils`, `quete_tests`, `quete_journees` (XI Quête),
--      `exercices` (Entraînement), `actualites` (Actus), `tactiques`
--      (Effectif). Une règle restrictive s'ajoute aux règles existantes
--      (« et »), elle ne peut que retirer. Chaque règle lit la colonne qui
--      DONNE le droit (la Quête : Joueur ; exercices, tactiques, écriture des
--      actus : Staff) : un entraîneur qui est aussi joueur ne contourne pas
--      une fermeture par son autre rôle. Aucune règle propre à l'effacement.
--      Les tables de la Quête sont les données PERSONNELLES du joueur (il est
--      seul à les lire) : module fermé, il ne peut plus y écrire, mais il
--      garde l'accès à ses lignes, le droit de les effacer et celui de se
--      retirer du classement (RGPD, D84). Une règle de lecture l'en
--      empêcherait : PostgreSQL applique les règles de lecture à un
--      `delete … where`. Les autres tables (exercices, actus, tactiques :
--      écrites par le staff) sont fermées aussi en lecture ;
--   5. les fonctions `security definer`, que la RLS ne voit pas, refont leur
--      corps à l'identique plus le contrôle : `enregistrer_tactique` et
--      `supprimer_tactique` (0011 : MODULE_FERME si l'Effectif est fermé au
--      Staff, sauf pour le responsable), `classement_quete` (0014 : rien pour
--      qui n'est pas responsable quand la Quête est fermée aux joueurs, ou
--      à l'entraîneur quand elle l'est au Staff).
--
-- Ne dépend pas de la 0015 (Santé) : l'onglet Santé reste gardé par
-- l'application et par ses propres règles (D83, D84).
--
-- Non destructive : une table neuve, trois fonctions neuves, des fonctions
-- recréées à l'identique plus un contrôle, des règles qui s'ajoutent.
-- Retour en arrière (rouvre tout ; les cases fermées sont effacées) : le
-- fichier `supabase/retours/0025_autorisations_modules.sql`, SQL exact, à
-- jouer d'un bloc. Il rejoue D'ABORD les fonctions d'avant (les cinq
-- `supporter_*` et `supporter_club` de la 0018 avec les droits de la 0022,
-- `enregistrer_tactique` et `supprimer_tactique` de la 0011,
-- `classement_quete` de la 0014) et retire les règles, PUIS seulement efface
-- les fonctions et la table `modules_fermes` : les fonctions d'aujourd'hui la
-- lisent, la table ne doit pas partir avant elles.
-- Suppose 0001 à 0024 jouées (0015 non nécessaire).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Les cases fermées
-- ---------------------------------------------------------------------
create table if not exists public.modules_fermes (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  -- L'identifiant stable du module (`IDS_MODULES` du registre).
  module     text not null check (module ~ '^[a-z][a-z0-9-]{1,39}$'),
  -- La colonne de la grille ; le responsable n'en a pas (il voit tout).
  role       text not null check (role in ('entraineur', 'joueur', 'supporter')),
  ferme_par  uuid references public.profiles (id) on delete set null default auth.uid(),
  ferme_le   timestamptz not null default now(),
  constraint modules_fermes_une_case unique (club_id, module, role)
);

comment on table public.modules_fermes is
  'D104 : une ligne = une case décochée de la grille Autorisations (module fermé à une colonne). Responsable seul (lecture, ajout, effacement), jamais modifiée, journalisée.';

alter table public.modules_fermes enable row level security;

revoke all on table public.modules_fermes from public, anon, authenticated;
grant select, delete on table public.modules_fermes to authenticated;
-- `id`, `ferme_par` et `ferme_le` ne se choisissent pas : la base les remplit.
grant insert (club_id, module, role) on table public.modules_fermes to authenticated;

drop policy if exists "modules_fermes : lecture du responsable" on public.modules_fermes;
create policy "modules_fermes : lecture du responsable" on public.modules_fermes
  for select to authenticated
  using (public.a_role(club_id, 'responsable'));

drop policy if exists "modules_fermes : fermeture par le responsable" on public.modules_fermes;
create policy "modules_fermes : fermeture par le responsable" on public.modules_fermes
  for insert to authenticated
  with check (public.a_role(club_id, 'responsable') and ferme_par = (select auth.uid()));

drop policy if exists "modules_fermes : réouverture par le responsable" on public.modules_fermes;
create policy "modules_fermes : réouverture par le responsable" on public.modules_fermes
  for delete to authenticated
  using (public.a_role(club_id, 'responsable'));

drop trigger if exists journaliser on public.modules_fermes;
create trigger journaliser after insert or delete on public.modules_fermes
  for each row execute function public.journaliser();

-- ---------------------------------------------------------------------
-- 2. Les questions
-- ---------------------------------------------------------------------

-- La case (club, module, colonne) est-elle fermée ? C'est la question des
-- règles de la section 4 et des fonctions de la section 5 : chacune nomme la
-- colonne qui donne le droit qu'elle protège.
-- Ne répond qu'à un membre actif du club (sinon : faux) : les cases fermées
-- d'un club ne se lisent pas de l'extérieur. Faux pour un non-membre ne
-- rouvre rien : les règles ordinaires de chaque table l'excluent déjà.
create or replace function public.module_ferme(p_club uuid, p_module text, p_colonne text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
     and public.est_membre(p_club)
     and exists (
           select 1 from public.modules_fermes f
            where f.club_id = p_club and f.module = p_module and f.role = p_colonne);
$$;

-- Le module est-il ouvert à la personne connectée dans ce club ? (vue
-- d'ensemble, pour l'écran ; les règles lisent `module_ferme`)
--   · le responsable : toujours ;
--   · un membre (entraîneur, joueur) : s'il tient un rôle dont la case est
--     ouverte ;
--   · un supporter du club (publié, qu'il suit) : si la case Supporter est ouverte ;
--   · personne d'autre.
-- Ne dit rien du plafond du registre : les règles de chaque table le tiennent déjà.
create or replace function public.module_ouvert(p_club uuid, p_module text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then false
    when public.a_role(p_club, 'responsable') then true
    else exists (
           select 1
             from public.adhesions a
            where a.club_id = p_club
              and a.user_id = (select auth.uid())
              and a.role in ('entraineur', 'joueur')
              and a.debut <= current_date
              and (a.fin is null or a.fin >= current_date)
              and not exists (
                    select 1 from public.modules_fermes f
                     where f.club_id = p_club and f.module = p_module and f.role = a.role))
      or (exists (
            select 1
              from public.supporters s
              join public.clubs c on c.id = s.club_id
             where s.user_id = (select auth.uid())
               and s.club_id = p_club
               and c.supporter_publie_le is not null)
          and not exists (
            select 1 from public.modules_fermes f
             where f.club_id = p_club and f.module = p_module and f.role = 'supporter'))
  end;
$$;

-- Les cases fermées qui concernent la personne connectée : celles de ses rôles
-- dans le club ; pour un supporter, celles de la colonne Supporter du club
-- publié qu'il suit. Le responsable lit la table elle-même (il voit tout).
create or replace function public.mes_modules_fermes(p_club uuid)
returns table (module text, role text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.module, f.role
    from public.modules_fermes f
   where f.club_id = p_club
     and (select auth.uid()) is not null
     and (
       f.role in (
         select a.role
           from public.adhesions a
          where a.club_id = p_club
            and a.user_id = (select auth.uid())
            and a.debut <= current_date
            and (a.fin is null or a.fin >= current_date))
       or (f.role = 'supporter' and exists (
             select 1
               from public.supporters s
               join public.clubs c on c.id = s.club_id
              where s.user_id = (select auth.uid())
                and s.club_id = p_club
                and c.supporter_publie_le is not null))
     )
   order by f.module, f.role;
$$;

revoke all on function public.module_ferme(uuid, text, text) from public, anon;
revoke all on function public.module_ouvert(uuid, text) from public, anon;
revoke all on function public.mes_modules_fermes(uuid) from public, anon;
grant execute on function public.module_ferme(uuid, text, text) to authenticated;
grant execute on function public.module_ouvert(uuid, text) to authenticated;
grant execute on function public.mes_modules_fermes(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Les lectures du supporter : le même corps, plus le contrôle de l'onglet
-- ---------------------------------------------------------------------

-- La fiche du club : le nom et la ville restent (l'en-tête de l'espace) ;
-- ligue, district, couleurs et stades sont l'onglet « Le club » : vides
-- quand il est fermé.
create or replace function public.supporter_club(p_club uuid)
returns table (
  id uuid, nom text, ville text, ligue text, district text, couleurs text,
  nombre_equipes integer, stades jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  with fermee as (
    select exists (select 1 from public.modules_fermes f
                    where f.club_id = p_club and f.module = 'fiche-club' and f.role = 'supporter') as oui
  )
  select c.id, c.nom, c.ville,
         case when fermee.oui then null else c.ligue end,
         case when fermee.oui then null else c.district end,
         case when fermee.oui then null else c.couleurs end,
         c.nombre_equipes,
         case when fermee.oui then '[]'::jsonb else
         coalesce((select jsonb_agg(jsonb_build_object('nom', s.nom, 'adresse', s.adresse)
                                    order by s.ordre, s.nom)
                     from public.club_stades s where s.club_id = c.id), '[]'::jsonb) end
    from public.clubs c
    cross join fermee
   where c.id = p_club and c.supporter_publie_le is not null
     and (select public.est_supporter());
$$;

-- Onglet « Matchs » (anciens Résultats et Calendrier).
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
     and not exists (select 1 from public.modules_fermes f
                      where f.club_id = p_club and f.module = 'matchs' and f.role = 'supporter')
   order by e.date, e.heure nulls last;
$$;

-- Onglet « Classement ».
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
     and not exists (select 1 from public.modules_fermes f
                      where f.club_id = p_club and f.module = 'classement' and f.role = 'supporter')
   order by q.categorie, l.ordre;
$$;

-- Onglet « Le club » : les joueurs qui ont accepté que leur nom paraisse.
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
     and not exists (select 1 from public.modules_fermes f
                      where f.club_id = p_club and f.module = 'fiche-club' and f.role = 'supporter')
     and r.depuis <= (now() at time zone 'Europe/Paris')::date
     and (r.jusqu is null or r.jusqu >= (now() at time zone 'Europe/Paris')::date)
     and public.supporter_nom_visible(j.club_id, j.user_id, j.date_naissance, j.nom_public_le,
                                      j.archive_le, (now() at time zone 'Europe/Paris')::date)
   order by r.equipe_id, j.numero nulls last, j.nom, j.prenom;
$$;

-- Les buteurs : des noms de joueurs (onglet « Le club ») sous des matchs
-- (onglet « Matchs ») : il faut les deux ouverts.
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
       and not exists (select 1 from public.modules_fermes m
                        where m.club_id = p_club and m.module in ('fiche-club', 'matchs')
                          and m.role = 'supporter')
       and e.type = 'match' and f.buts > 0
  )
  select evenement_id, prenom, nom, buts from b where visible
  union all
  select evenement_id, null, null, sum(buts)::integer from b where not visible
   group by evenement_id
  order by 1, 4 desc, 3 nulls last;
$$;

-- Onglet « Actus » : les actus publiées et non archivées, les 50 plus récentes.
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
     and not exists (select 1 from public.modules_fermes f
                      where f.club_id = p_club and f.module = 'actus' and f.role = 'supporter')
     and a.publie_le is not null and a.publie_le <= now()
     and a.archive_le is null
   order by a.publie_le desc
   limit 50;
$$;

-- Les droits ne changent pas (`create or replace` les garde) : on les redit.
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
-- 4. Les tables propres à un seul module : une règle restrictive
--    Chacune lit la case de la colonne qui donne le droit (`module_ferme`).
-- ---------------------------------------------------------------------

-- XI Quête (D79, D80) : écrite par le JOUEUR (règles 0013 : `a_role joueur`),
-- donc la colonne Joueur. Écriture seulement (voir l'en-tête : RGPD).
-- Ne reste pas d'une version précédente de cette migration :
drop policy if exists "module : quete ouverte (lecture)" on public.quete_profils;
drop policy if exists "module : quete ouverte (ajout)" on public.quete_profils;
create policy "module : quete ouverte (ajout)" on public.quete_profils
  as restrictive for insert to authenticated
  with check (not public.module_ferme(club_id, 'quete', 'joueur'));
-- Module fermé, le joueur peut encore SE RETIRER du classement (RGPD, D84),
-- jamais y entrer.
drop policy if exists "module : quete ouverte (modification)" on public.quete_profils;
create policy "module : quete ouverte (modification)" on public.quete_profils
  as restrictive for update to authenticated
  using (true)
  with check (not visible_classement or not public.module_ferme(club_id, 'quete', 'joueur'));

-- Ne reste pas d'une version précédente de cette migration :
drop policy if exists "module : quete ouverte (lecture)" on public.quete_tests;
drop policy if exists "module : quete ouverte (ajout)" on public.quete_tests;
create policy "module : quete ouverte (ajout)" on public.quete_tests
  as restrictive for insert to authenticated
  with check (not public.module_ferme(club_id, 'quete', 'joueur'));

-- Ne reste pas d'une version précédente de cette migration :
drop policy if exists "module : quete ouverte (lecture)" on public.quete_journees;
drop policy if exists "module : quete ouverte (ajout)" on public.quete_journees;
create policy "module : quete ouverte (ajout)" on public.quete_journees
  as restrictive for insert to authenticated
  with check (not public.module_ferme(club_id, 'quete', 'joueur'));
drop policy if exists "module : quete ouverte (modification)" on public.quete_journees;
create policy "module : quete ouverte (modification)" on public.quete_journees
  as restrictive for update to authenticated
  using (not public.module_ferme(club_id, 'quete', 'joueur'))
  with check (not public.module_ferme(club_id, 'quete', 'joueur'));

-- Les exercices du coach : module Entraînement (`/entrainement/exercices`),
-- colonne Staff ; le responsable n'est jamais fermé.
drop policy if exists "module : entrainement ouvert (lecture)" on public.exercices;
create policy "module : entrainement ouvert (lecture)" on public.exercices
  as restrictive for select to authenticated
  using (public.a_role(club_id, 'responsable')
         or not public.module_ferme(club_id, 'entrainement', 'entraineur'));
drop policy if exists "module : entrainement ouvert (ajout)" on public.exercices;
create policy "module : entrainement ouvert (ajout)" on public.exercices
  as restrictive for insert to authenticated
  with check (public.a_role(club_id, 'responsable')
              or not public.module_ferme(club_id, 'entrainement', 'entraineur'));

-- Les actus écrites par le staff (D96). Écriture : colonne Staff. Lecture
-- (0018 : le staff lit tout, un membre lit les actus publiées) : un
-- entraîneur suit la colonne Staff ; un membre qui n'est QUE joueur garde sa
-- lecture d'aujourd'hui (la grille n'a pas de case Joueur pour les Actus :
-- leur plafond est Staff et Supporter).
drop policy if exists "module : actus ouvertes (lecture)" on public.actualites;
create policy "module : actus ouvertes (lecture)" on public.actualites
  as restrictive for select to authenticated
  using (public.a_role(club_id, 'responsable')
         or (public.a_role(club_id, 'entraineur')
             and not public.module_ferme(club_id, 'actus', 'entraineur'))
         or not public.a_role(club_id, 'entraineur'));
drop policy if exists "module : actus ouvertes (ajout)" on public.actualites;
create policy "module : actus ouvertes (ajout)" on public.actualites
  as restrictive for insert to authenticated
  with check (public.a_role(club_id, 'responsable')
              or not public.module_ferme(club_id, 'actus', 'entraineur'));
drop policy if exists "module : actus ouvertes (modification)" on public.actualites;
create policy "module : actus ouvertes (modification)" on public.actualites
  as restrictive for update to authenticated
  using (public.a_role(club_id, 'responsable')
         or not public.module_ferme(club_id, 'actus', 'entraineur'))
  with check (public.a_role(club_id, 'responsable')
              or not public.module_ferme(club_id, 'actus', 'entraineur'));

-- Les tactiques : module Effectif, colonne Staff. Écrites par des fonctions
-- `security definer` (section 5, qui ont leur propre contrôle) : la règle
-- ne couvre que la lecture.
drop policy if exists "module : effectif ouvert (lecture)" on public.tactiques;
create policy "module : effectif ouvert (lecture)" on public.tactiques
  as restrictive for select to authenticated
  using (public.a_role(club_id, 'responsable')
         or not public.module_ferme(club_id, 'effectif', 'entraineur'));

-- ---------------------------------------------------------------------
-- 5. Les fonctions `security definer` : le même corps, plus le contrôle
-- ---------------------------------------------------------------------

-- 0011, à l'identique, plus : Effectif fermé au Staff → MODULE_FERME (sauf
-- pour le responsable), juste après le contrôle de l'équipe encadrée.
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
  if not public.a_role(v_club, 'responsable')
     and public.module_ferme(v_club, 'effectif', 'entraineur') then
    raise exception 'MODULE_FERME' using errcode = '42501';
  end if;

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
  v_club   uuid;
begin
  select equipe_id, club_id into v_equipe, v_club from public.tactiques where id = p_id;
  if v_equipe is null or not public.encadre_l_equipe(v_equipe) then
    raise exception 'ACCES_REFUSE';
  end if;
  if not public.a_role(v_club, 'responsable')
     and public.module_ferme(v_club, 'effectif', 'entraineur') then
    raise exception 'MODULE_FERME' using errcode = '42501';
  end if;
  delete from public.tactiques where id = p_id;
end;
$$;

revoke all on function public.enregistrer_tactique(uuid, uuid, text, text, text, text, text, text[], jsonb, boolean) from public, anon;
grant execute on function public.enregistrer_tactique(uuid, uuid, text, text, text, text, text, text[], jsonb, boolean) to authenticated;
revoke all on function public.supprimer_tactique(uuid) from public, anon;
grant execute on function public.supprimer_tactique(uuid) to authenticated;

-- 0014, à l'identique, plus : rien pour qui n'est pas responsable quand la
-- Quête est fermée aux joueurs (le classement est fait de LEURS journées), ni
-- pour un entraîneur quand elle est fermée au Staff.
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

  if not public.a_role(p_club, 'responsable')
     and (public.module_ferme(p_club, 'quete', 'joueur')
          or (public.a_role(p_club, 'entraineur')
              and public.module_ferme(p_club, 'quete', 'entraineur'))) then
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
