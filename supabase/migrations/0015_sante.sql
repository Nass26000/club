-- =====================================================================
-- CLUB XI — 0015 · XI Quête, onglet Santé : repas, poids, pas (D83)
--
-- Demande de Nassim du 3 décembre 2026 : dans XI Quête, un onglet Santé avec
-- la nutrition (photo du repas, kcal, total du jour, historique), le poids
-- saisi à la main et sa courbe avec l'IMC, et le nombre de pas du jour.
--
-- Ce sont des DONNÉES DE SANTÉ (RGPD, art. 9). D'où :
--   · rien ne s'enregistre avant que le joueur ait ACTIVÉ son suivi
--     (`sante_profils`, daté : c'est son consentement explicite) ;
--   · tout est PRIVÉ AU JOUEUR : ni un coéquipier, ni l'entraîneur, ni le
--     responsable, ni un autre club n'en voient une ligne (consigne de Nassim :
--     « ne jamais exposer au staff les données privées de suivi calorique ») ;
--   · création et correction : la personne elle-même, tant qu'elle est JOUEUR
--     actif du club ;
--   · lecture et suppression : la personne elle-même, TOUJOURS, même après
--     avoir quitté le club (accès et effacement sur demande). Effacer le profil
--     efface tout le reste (clé étrangère en cascade) ;
--   · aucune photo n'est gardée : la base ne reçoit que le total de kcal et un
--     court libellé ;
--   · un repas s'inscrit hier ou aujourd'hui (jour de Paris), un poids sur les
--     30 derniers jours, des pas sur les 7 derniers jours ; rien dans le futur.
-- Les totaux du jour, la courbe et l'IMC se calculent à l'affichage : rien de
-- calculable n'est stocké.
--
-- Non destructive : quatre tables et leurs politiques. Retour en arrière :
--   drop table if exists public.sante_pas;
--   drop table if exists public.sante_poids;
--   drop table if exists public.sante_repas;
--   drop table if exists public.sante_profils;
-- (ce retour en arrière EFFACE ce que les joueurs ont déjà enregistré).
-- Suppose 0001, 0002 et 0013 jouées (elle emploie `public.jour_paris()`).
-- À NE PAS JOUER avant la réponse de Nassim à la question 27 (règle D70 :
-- durée de conservation, hébergement, accord des mineurs).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Le profil : l'activation du suivi (consentement daté) et la taille,
--    seule donnée nécessaire à l'IMC.
-- ---------------------------------------------------------------------
create table if not exists public.sante_profils (
  club_id      uuid not null references public.clubs (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  taille_cm    smallint check (taille_cm between 120 and 230),
  active_le    timestamptz not null default now(),
  primary key (club_id, user_id)
);

-- ---------------------------------------------------------------------
-- 2. Les repas : un total de kcal et un court libellé. Jamais la photo.
--    L'identifiant est créé par le serveur de l'application (TRD §5).
-- ---------------------------------------------------------------------
create table if not exists public.sante_repas (
  id           uuid primary key,
  club_id      uuid not null,
  user_id      uuid not null default auth.uid(),
  jour         date not null default public.jour_paris(),
  libelle      text not null default '' check (char_length(libelle) <= 120),
  kcal         smallint not null check (kcal between 0 and 5000),
  source       text not null check (source in ('photo', 'saisie')),
  cree_le      timestamptz not null default now(),
  foreign key (club_id, user_id) references public.sante_profils (club_id, user_id) on delete cascade
);

create index if not exists sante_repas_personne
  on public.sante_repas (user_id, club_id, jour desc);

-- ---------------------------------------------------------------------
-- 3. Le poids : un par jour, saisi à la main.
-- ---------------------------------------------------------------------
create table if not exists public.sante_poids (
  id           uuid primary key,
  club_id      uuid not null,
  user_id      uuid not null default auth.uid(),
  jour         date not null default public.jour_paris(),
  poids_kg     numeric(4, 1) not null check (poids_kg between 30 and 200),
  foreign key (club_id, user_id) references public.sante_profils (club_id, user_id) on delete cascade,
  constraint sante_poids_unique unique (club_id, user_id, jour)
);

-- ---------------------------------------------------------------------
-- 4. Les pas : un total par jour, déclaré par le joueur (une page web ne
--    peut pas lire le podomètre du téléphone).
-- ---------------------------------------------------------------------
create table if not exists public.sante_pas (
  id           uuid primary key,
  club_id      uuid not null,
  user_id      uuid not null default auth.uid(),
  jour         date not null default public.jour_paris(),
  pas          integer not null check (pas between 0 and 100000),
  foreign key (club_id, user_id) references public.sante_profils (club_id, user_id) on delete cascade,
  constraint sante_pas_unique unique (club_id, user_id, jour)
);

-- ---------------------------------------------------------------------
-- 5. Droits
-- ---------------------------------------------------------------------
alter table public.sante_profils enable row level security;
alter table public.sante_repas enable row level security;
alter table public.sante_poids enable row level security;
alter table public.sante_pas enable row level security;

revoke all on table public.sante_profils from public, anon, authenticated;
revoke all on table public.sante_repas from public, anon, authenticated;
revoke all on table public.sante_poids from public, anon, authenticated;
revoke all on table public.sante_pas from public, anon, authenticated;

-- `user_id`, `active_le` et `cree_le` ne se choisissent pas : la base les remplit.
grant select, delete on table public.sante_profils to authenticated;
grant insert (club_id, taille_cm) on table public.sante_profils to authenticated;
grant update (taille_cm) on table public.sante_profils to authenticated;

grant select, delete on table public.sante_repas to authenticated;
grant insert (id, club_id, jour, libelle, kcal, source) on table public.sante_repas to authenticated;

grant select, delete on table public.sante_poids to authenticated;
grant insert (id, club_id, jour, poids_kg) on table public.sante_poids to authenticated;
grant update (poids_kg) on table public.sante_poids to authenticated;

grant select, delete on table public.sante_pas to authenticated;
grant insert (id, club_id, jour, pas) on table public.sante_pas to authenticated;
grant update (pas) on table public.sante_pas to authenticated;

-- Profil
drop policy if exists "sante_profil_lecture" on public.sante_profils;
create policy "sante_profil_lecture"
  on public.sante_profils for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "sante_profil_creation" on public.sante_profils;
create policy "sante_profil_creation"
  on public.sante_profils for insert to authenticated
  with check (user_id = (select auth.uid()) and public.a_role(club_id, 'joueur'));

drop policy if exists "sante_profil_modification" on public.sante_profils;
create policy "sante_profil_modification"
  on public.sante_profils for update to authenticated
  using (user_id = (select auth.uid()) and public.a_role(club_id, 'joueur'))
  with check (user_id = (select auth.uid()) and public.a_role(club_id, 'joueur'));

drop policy if exists "sante_profil_suppression" on public.sante_profils;
create policy "sante_profil_suppression"
  on public.sante_profils for delete to authenticated
  using (user_id = (select auth.uid()));

-- Repas : hier ou aujourd'hui.
drop policy if exists "sante_repas_lecture" on public.sante_repas;
create policy "sante_repas_lecture"
  on public.sante_repas for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "sante_repas_creation" on public.sante_repas;
create policy "sante_repas_creation"
  on public.sante_repas for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.a_role(club_id, 'joueur')
    and jour between (select public.jour_paris()) - 1 and (select public.jour_paris())
  );

drop policy if exists "sante_repas_suppression" on public.sante_repas;
create policy "sante_repas_suppression"
  on public.sante_repas for delete to authenticated
  using (user_id = (select auth.uid()));

-- Poids : les 30 derniers jours, corrigeable dans la même fenêtre.
drop policy if exists "sante_poids_lecture" on public.sante_poids;
create policy "sante_poids_lecture"
  on public.sante_poids for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "sante_poids_creation" on public.sante_poids;
create policy "sante_poids_creation"
  on public.sante_poids for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.a_role(club_id, 'joueur')
    and jour between (select public.jour_paris()) - 30 and (select public.jour_paris())
  );

drop policy if exists "sante_poids_modification" on public.sante_poids;
create policy "sante_poids_modification"
  on public.sante_poids for update to authenticated
  using (
    user_id = (select auth.uid())
    and public.a_role(club_id, 'joueur')
    and jour >= (select public.jour_paris()) - 30
  )
  with check (user_id = (select auth.uid()) and public.a_role(club_id, 'joueur'));

drop policy if exists "sante_poids_suppression" on public.sante_poids;
create policy "sante_poids_suppression"
  on public.sante_poids for delete to authenticated
  using (user_id = (select auth.uid()));

-- Pas : les 7 derniers jours, corrigeables dans la même fenêtre.
drop policy if exists "sante_pas_lecture" on public.sante_pas;
create policy "sante_pas_lecture"
  on public.sante_pas for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "sante_pas_creation" on public.sante_pas;
create policy "sante_pas_creation"
  on public.sante_pas for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.a_role(club_id, 'joueur')
    and jour between (select public.jour_paris()) - 7 and (select public.jour_paris())
  );

drop policy if exists "sante_pas_modification" on public.sante_pas;
create policy "sante_pas_modification"
  on public.sante_pas for update to authenticated
  using (
    user_id = (select auth.uid())
    and public.a_role(club_id, 'joueur')
    and jour >= (select public.jour_paris()) - 7
  )
  with check (user_id = (select auth.uid()) and public.a_role(club_id, 'joueur'));

drop policy if exists "sante_pas_suppression" on public.sante_pas;
create policy "sante_pas_suppression"
  on public.sante_pas for delete to authenticated
  using (user_id = (select auth.uid()));
