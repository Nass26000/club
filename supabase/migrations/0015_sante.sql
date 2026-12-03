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
--   · lecture et suppression : la personne elle-même (accès et effacement sur
--     demande). Effacer le profil efface tout le reste (clé étrangère en
--     cascade). Au départ du club, tout est effacé d'office (D84, ci-dessous) ;
--   · aucune photo n'est gardée : la base ne reçoit que le total de kcal et un
--     court libellé ;
--   · un repas s'inscrit hier ou aujourd'hui (jour de Paris), un poids sur les
--     30 derniers jours, des pas sur les 7 derniers jours ; rien dans le futur.
-- Les totaux du jour, la courbe et l'IMC se calculent à l'affichage : rien de
-- calculable n'est stocké.
--
-- Réponses de Nassim à la question 27 (D84) :
--   · CONSERVATION : 12 mois. Ce qui a plus de 12 mois est effacé chaque nuit
--     (`sante_menage`, planifiée par pg_cron), et TOUT le suivi d'un joueur est
--     effacé dès qu'il n'est plus joueur du club (déclencheur sur `adhesions`,
--     et le ménage de la nuit pour un départ daté à l'avance) ;
--   · MINEURS : l'onglet est FERMÉ aux moins de 15 ans. L'âge se lit sur la
--     fiche joueur reliée au compte (date de naissance, saisie par le club) ;
--     sans fiche reliée, l'onglet reste fermé (`sante_age_autorise`) ;
--   · PHOTO : les kcal peuvent être estimées par une IA (Anthropic, hors UE).
--     Il faut un second accord, daté (`photo_ia_le`), et le nombre d'estimations
--     est plafonné à 8 par jour et par personne, 400 pour toute la base
--     (`sante_reserver_estimation`). La photo, elle, ne passe jamais par la base ;
--   · HÉBERGEMENT : Nassim demande d'abord l'avis de quelqu'un de compétent
--     (ligue, juriste, CNIL) sur l'hébergement certifié santé (HDS).
--
-- Non destructive : cinq tables, leurs politiques, cinq fonctions, deux
-- déclencheurs et une tâche de nuit. Retour en arrière :
--   select cron.unschedule('sante-menage');  -- si pg_cron est installé
--   drop trigger if exists sante_effacer_au_depart on public.adhesions;
--   drop function if exists public.sante_effacer_au_depart();
--   drop function if exists public.sante_menage();
--   drop function if exists public.sante_reserver_estimation(uuid);
--   drop table if exists public.sante_estimations;
--   drop table if exists public.sante_pas;
--   drop table if exists public.sante_poids;
--   drop table if exists public.sante_repas;
--   drop table if exists public.sante_profils;
--   drop function if exists public.sante_dater_accord_photo();
--   drop function if exists public.sante_age_autorise(uuid);
-- (ce retour en arrière EFFACE ce que les joueurs ont déjà enregistré).
-- Suppose 0001, 0002, 0003, 0010 et 0013 jouées (`jour_paris()`, `joueurs`).
-- À NE PAS JOUER avant l'avis demandé par Nassim sur l'hébergement (HDS,
-- question 27, règle D70).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. L'âge : l'onglet est fermé aux moins de 15 ans (D84). La date de
--    naissance est celle de MA fiche joueur, reliée à mon compte et non
--    archivée. Sans fiche reliée : fermé.
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- 1. Le profil : l'activation du suivi (consentement daté), la taille,
--    seule donnée nécessaire à l'IMC, et l'accord pour l'estimation des kcal
--    par photo (daté, retirable : `null` = pas d'accord).
-- ---------------------------------------------------------------------
create table if not exists public.sante_profils (
  club_id      uuid not null references public.clubs (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  taille_cm    smallint check (taille_cm between 120 and 230),
  active_le    timestamptz not null default now(),
  photo_ia_le  timestamptz,
  primary key (club_id, user_id)
);

-- La date de l'accord photo est celle de la base, jamais celle du téléphone.
create or replace function public.sante_dater_accord_photo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.photo_ia_le is not null
     and (tg_op = 'INSERT' or new.photo_ia_le is distinct from old.photo_ia_le) then
    new.photo_ia_le := now();
  end if;
  return new;
end;
$$;

drop trigger if exists sante_dater_accord_photo on public.sante_profils;
create trigger sante_dater_accord_photo
  before insert or update on public.sante_profils
  for each row execute function public.sante_dater_accord_photo();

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
-- 5. Le compteur d'estimations par photo : 8 par jour et par PERSONNE au plus
--    (coût et abus), tous clubs confondus, et 400 par jour pour toute la base
--    (coupe-circuit de coût). Personne ne le lit ni ne l'écrit directement :
--    seule la fonction `sante_reserver_estimation` y touche. Il n'est PAS lié
--    au profil : effacer puis réactiver son suivi ne remet pas le compteur à
--    zéro. Le ménage de la nuit l'efface au bout de 2 jours. Il ne contient
--    qu'un nombre, aucune donnée de santé.
-- ---------------------------------------------------------------------
create table if not exists public.sante_estimations (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  jour         date not null,
  nombre       smallint not null check (nombre between 1 and 8),
  primary key (user_id, jour)
);

create index if not exists sante_estimations_jour on public.sante_estimations (jour);

-- ---------------------------------------------------------------------
-- 6. Droits
-- ---------------------------------------------------------------------
alter table public.sante_profils enable row level security;
alter table public.sante_repas enable row level security;
alter table public.sante_poids enable row level security;
alter table public.sante_pas enable row level security;
alter table public.sante_estimations enable row level security;

revoke all on table public.sante_estimations from public, anon, authenticated;
revoke all on table public.sante_profils from public, anon, authenticated;
revoke all on table public.sante_repas from public, anon, authenticated;
revoke all on table public.sante_poids from public, anon, authenticated;
revoke all on table public.sante_pas from public, anon, authenticated;

-- `user_id`, `active_le` et `cree_le` ne se choisissent pas : la base les remplit.
grant select, delete on table public.sante_profils to authenticated;
grant insert (club_id, taille_cm) on table public.sante_profils to authenticated;
grant update (taille_cm, photo_ia_le) on table public.sante_profils to authenticated;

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
  with check (
    user_id = (select auth.uid())
    and public.a_role(club_id, 'joueur')
    and public.sante_age_autorise(club_id)
  );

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
    and public.sante_age_autorise(club_id)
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
    and public.sante_age_autorise(club_id)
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
    and public.sante_age_autorise(club_id)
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

-- ---------------------------------------------------------------------
-- 7. Estimation des kcal par photo : réserver une estimation (D84).
--    Vrai seulement pour un joueur actif du club, de 15 ans ou plus, dont le
--    suivi est activé AVEC l'accord photo, sous son plafond du jour (8) et
--    sous le coupe-circuit de toute la base (400). Le
--    serveur de l'application n'appelle l'IA qu'après une réponse vraie.
-- ---------------------------------------------------------------------
create or replace function public.sante_reserver_estimation(p_club uuid)
returns boolean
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
     or not exists (
       select 1 from public.sante_profils p
       where p.club_id = p_club and p.user_id = v_moi and p.photo_ia_le is not null
     ) then
    return false;
  end if;
  -- Coupe-circuit : 400 estimations par jour pour toute la base.
  if (select coalesce(sum(e.nombre), 0) from public.sante_estimations e
      where e.jour = public.jour_paris()) >= 400 then
    return false;
  end if;
  insert into public.sante_estimations as e (user_id, jour, nombre)
  values (v_moi, public.jour_paris(), 1)
  on conflict (user_id, jour)
    do update set nombre = e.nombre + 1 where e.nombre < 8
  returning e.nombre into v_nombre;
  return v_nombre is not null;
end;
$$;

revoke all on function public.sante_reserver_estimation(uuid) from public, anon;
grant execute on function public.sante_reserver_estimation(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 8. Conservation (D84) : TOUT effacer au départ du club.
--    Quand une adhésion est supprimée ou modifiée, si la personne n'est plus
--    joueur actif de ce club, son profil santé est effacé (et, en cascade,
--    repas, pesées, pas). Un départ daté à l'avance (`fin` future)
--    est rattrapé par le ménage de la nuit, ci-dessous.
-- ---------------------------------------------------------------------
create or replace function public.sante_effacer_au_depart()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.adhesions a
    where a.club_id = old.club_id
      and a.user_id = old.user_id
      and a.role = 'joueur'
      and a.debut <= current_date
      and (a.fin is null or a.fin >= current_date)
  ) then
    delete from public.sante_profils s
    where s.club_id = old.club_id and s.user_id = old.user_id;
  end if;
  return null;
end;
$$;

revoke all on function public.sante_effacer_au_depart() from public, anon, authenticated;

drop trigger if exists sante_effacer_au_depart on public.adhesions;
create trigger sante_effacer_au_depart
  after delete or update on public.adhesions
  for each row execute function public.sante_effacer_au_depart();

-- ---------------------------------------------------------------------
-- 9. Conservation (D84) : le ménage de la nuit.
--    · repas, pesées et pas de plus de 12 mois : effacés ;
--    · compteurs d'estimations de plus de 2 jours : effacés ;
--    · profils de ceux qui ne sont plus joueurs actifs du club : effacés,
--      avec tout leur suivi (départ daté à l'avance, rôle changé).
--    Personne ne l'appelle depuis l'application : seule la tâche de nuit.
-- ---------------------------------------------------------------------
create or replace function public.sante_menage()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limite date := (public.jour_paris() - interval '12 months')::date;
begin
  delete from public.sante_repas where jour < v_limite;
  delete from public.sante_poids where jour < v_limite;
  delete from public.sante_pas where jour < v_limite;
  delete from public.sante_estimations where jour < public.jour_paris() - 2;
  delete from public.sante_profils s
  where not exists (
    select 1
    from public.adhesions a
    where a.club_id = s.club_id
      and a.user_id = s.user_id
      and a.role = 'joueur'
      and a.debut <= current_date
      and (a.fin is null or a.fin >= current_date)
  );
end;
$$;

revoke all on function public.sante_menage() from public, anon, authenticated;

-- La tâche de nuit (3 h 17, heure du serveur). pg_cron est proposé par
-- Supabase ; là où il manque (base locale), on le dit au lieu d'échouer, et
-- docs/APPLIQUER-UNE-MIGRATION.md demande de vérifier que la tâche existe.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('sante-menage', '17 3 * * *', 'select public.sante_menage()');
  else
    raise warning 'pg_cron absent : le ménage de nuit de la santé (sante_menage) n''est PAS planifié.';
  end if;
exception when others then
  -- Ne pas annuler toute la migration pour la tâche de nuit : on le signale,
  -- et la vérification d'après-migration le rattrape.
  raise warning 'Tâche de nuit sante-menage NON planifiée : %', sqlerrm;
end;
$$;
