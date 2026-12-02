-- =====================================================================
-- CLUB XI — 0013 · XI Quête : le protocole de montée en niveau (D79)
--
-- Le joueur fait chez lui, sans matériel, la quête du jour (protocole remis
-- par Nassim le 2 décembre 2026). Le catalogue des 100 exercices et toutes les
-- règles vivent dans le code (src/textes/quete-exercices.ts, src/lib/quete/).
-- La base ne garde que les FAITS : le palier de départ, les tests d'entrée
-- déclarés, et chaque journée (quête validée ou repos déclaré). Palier, rang,
-- série, XP et titres se recalculent à chaque affichage : rien n'est stocké.
--
-- Droits (RLS) — les trois tables sont PRIVÉES AU JOUEUR (réponse de Nassim,
-- 2 décembre 2026 : « le joueur seul ») :
--   · création (et modification d'une journée) : la personne elle-même, et
--     seulement tant qu'elle est JOUEUR actif du club ;
--   · lecture et suppression : la personne elle-même, toujours, même après
--     avoir quitté le club (RGPD, TRD §9 : accès et suppression sur demande).
--     Une suppression ne touche que les lignes que l'on peut LIRE : c'est
--     pourquoi la lecture ne dépend pas non plus du rôle. On ne lit et on
--     n'efface que ce qui est à soi ;
--   · AUCUN accès pour le staff (ni entraîneur, ni responsable), ni pour anon ;
--   · aucune donnée ne passe d'un club à l'autre ;
--   · une quête validée ne s'inscrit qu'hier ou aujourd'hui (jour de Paris),
--     un repos d'hier jusqu'à 7 jours à l'avance ; le passé plus ancien ne se
--     MODIFIE plus (il s'efface toujours, voir plus haut).
-- Pas de donnée de santé : ni douleur, ni écart droite/gauche (question 24).
-- Pas de journal d'audit : ni fiche, ni vidéo, ni modification sensible.
--
-- Non destructive : trois tables, deux fonctions, leurs politiques. Retour en arrière :
--   drop table if exists public.quete_journees;
--   drop table if exists public.quete_tests;
--   drop table if exists public.quete_profils;
--   drop function if exists public.jour_paris();
--   drop function if exists public.quete_sans_doublon(anyarray);
-- (ce retour en arrière EFFACE ce que les joueurs ont déjà enregistré).
-- Suppose 0001 et 0002 jouées (elle ne dépend pas de 0003 à 0012).
-- =====================================================================

-- Le jour du calendrier À PARIS : entre minuit et 1 h (2 h l'été), la date
-- de Londres serait encore celle de la veille.
create or replace function public.jour_paris()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Paris')::date;
$$;

revoke all on function public.jour_paris() from public, anon;
grant execute on function public.jour_paris() to authenticated;

-- Un tableau sans doublon (exercices faits, défis relevés). Immuable : une
-- contrainte ne peut pas contenir de sous-requête, mais elle peut appeler ceci.
create or replace function public.quete_sans_doublon(p_valeurs anyarray)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select cardinality(p_valeurs) = (select count(distinct v) from unnest(p_valeurs) as v);
$$;

revoke all on function public.quete_sans_doublon(anyarray) from public, anon;
grant execute on function public.quete_sans_doublon(anyarray) to authenticated;

-- ---------------------------------------------------------------------
-- 1. Le profil : le palier de départ (choisi par le test d'entrée, ou 1).
-- ---------------------------------------------------------------------
create table if not exists public.quete_profils (
  club_id        uuid not null references public.clubs (id) on delete cascade,
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  palier_depart  smallint not null check (palier_depart between 1 and 10),
  commence_le    date not null default public.jour_paris(),
  primary key (club_id, user_id)
);

-- ---------------------------------------------------------------------
-- 2. Les tests d'entrée (§08), déclarés par le joueur, à refaire tous les deux mois.
-- ---------------------------------------------------------------------
create table if not exists public.quete_tests (
  id        uuid primary key,
  club_id   uuid not null references public.clubs (id) on delete cascade,
  user_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  fait_le   date not null default public.jour_paris(),
  pompes    smallint not null check (pompes between 0 and 200),
  squats    smallint not null check (squats between 0 and 500),
  gainage   smallint not null check (gainage between 0 and 900),   -- secondes
  saut      smallint not null check (saut between 0 and 400),      -- centimètres
  navette   smallint not null check (navette between 0 and 60),    -- allers-retours en 30 s
  course    smallint not null check (course between 0 and 6000)    -- mètres en 12 minutes
);

create index if not exists quete_tests_personne
  on public.quete_tests (user_id, club_id, fait_le desc);
create index if not exists quete_tests_club
  on public.quete_tests (club_id);

-- ---------------------------------------------------------------------
-- 3. Les journées : une par personne, par club et par jour.
--    L'identifiant est créé par le téléphone (TRD §5) ; la clé unique rend
--    une deuxième validation du même jour inoffensive.
-- ---------------------------------------------------------------------
create table if not exists public.quete_journees (
  id         uuid primary key,
  club_id    uuid not null references public.clubs (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  jour       date not null,
  statut     text not null check (statut in ('validee', 'repos')),
  exercices  smallint[] not null default '{}'
               check (cardinality(exercices) <= 20
                      and array_position(exercices, null) is null
                      and 1 <= all (exercices) and 100 >= all (exercices)
                      and public.quete_sans_doublon(exercices)),
  defis      text[] not null default '{}'
               check (cardinality(defis) <= 4
                      and array_position(defis, null) is null
                      and defis <@ array['centurion', 'mur', 'pied_faible', 'sans_faille']::text[]
                      and public.quete_sans_doublon(defis)),
  cree_le    timestamptz not null default now(),

  constraint quete_journee_unique unique (club_id, user_id, jour),
  -- Un repos ne porte ni exercice ni défi.
  constraint quete_repos_vide check (
    statut = 'validee' or (cardinality(exercices) = 0 and cardinality(defis) = 0))
);

create index if not exists quete_journees_club
  on public.quete_journees (club_id);

-- ---------------------------------------------------------------------
-- 4. Droits
-- ---------------------------------------------------------------------
alter table public.quete_profils enable row level security;
alter table public.quete_tests enable row level security;
alter table public.quete_journees enable row level security;

revoke all on table public.quete_profils from public, anon, authenticated;
revoke all on table public.quete_tests from public, anon, authenticated;
revoke all on table public.quete_journees from public, anon, authenticated;

-- `user_id`, `commence_le`, `fait_le` et `cree_le` ne se choisissent pas : la base les remplit.
grant select, delete on table public.quete_profils to authenticated;
grant insert (club_id, palier_depart) on table public.quete_profils to authenticated;

grant select, delete on table public.quete_tests to authenticated;
grant insert (id, club_id, pompes, squats, gainage, saut, navette, course)
  on table public.quete_tests to authenticated;

grant select, delete on table public.quete_journees to authenticated;
grant insert (id, club_id, jour, statut, exercices, defis)
  on table public.quete_journees to authenticated;
-- Une journée se corrige (statut, exercices, défis), jamais de jour ni de club.
grant update (statut, exercices, defis) on table public.quete_journees to authenticated;

-- Profil
drop policy if exists "quete_profil_lecture" on public.quete_profils;
create policy "quete_profil_lecture"
  on public.quete_profils for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "quete_profil_creation" on public.quete_profils;
create policy "quete_profil_creation"
  on public.quete_profils for insert to authenticated
  with check (user_id = (select auth.uid()) and public.a_role(club_id, 'joueur'));

drop policy if exists "quete_profil_suppression" on public.quete_profils;
create policy "quete_profil_suppression"
  on public.quete_profils for delete to authenticated
  using (user_id = (select auth.uid()));

-- Tests d'entrée
drop policy if exists "quete_test_lecture" on public.quete_tests;
create policy "quete_test_lecture"
  on public.quete_tests for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "quete_test_creation" on public.quete_tests;
create policy "quete_test_creation"
  on public.quete_tests for insert to authenticated
  with check (user_id = (select auth.uid()) and public.a_role(club_id, 'joueur'));

drop policy if exists "quete_test_suppression" on public.quete_tests;
create policy "quete_test_suppression"
  on public.quete_tests for delete to authenticated
  using (user_id = (select auth.uid()));

-- Journées
drop policy if exists "quete_journee_lecture" on public.quete_journees;
create policy "quete_journee_lecture"
  on public.quete_journees for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "quete_journee_creation" on public.quete_journees;
create policy "quete_journee_creation"
  on public.quete_journees for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.a_role(club_id, 'joueur')
    and (
      (statut = 'validee' and jour between (select public.jour_paris()) - 1 and (select public.jour_paris()))
      or (statut = 'repos' and jour between (select public.jour_paris()) - 1 and (select public.jour_paris()) + 7)
    )
  );

-- On ne corrige que les journées encore ouvertes (hier, aujourd'hui, les repos à venir),
-- et la correction doit rester dans la même fenêtre.
drop policy if exists "quete_journee_modification" on public.quete_journees;
create policy "quete_journee_modification"
  on public.quete_journees for update to authenticated
  using (
    user_id = (select auth.uid())
    and public.a_role(club_id, 'joueur')
    and jour >= (select public.jour_paris()) - 1
  )
  with check (
    user_id = (select auth.uid())
    and public.a_role(club_id, 'joueur')
    and (
      (statut = 'validee' and jour between (select public.jour_paris()) - 1 and (select public.jour_paris()))
      or (statut = 'repos' and jour between (select public.jour_paris()) - 1 and (select public.jour_paris()) + 7)
    )
  );

drop policy if exists "quete_journee_suppression" on public.quete_journees;
create policy "quete_journee_suppression"
  on public.quete_journees for delete to authenticated
  using (user_id = (select auth.uid()));
