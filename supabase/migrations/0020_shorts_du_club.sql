-- =====================================================================
-- CLUB XI — 0020 · les Shorts du club, dans l'espace supporter (D89)
--
-- Étape 2 de D87. Nassim (3 décembre 2026) : « pour le moment seulement le
-- responsable ; sur la vidéo il ne doit y avoir qu'un bouton partager
-- renvoyant sur l'application et le short, et le bouton j'aime ».
--
-- Ce qui est ajouté (rien d'existant n'est modifié) :
--   1. `shorts` : une vidéo du club. Lue par le responsable seul ; écrite
--      SEULEMENT par `preparer_short`, `mettre_en_ligne_short`, `retirer_short`
--      (le responsable du club, journalisé). L'envoi exige la case « J'ai
--      l'accord des personnes filmées » (droit à l'image, D87), datée.
--   2. `shorts_jaime` : un « j'aime » d'un supporter. Aucun accès direct, pas
--      même en lecture : on ne sait jamais QUI a aimé, seulement combien.
--      Effacé avec le Short et avec le compte.
--   3. Le stockage privé `shorts-club` : `{club_id}/{short_id}.{mp4|mov|webm}`,
--      50 Mo au plus. Déposé par le responsable ; lu par le responsable et par
--      les supporters d'un club publié, une fois le Short en ligne.
--   4. Les lectures du supporter : `supporter_shorts` (le nombre de « j'aime »,
--      calculé à la volée) et `aimer_short`.
--
-- La durée (60 s au plus) est vérifiée par le téléphone et déclarée à
-- `preparer_short` ; la base ne lit pas les vidéos : à la mise en ligne, elle
-- contrôle le poids et le type enregistrés par le stockage au dépôt, et retient
-- la VERSION du fichier. Un fichier remplacé ensuite (adresse d'envoi signée,
-- effacement puis nouveau dépôt) n'a plus cette version : les supporters ne le
-- lisent pas. La vidéo vue est donc celle couverte par la case « accord ».
--
-- Pas de journal des visionnages : un Short est fait pour être vu, et noter
-- chaque lecture garderait une trace de chaque supporter (D89). L'envoi, la mise
-- en ligne et le retrait, eux, sont journalisés.
--
-- Non destructive. Retour en arrière (EFFACE les Shorts et leurs « j'aime ») :
--   drop policy if exists "short_lecture" on storage.objects;
--   drop policy if exists "short_depot" on storage.objects;
--   drop policy if exists "short_retrait" on storage.objects;
--   drop function if exists public.aimer_short(uuid, boolean);
--   drop function if exists public.supporter_shorts(uuid);
--   drop function if exists public.shorts_du_club(uuid);
--   drop function if exists public.retirer_short(uuid);
--   drop function if exists public.mettre_en_ligne_short(uuid);
--   drop function if exists public.preparer_short(uuid, uuid, text, bigint, numeric, boolean);
--   drop function if exists public.peut_ecrire_short(text, boolean);
--   drop function if exists public.peut_lire_short(text, text);
--   drop function if exists public.short_du_fichier(text);
--   drop table if exists public.shorts_jaime;
--   drop table if exists public.shorts;
--   puis vider et supprimer le stockage `shorts-club` depuis le tableau de bord
--   (Storage) : Supabase interdit de l'effacer en SQL.
-- Suppose 0001 à 0019 jouées (est_supporter vient de la 0018).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Les Shorts
-- ---------------------------------------------------------------------
create table if not exists public.shorts (
  id              uuid primary key,
  club_id         uuid not null references public.clubs (id) on delete cascade,
  chemin          text not null unique,
  type_mime       text not null check (type_mime in ('video/mp4', 'video/quicktime', 'video/webm')),
  poids           bigint not null check (poids between 1 and 52428800),
  duree_s         numeric(5, 1) not null check (duree_s > 0 and duree_s <= 60),
  -- La case « J'ai l'accord des personnes filmées (et de leurs parents pour
  -- les mineurs) », datée par la base : sans elle, pas de Short.
  accord_image_le timestamptz not null,
  envoye_par      uuid references auth.users (id) on delete set null,
  cree_le         timestamptz not null default now(),
  -- null tant que le fichier n'est pas déposé et vérifié : invisible des supporters.
  en_ligne_le     timestamptz,
  -- La version du fichier vérifié à la mise en ligne (`storage.objects.version`).
  fichier_version text
);

create index if not exists shorts_par_club on public.shorts (club_id, en_ligne_le desc);

comment on table public.shorts is
  'D89 : une vidéo du club pour l''espace supporter. Lue par le responsable ; écrite par preparer_short, mettre_en_ligne_short, retirer_short.';

alter table public.shorts enable row level security;

revoke all on table public.shorts from public, anon, authenticated;
grant select on table public.shorts to authenticated;

drop policy if exists "shorts : lecture du responsable" on public.shorts;
create policy "shorts : lecture du responsable" on public.shorts
  for select to authenticated
  using ((select public.a_role(club_id, 'responsable')));

-- ---------------------------------------------------------------------
-- 2. Les « j'aime »
-- ---------------------------------------------------------------------
create table if not exists public.shorts_jaime (
  short_id uuid not null references public.shorts (id) on delete cascade,
  user_id  uuid not null references auth.users (id) on delete cascade,
  club_id  uuid not null references public.clubs (id) on delete cascade,
  cree_le  timestamptz not null default now(),
  primary key (short_id, user_id)
);

create index if not exists shorts_jaime_par_compte on public.shorts_jaime (user_id);

comment on table public.shorts_jaime is
  'D89 : les « j''aime » des supporters. Aucun accès direct : seul le nombre sort, par supporter_shorts et shorts_du_club.';

alter table public.shorts_jaime enable row level security;
revoke all on table public.shorts_jaime from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Le stockage
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shorts-club', 'shorts-club', false, 52428800,
        array['video/mp4', 'video/quicktime', 'video/webm'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Le Short que vise un nom de fichier, ou NULL. La forme est vérifiée AVANT
-- toute recherche : les politiques passent sur CHAQUE fichier du stockage
-- (photos, `.emptyFolderPlaceholder`…), un nom étranger doit rendre NULL sans
-- erreur (leçon de la 0009). Les trois fonctions qui suivent lisent `shorts`
-- en `security definer` : la table n'est lisible que du responsable, une
-- politique qui la lirait directement refuserait tout supporter.
create or replace function public.short_du_fichier(p_nom text)
returns uuid
language plpgsql
security definer
set search_path = ''
stable
as $$
begin
  if p_nom is null
     or p_nom !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|mov|webm)$' then
    return null;
  end if;
  return (select s.id from public.shorts s where s.chemin = p_nom);
end;
$$;

-- Lire : le responsable du club ; un supporter, si le club est publié et le
-- Short en ligne. Ni les entraîneurs, ni les joueurs, ni un autre club.
-- `p_version` : celle du fichier lu ; un supporter ne lit que la version vérifiée.
create or replace function public.peut_lire_short(p_nom text, p_version text)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select coalesce((
    select public.a_role(s.club_id, 'responsable')
           or (s.en_ligne_le is not null
               and s.fichier_version is not null
               and s.fichier_version = p_version
               and c.supporter_publie_le is not null
               and public.est_supporter())
      from public.shorts s
      join public.clubs c on c.id = s.club_id
     where s.id = public.short_du_fichier(p_nom)), false);
$$;

-- Déposer : le responsable, pour un Short préparé et pas encore en ligne.
-- Retirer (`p_retrait`) : le responsable, en ligne ou non.
create or replace function public.peut_ecrire_short(p_nom text, p_retrait boolean)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select coalesce((
    select public.a_role(s.club_id, 'responsable') and (p_retrait or s.en_ligne_le is null)
      from public.shorts s
     where s.id = public.short_du_fichier(p_nom)), false);
$$;

revoke all on function public.short_du_fichier(text) from public, anon;
revoke all on function public.peut_lire_short(text, text) from public, anon;
revoke all on function public.peut_ecrire_short(text, boolean) from public, anon;
grant execute on function public.short_du_fichier(text) to authenticated;
grant execute on function public.peut_lire_short(text, text) to authenticated;
grant execute on function public.peut_ecrire_short(text, boolean) to authenticated;

drop policy if exists "short_lecture" on storage.objects;
create policy "short_lecture"
  on storage.objects for select to authenticated
  using (bucket_id = 'shorts-club' and public.peut_lire_short(name, version));

drop policy if exists "short_depot" on storage.objects;
create policy "short_depot"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'shorts-club' and public.peut_ecrire_short(name, false));

-- Retirer le fichier : le responsable (avant `retirer_short`).
drop policy if exists "short_retrait" on storage.objects;
create policy "short_retrait"
  on storage.objects for delete to authenticated
  using (bucket_id = 'shorts-club' and public.peut_ecrire_short(name, true));

-- ---------------------------------------------------------------------
-- 4. Les fonctions du responsable
-- ---------------------------------------------------------------------

-- Déclarer un Short avant d'envoyer le fichier. L'identifiant vient du
-- téléphone : rappeler la fonction ne crée pas de doublon. Rend le chemin.
create or replace function public.preparer_short(
  p_club uuid, p_id uuid, p_type text, p_poids bigint, p_duree numeric, p_accord boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_chemin text;
  v_existant public.shorts%rowtype;
begin
  if p_club is null or p_id is null or not public.a_role(p_club, 'responsable') then
    raise exception 'shorts_refuse' using errcode = '42501';
  end if;
  if not coalesce(p_accord, false) then
    raise exception 'shorts_accord_image' using errcode = '22023';
  end if;
  if p_type is null or p_type not in ('video/mp4', 'video/quicktime', 'video/webm') then
    raise exception 'shorts_format' using errcode = '22023';
  end if;
  if p_poids is null or p_poids < 1 or p_poids > 52428800 then
    raise exception 'shorts_trop_lourd' using errcode = '22023';
  end if;
  if p_duree is null or round(p_duree, 1) <= 0 or p_duree > 60 then
    raise exception 'shorts_trop_long' using errcode = '22023';
  end if;

  select * into v_existant from public.shorts where id = p_id;
  if found then
    -- Même envoi rejoué : on rend le même chemin ; sinon, refus.
    if v_existant.club_id = p_club and v_existant.en_ligne_le is null then
      return v_existant.chemin;
    end if;
    raise exception 'shorts_refuse' using errcode = '42501';
  end if;

  v_chemin := p_club::text || '/' || p_id::text || '.'
    || case p_type when 'video/mp4' then 'mp4' when 'video/quicktime' then 'mov' else 'webm' end;

  insert into public.shorts (id, club_id, chemin, type_mime, poids, duree_s, accord_image_le, envoye_par)
  values (p_id, p_club, v_chemin, p_type, p_poids, round(p_duree, 1), now(), (select auth.uid()));

  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (p_club, (select auth.uid()), 'creation', 'shorts', p_id,
          jsonb_build_object('accord_image', true, 'duree_s', round(p_duree, 1)));
  return v_chemin;
end;
$$;

-- Mettre en ligne : le fichier doit être déposé, au bon format et au bon poids.
create or replace function public.mettre_en_ligne_short(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_short public.shorts%rowtype;
  v_meta jsonb;
  v_version text;
begin
  -- Verrou : deux mises en ligne simultanées ne se croisent pas.
  select * into v_short from public.shorts where id = p_id for update;
  if not found or not public.a_role(v_short.club_id, 'responsable') then
    raise exception 'shorts_refuse' using errcode = '42501';
  end if;
  if v_short.en_ligne_le is not null then
    return;
  end if;
  select o.metadata, o.version into v_meta, v_version
    from storage.objects o
   where o.bucket_id = 'shorts-club' and o.name = v_short.chemin;
  if not found or v_meta is null then
    raise exception 'shorts_fichier_absent' using errcode = '22023';
  end if;
  -- Le type enregistré au dépôt doit être celui déclaré (et donc l'extension).
  if (v_meta ->> 'mimetype') is distinct from v_short.type_mime then
    raise exception 'shorts_format' using errcode = '22023';
  end if;
  if (v_meta ->> 'size') is null or (v_meta ->> 'size') !~ '^[0-9]{1,12}$'
     or (v_meta ->> 'size')::bigint not between 1 and 52428800 then
    raise exception 'shorts_trop_lourd' using errcode = '22023';
  end if;

  update public.shorts
     set en_ligne_le = now(),
         poids = (v_meta ->> 'size')::bigint,
         fichier_version = v_version
   where id = p_id;

  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (v_short.club_id, (select auth.uid()), 'modification', 'shorts', p_id,
          jsonb_build_object('en_ligne', true));
end;
$$;

-- Retirer : le fichier doit d'abord être effacé du stockage (sinon il
-- resterait sans ligne). Les « j'aime » partent avec le Short.
create or replace function public.retirer_short(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_short public.shorts%rowtype;
begin
  select * into v_short from public.shorts where id = p_id;
  if not found or not public.a_role(v_short.club_id, 'responsable') then
    raise exception 'shorts_refuse' using errcode = '42501';
  end if;
  if exists (select 1 from storage.objects o
              where o.bucket_id = 'shorts-club' and o.name = v_short.chemin) then
    raise exception 'shorts_fichier_present' using errcode = '22023';
  end if;
  delete from public.shorts where id = p_id;
  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (v_short.club_id, (select auth.uid()), 'suppression', 'shorts', p_id, null);
end;
$$;

-- La liste du responsable, avec le nombre de « j'aime » (jamais qui).
create or replace function public.shorts_du_club(p_club uuid)
returns table (id uuid, chemin text, type_mime text, duree_s numeric,
               cree_le timestamptz, en_ligne_le timestamptz, jaime bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.chemin, s.type_mime, s.duree_s, s.cree_le, s.en_ligne_le,
         (select count(*) from public.shorts_jaime j where j.short_id = s.id)
    from public.shorts s
   where s.club_id = p_club
     and (select public.a_role(p_club, 'responsable'))
   order by s.cree_le desc;
$$;

-- ---------------------------------------------------------------------
-- 5. Les fonctions du supporter
-- ---------------------------------------------------------------------

-- Les Shorts en ligne d'un club publié, du plus récent au plus ancien.
create or replace function public.supporter_shorts(p_club uuid)
returns table (id uuid, chemin text, type_mime text, en_ligne_le timestamptz,
               jaime bigint, moi boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.chemin, s.type_mime, s.en_ligne_le,
         (select count(*) from public.shorts_jaime j where j.short_id = s.id),
         exists (select 1 from public.shorts_jaime j
                  where j.short_id = s.id and j.user_id = (select auth.uid()))
    from public.shorts s
    join public.clubs c on c.id = s.club_id
   where s.club_id = p_club
     and s.en_ligne_le is not null
     and c.supporter_publie_le is not null
     and (select public.est_supporter())
     -- Le fichier vérifié est toujours là (pas effacé, pas remplacé) : sinon le
     -- supporter verrait un cadre noir.
     and exists (select 1 from storage.objects o
                  where o.bucket_id = 'shorts-club' and o.name = s.chemin
                    and o.version = s.fichier_version)
   order by s.en_ligne_le desc
   limit 50;
$$;

-- Aimer ou ne plus aimer. Recommencer ne change rien.
create or replace function public.aimer_short(p_short uuid, p_aime boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
begin
  if not public.est_supporter() then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  select s.club_id into v_club
    from public.shorts s
    join public.clubs c on c.id = s.club_id
   where s.id = p_short
     and s.en_ligne_le is not null
     and c.supporter_publie_le is not null;
  if v_club is null then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  if coalesce(p_aime, false) then
    insert into public.shorts_jaime (short_id, user_id, club_id)
    values (p_short, (select auth.uid()), v_club)
    on conflict (short_id, user_id) do nothing;
  else
    delete from public.shorts_jaime
     where short_id = p_short and user_id = (select auth.uid());
  end if;
end;
$$;

revoke all on function public.preparer_short(uuid, uuid, text, bigint, numeric, boolean) from public, anon;
revoke all on function public.mettre_en_ligne_short(uuid) from public, anon;
revoke all on function public.retirer_short(uuid) from public, anon;
revoke all on function public.shorts_du_club(uuid) from public, anon;
revoke all on function public.supporter_shorts(uuid) from public, anon;
revoke all on function public.aimer_short(uuid, boolean) from public, anon;
grant execute on function public.preparer_short(uuid, uuid, text, bigint, numeric, boolean) to authenticated;
grant execute on function public.mettre_en_ligne_short(uuid) to authenticated;
grant execute on function public.retirer_short(uuid) to authenticated;
grant execute on function public.shorts_du_club(uuid) to authenticated;
grant execute on function public.supporter_shorts(uuid) to authenticated;
grant execute on function public.aimer_short(uuid, boolean) to authenticated;
