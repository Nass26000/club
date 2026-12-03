-- =====================================================================
-- CLUB XI — 0018 · l'espace supporter avec compte, et les actus du club (D87)
--
-- Demande de Nassim (3 décembre 2026) : « que le module supporter ait sa propre
-- interface comme pour les joueurs et le staff ; une connexion par mail et mot
-- de passe pour accéder à l'espace supporter ». Ses choix :
--   · compte OBLIGATOIRE : on ne lit plus rien sans compte (D86 disait l'inverse) ;
--   · le supporter choisit LIBREMENT son club parmi les clubs publiés ;
--   · compte à partir de 15 ans (case cochée, datée) ;
--   · des actualités écrites par le staff, lues par les supporters.
--
-- Principe : UN SUPPORTER N'EST PAS UN MEMBRE DU CLUB. Aucune adhésion : sinon
-- `est_membre_du_club` lui ouvrirait les fiches, les évaluations, etc. Il a sa
-- ligne dans `supporters` et lit SEULEMENT par les fonctions `supporter_*`.
--
-- Ce qui est ajouté :
--   1. `supporters` : sa ligne, lisible par lui seul, écrite SEULEMENT par
--      `devenir_supporter`, `suivre_club` et `supprimer_mon_compte_supporter`.
--   2. Les lectures `supporter_*` de la 0017 sont FERMÉES à `anon` et exigent un
--      compte SUPPORTER (sa ligne dans `supporters`, donc la case 15 ans) :
--      un compte quelconque ne suffit pas, un compte effacé non plus.
--   3. `actualites` : écrites par le responsable et les entraîneurs ; les
--      joueurs ne lisent que les actus publiées ; les supporters les lisent par
--      `supporter_actualites`.
--
-- Non destructive : deux tables, des fonctions, des droits retirés à `anon`.
-- Retour en arrière (rouvre la lecture sans compte de D86 et efface les actus
-- et les comptes supporter de la base, pas leurs comptes de connexion) :
--   drop function if exists public.supporter_actualites(uuid);
--   drop table if exists public.actualites;
--   drop function if exists public.supprimer_mon_compte_supporter();
--   drop function if exists public.suivre_club(uuid);
--   drop function if exists public.devenir_supporter(boolean);
--   puis rejouer la 0017 (elle redonne `execute` à `anon` et rend aux
--   fonctions de lecture leur corps sans `est_supporter`), et enfin :
--   drop function if exists public.est_supporter();
--   drop table if exists public.supporters;
-- Suppose 0001 à 0017 jouées.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Les supporters
-- ---------------------------------------------------------------------
create table if not exists public.supporters (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  -- Le club suivi ; null tant qu'il n'a pas choisi (ou s'il a « changé de club »).
  club_id       uuid references public.clubs (id) on delete set null,
  -- La case « J'ai 15 ans ou plus », datée : sans elle, pas de ligne.
  quinze_ans_le timestamptz not null,
  -- Dernière fois qu'il a ouvert ses notifications (étape 3 de D87).
  vu_le         timestamptz,
  cree_le       timestamptz not null default now()
);

create index if not exists supporters_par_club on public.supporters (club_id);

comment on table public.supporters is
  'D87 : un compte supporter (15 ans et plus). Pas une adhésion : il ne lit que par les fonctions supporter_*. Lisible par lui seul ; écrit par devenir_supporter, suivre_club, supprimer_mon_compte_supporter.';

alter table public.supporters enable row level security;

revoke all on table public.supporters from public, anon, authenticated;
grant select on table public.supporters to authenticated;

drop policy if exists "supporter : sa ligne" on public.supporters;
create policy "supporter : sa ligne" on public.supporters
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Devenir supporter : la case 15 ans est obligatoire.
create or replace function public.devenir_supporter(p_quinze_ans boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Un compte « anonyme » de Supabase (s'il était un jour activé) n'est pas un
  -- compte : on exige une vraie inscription.
  if (select auth.uid()) is null
     or coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  if not coalesce(p_quinze_ans, false) then
    raise exception 'supporter_trop_jeune' using errcode = '42501';
  end if;
  -- Si la base connaît son âge (une fiche joueur reliée à ce compte), elle
  -- l'emporte sur la case cochée.
  if exists (
    select 1 from public.joueurs
     where user_id = (select auth.uid())
       and date_naissance > ((now() at time zone 'Europe/Paris')::date - interval '15 years')::date
  ) then
    raise exception 'supporter_trop_jeune' using errcode = '42501';
  end if;
  insert into public.supporters (user_id, quinze_ans_le)
  values ((select auth.uid()), now())
  on conflict (user_id) do nothing;
end;
$$;

-- Suivre un club : seulement un club publié. `null` = ne plus suivre de club.
create or replace function public.suivre_club(p_club uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
     or not exists (select 1 from public.supporters where user_id = (select auth.uid())) then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  if p_club is not null and not exists (
    select 1 from public.clubs where id = p_club and supporter_publie_le is not null
  ) then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  update public.supporters
     set club_id = p_club
   where user_id = (select auth.uid())
     and club_id is distinct from p_club;
end;
$$;

-- Supprimer son compte (RGPD) : seulement un compte qui n'est QUE supporter.
-- Un membre d'un club (même ancien) ou un joueur relié à une fiche passe par
-- son club : sa fiche et son historique ne s'effacent pas d'un clic.
create or replace function public.supprimer_mon_compte_supporter()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_moi uuid := (select auth.uid());
begin
  if v_moi is null or not exists (select 1 from public.supporters where user_id = v_moi) then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  -- Les exercices qu'il a créés pour un club partiraient avec son compte
  -- (cascade de la 0012) : ce compte a été membre, il passe par son club.
  if exists (select 1 from public.adhesions where user_id = v_moi)
     or exists (select 1 from public.joueurs where user_id = v_moi)
     or exists (select 1 from public.exercices where cree_par = v_moi) then
    raise exception 'compte_membre' using errcode = '42501';
  end if;
  -- Une trace sans club ni donnée personnelle : qui (l'identifiant) et quand.
  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (null, v_moi, 'suppression', 'supporters', v_moi, null);
  -- Le compte de connexion part ; `profiles` et `supporters` suivent (cascade).
  delete from auth.users where id = v_moi;
end;
$$;

revoke all on function public.devenir_supporter(boolean) from public, anon;
revoke all on function public.suivre_club(uuid) from public, anon;
revoke all on function public.supprimer_mon_compte_supporter() from public, anon;
grant execute on function public.devenir_supporter(boolean) to authenticated;
grant execute on function public.suivre_club(uuid) to authenticated;
grant execute on function public.supprimer_mon_compte_supporter() to authenticated;

-- Le compte connecté est-il supporter ? (sa ligne existe : case 15 ans cochée,
-- compte pas effacé). Exigé par toutes les lectures `supporter_*`.
create or replace function public.est_supporter()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.supporters where user_id = (select auth.uid()));
$$;

revoke all on function public.est_supporter() from public, anon;
grant execute on function public.est_supporter() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Les lectures de la 0017 : un compte connecté, plus personne sans compte
-- ---------------------------------------------------------------------
-- Même corps que la 0017, avec un compte supporter exigé en plus du retrait à `anon`.

create or replace function public.supporter_clubs()
returns table (id uuid, nom text, ville text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.nom, c.ville
    from public.clubs c
   where c.supporter_publie_le is not null
     and (select public.est_supporter())
   order by c.nom;
$$;

create or replace function public.supporter_club(p_club uuid)
returns table (
  id uuid, nom text, ville text, ligue text, district text, couleurs text,
  nombre_equipes integer, stades jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.nom, c.ville, c.ligue, c.district, c.couleurs, c.nombre_equipes,
         coalesce((select jsonb_agg(jsonb_build_object('nom', s.nom, 'adresse', s.adresse)
                                    order by s.ordre, s.nom)
                     from public.club_stades s where s.club_id = c.id), '[]'::jsonb)
    from public.clubs c
   where c.id = p_club and c.supporter_publie_le is not null
     and (select public.est_supporter());
$$;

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
   order by e.date, e.heure nulls last;
$$;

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
   order by q.categorie, l.ordre;
$$;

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
     and r.depuis <= (now() at time zone 'Europe/Paris')::date
     and (r.jusqu is null or r.jusqu >= (now() at time zone 'Europe/Paris')::date)
     and public.supporter_nom_visible(j.club_id, j.user_id, j.date_naissance, j.nom_public_le,
                                      j.archive_le, (now() at time zone 'Europe/Paris')::date)
   order by r.equipe_id, j.numero nulls last, j.nom, j.prenom;
$$;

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
       and e.type = 'match' and f.buts > 0
  )
  select evenement_id, prenom, nom, buts from b where visible
  union all
  select evenement_id, null, null, sum(buts)::integer from b where not visible
   group by evenement_id
  order by 1, 4 desc, 3 nulls last;
$$;

revoke all on function public.supporter_clubs() from public, anon;
revoke all on function public.supporter_club(uuid) from public, anon;
revoke all on function public.supporter_matchs(uuid) from public, anon;
revoke all on function public.supporter_classements(uuid) from public, anon;
revoke all on function public.supporter_joueurs(uuid) from public, anon;
revoke all on function public.supporter_buteurs(uuid) from public, anon;
grant execute on function public.supporter_clubs() to authenticated;
grant execute on function public.supporter_club(uuid) to authenticated;
grant execute on function public.supporter_matchs(uuid) to authenticated;
grant execute on function public.supporter_classements(uuid) to authenticated;
grant execute on function public.supporter_joueurs(uuid) to authenticated;
grant execute on function public.supporter_buteurs(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Les actualités du club
-- ---------------------------------------------------------------------
create table if not exists public.actualites (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  titre       text not null,
  texte       text not null,
  -- null = brouillon ; publiée dès que la date est passée.
  publie_le   timestamptz,
  archive_le  timestamptz,
  auteur      uuid references public.profiles (id) on delete set null default auth.uid(),
  cree_le     timestamptz not null default now(),
  modifie_le  timestamptz not null default now(),
  constraint actualite_titre check (char_length(btrim(titre)) between 1 and 120),
  constraint actualite_texte check (char_length(btrim(texte)) between 1 and 2000),
  -- Ni adresse e-mail ni numéro de téléphone : une actu est lue hors du club.
  constraint actualite_sans_coordonnees check (
        (titre || ' ' || texte) !~ '[^[:space:]@]+@[^[:space:]@]+\.[[:alpha:]]{2,}'
    and (titre || ' ' || texte) !~ '(\+33|\m0)[1-9]([ .-]?[0-9]{2}){4}'
  )
);

create index if not exists actualites_par_club on public.actualites (club_id, publie_le desc);

comment on table public.actualites is
  'D87 : les actus du club. Lecture : staff (tout), joueurs (publiées) ; écriture : responsable et entraîneurs ; supporters par supporter_actualites(). Ni e-mail ni téléphone.';

alter table public.actualites enable row level security;

revoke all on table public.actualites from public, anon, authenticated;
grant select, delete on table public.actualites to authenticated;
grant insert (id, club_id, titre, texte, publie_le) on table public.actualites to authenticated;
grant update (titre, texte, publie_le, archive_le) on table public.actualites to authenticated;

-- Le staff voit tout (brouillons, archives) ; un joueur, les actus publiées.
drop policy if exists "actualites : lecture des membres" on public.actualites;
create policy "actualites : lecture des membres" on public.actualites
  for select to authenticated
  using (
    public.a_role(club_id, 'responsable')
    or public.a_role(club_id, 'entraineur')
    or (public.est_membre(club_id) and publie_le <= now() and archive_le is null)
  );

drop policy if exists "actualites : écriture du staff" on public.actualites;
create policy "actualites : écriture du staff" on public.actualites
  for insert to authenticated
  with check (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'));

drop policy if exists "actualites : modification du staff" on public.actualites;
create policy "actualites : modification du staff" on public.actualites
  for update to authenticated
  using (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'))
  with check (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'));

drop policy if exists "actualites : suppression du staff" on public.actualites;
create policy "actualites : suppression du staff" on public.actualites
  for delete to authenticated
  using (public.a_role(club_id, 'responsable') or public.a_role(club_id, 'entraineur'));

drop trigger if exists marquer_modification on public.actualites;
create trigger marquer_modification before update on public.actualites
  for each row execute function public.marquer_modification();

drop trigger if exists journaliser on public.actualites;
create trigger journaliser after insert or update or delete on public.actualites
  for each row execute function public.journaliser();

-- Les actus publiées et non archivées d'un club publié : les 50 plus récentes.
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
     and a.publie_le is not null and a.publie_le <= now()
     and a.archive_le is null
   order by a.publie_le desc
   limit 50;
$$;

revoke all on function public.supporter_actualites(uuid) from public, anon;
grant execute on function public.supporter_actualites(uuid) to authenticated;
