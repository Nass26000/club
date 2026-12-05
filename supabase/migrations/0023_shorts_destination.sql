-- =====================================================================
-- CLUB XI — 0023 · un Short va dans « Club » OU dans « Shorts », jamais les deux (D99)
--
-- Nassim (5 décembre 2026) : « quand le staff publie le Short, il doit avoir
-- le choix de le mettre dans la partie Club ou Shorts ; il ne peut pas
-- apparaître dans les deux ».
--
-- Ce que fait cette migration :
--   1. `shorts.destination` : 'club' (onglet « Club » : les membres du club et
--      ses supporters) ou 'tous' (onglet « Shorts » : le fil des clubs publiés,
--      D92). Les Shorts déjà en ligne passent en 'club' : le public le plus
--      étroit, rien ne sort du club sans que le responsable le décide ;
--   2. `publier_short(p_id, p_destination)` (nouvelle) : le responsable choisit
--      la destination ET met en ligne, en une seule fois. C'est désormais le SEUL
--      chemin de mise en ligne : `mettre_en_ligne_short` (0020) n'est plus
--      appelable par l'application (droit retiré), seulement par `publier_short`.
--      Rejouer sur un Short déjà en ligne : rien si c'est le même onglet, refus
--      `shorts_deja_en_ligne` sinon (changer d'onglet : `deplacer_short`) ;
--   3. `deplacer_short(p_id, p_destination)` (nouvelle) : le responsable change
--      d'onglet un Short DÉJÀ EN LIGNE (sinon refus `shorts_pas_en_ligne`).
--      Journalisé ;
--   4. les deux fils filtrent la destination : `shorts_de_mon_club` ne rend que
--      les 'club', `shorts_de_tous` que les 'tous' ;
--   5. lire la vidéo (`peut_lire_short`) et aimer (`aimer_short`) suivent
--      l'onglet du Short :
--        · 'club' : les membres du club, et les supporters QUI SUIVENT ce club
--          s'il est publié (avant : tout compte qui peut voir les Shorts) ;
--        · 'tous' : club publié, et compte qui peut voir les Shorts (supporter,
--          staff d'un club, joueur de 15 ans et plus : D92). Un joueur de moins
--          de 15 ans ne lit plus un Short 'tous', même de son club ;
--      le responsable du club lit toujours ses Shorts ;
--   6. `shorts_du_club` (liste du responsable) rend aussi la destination ;
--   7. `supporter_shorts` (0020, plus appelée par l'application) suit les
--      mêmes règles, pour ne rien laisser passer par elle ;
--   8. retirer son propre « j'aime » reste toujours possible, même si le Short
--      a changé d'onglet et qu'on ne le voit plus : la personne garde la main
--      sur sa donnée (ajouter un « j'aime » suit, lui, la règle du 5).
--
-- Rien n'est ouvert à `anon`. Les visionnages ne sont pas journalisés (D89).
--
-- Non destructive : une colonne ajoutée avec une valeur par défaut, aucune
-- ligne effacée.
--
-- Retour en arrière (n'efface aucun Short ni aucun « j'aime »).
-- ATTENTION : sans la 0023, il n'y a plus d'onglet « Club » réservé. Rejouer
-- la 0021 remet CHAQUE Short en ligne d'un club publié dans le fil de tous,
-- y compris ceux que le responsable avait mis dans « Club ». Donc, AVANT :
--   0. prévenir le responsable, puis mettre hors ligne les Shorts 'club' :
--      update public.shorts set en_ligne_le = null
--       where destination = 'club' and en_ligne_le is not null;
-- Ensuite :
--   drop function if exists public.publier_short(uuid, text);
--   drop function if exists public.deplacer_short(uuid, text);
--   rejouer les sections 2, 3 et 4 de la 0021 (fils, lecture, « j'aime »),
--   drop function if exists public.peut_voir_short(uuid, text);
--   drop function public.shorts_du_club(uuid);  -- son résultat change
--   rejouer `shorts_du_club` et `supporter_shorts` depuis la 0020, PUIS leurs
--   droits (dans la 0020 ils sont en fin de fichier, pas à côté) :
--     revoke all on function public.shorts_du_club(uuid) from public, anon;
--     grant execute on function public.shorts_du_club(uuid) to authenticated;
--   rendre le droit retiré au 3 :
--     grant execute on function public.mettre_en_ligne_short(uuid) to authenticated;
--   puis, si l'on veut, alter table public.shorts drop column destination.
-- Suppose 0001 à 0021 jouées.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. La destination
-- ---------------------------------------------------------------------
alter table public.shorts
  add column if not exists destination text not null default 'club';

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conname = 'shorts_destination_valide'
                    and conrelid = 'public.shorts'::regclass) then
    alter table public.shorts
      add constraint shorts_destination_valide check (destination in ('club', 'tous'));
  end if;
end;
$$;

comment on column public.shorts.destination is
  'D99 : ''club'' (onglet Club : membres et supporters du club) ou ''tous'' (onglet Shorts : clubs publiés, D92). Jamais les deux.';

-- ---------------------------------------------------------------------
-- 2. Qui voit un Short en ligne (une seule règle, pour lire et aimer)
-- ---------------------------------------------------------------------
-- Ne regarde ni la mise en ligne ni le fichier : chaque appelant le fait.
create or replace function public.peut_voir_short(p_club uuid, p_destination text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_destination
    when 'club' then
      public.est_membre(p_club)
      or exists (select 1
                   from public.clubs c
                   join public.supporters sp on sp.club_id = c.id
                  where c.id = p_club
                    and c.supporter_publie_le is not null
                    and sp.user_id = (select auth.uid()))
    when 'tous' then
      exists (select 1 from public.clubs c
               where c.id = p_club and c.supporter_publie_le is not null)
      and public.peut_voir_les_shorts()
    else false
  end;
$$;

-- Appelée seulement par les fonctions `security definer` ci-dessous : aucun
-- compte n'a besoin de l'appeler lui-même.
revoke all on function public.peut_voir_short(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Publier en choisissant l'onglet, et changer d'onglet
-- ---------------------------------------------------------------------
create or replace function public.publier_short(p_id uuid, p_destination text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_short public.shorts%rowtype;
begin
  if p_destination is null or p_destination not in ('club', 'tous') then
    raise exception 'shorts_destination' using errcode = '22023';
  end if;
  -- Verrou : une mise en ligne simultanée ne se croise pas avec celle-ci.
  select * into v_short from public.shorts where id = p_id for update;
  if not found or not public.a_role(v_short.club_id, 'responsable') then
    raise exception 'shorts_refuse' using errcode = '42501';
  end if;
  -- Déjà en ligne : rejouer le même choix ne change rien ; un autre onglet
  -- est refusé, pour ne jamais annoncer un succès qui n'a pas eu lieu
  -- (changer d'onglet : deplacer_short).
  if v_short.en_ligne_le is not null then
    if v_short.destination = p_destination then
      return;
    end if;
    raise exception 'shorts_deja_en_ligne' using errcode = '22023';
  end if;
  update public.shorts set destination = p_destination where id = p_id;
  -- Les vérifications du fichier, la mise en ligne et son journal : la 0020.
  perform public.mettre_en_ligne_short(p_id);
  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (v_short.club_id, (select auth.uid()), 'modification', 'shorts', p_id,
          jsonb_build_object('destination', p_destination));
end;
$$;

create or replace function public.deplacer_short(p_id uuid, p_destination text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_short public.shorts%rowtype;
begin
  if p_destination is null or p_destination not in ('club', 'tous') then
    raise exception 'shorts_destination' using errcode = '22023';
  end if;
  select * into v_short from public.shorts where id = p_id for update;
  if not found or not public.a_role(v_short.club_id, 'responsable') then
    raise exception 'shorts_refuse' using errcode = '42501';
  end if;
  -- Un Short pas encore en ligne se publie avec publier_short, qui fait choisir.
  if v_short.en_ligne_le is null then
    raise exception 'shorts_pas_en_ligne' using errcode = '22023';
  end if;
  if v_short.destination = p_destination then
    return;
  end if;
  update public.shorts set destination = p_destination where id = p_id;
  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (v_short.club_id, (select auth.uid()), 'modification', 'shorts', p_id,
          jsonb_build_object('destination', p_destination));
end;
$$;

revoke all on function public.publier_short(uuid, text) from public, anon;
revoke all on function public.deplacer_short(uuid, text) from public, anon;
grant execute on function public.publier_short(uuid, text) to authenticated;
grant execute on function public.deplacer_short(uuid, text) to authenticated;
-- Un seul chemin de mise en ligne, celui qui fait choisir l'onglet.
-- `publier_short` l'appelle avec les droits de son propriétaire.
revoke execute on function public.mettre_en_ligne_short(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Les deux fils (mêmes colonnes que la 0021)
-- ---------------------------------------------------------------------
create or replace function public.shorts_de_mon_club(p_club uuid)
returns table (id uuid, chemin text, type_mime text, en_ligne_le timestamptz,
               jaime bigint, moi boolean, club_id uuid, club_nom text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.chemin, s.type_mime, s.en_ligne_le,
         (select count(*) from public.shorts_jaime j where j.short_id = s.id),
         exists (select 1 from public.shorts_jaime j
                  where j.short_id = s.id and j.user_id = (select auth.uid())),
         c.id, c.nom
    from public.shorts s
    join public.clubs c on c.id = s.club_id
   where s.club_id = p_club
     and s.destination = 'club'
     and s.en_ligne_le is not null
     and (select public.peut_voir_short(p_club, 'club'))
     -- Le fichier vérifié est toujours là (pas effacé, pas remplacé).
     and exists (select 1 from storage.objects o
                  where o.bucket_id = 'shorts-club' and o.name = s.chemin
                    and o.version = s.fichier_version)
   order by s.en_ligne_le desc
   limit 50;
$$;

create or replace function public.shorts_de_tous()
returns table (id uuid, chemin text, type_mime text, en_ligne_le timestamptz,
               jaime bigint, moi boolean, club_id uuid, club_nom text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.chemin, s.type_mime, s.en_ligne_le,
         (select count(*) from public.shorts_jaime j where j.short_id = s.id),
         exists (select 1 from public.shorts_jaime j
                  where j.short_id = s.id and j.user_id = (select auth.uid())),
         c.id, c.nom
    from public.shorts s
    join public.clubs c on c.id = s.club_id
   where s.destination = 'tous'
     and s.en_ligne_le is not null
     and c.supporter_publie_le is not null
     and (select public.peut_voir_les_shorts())
     and exists (select 1 from storage.objects o
                  where o.bucket_id = 'shorts-club' and o.name = s.chemin
                    and o.version = s.fichier_version)
   order by s.en_ligne_le desc
   limit 50;
$$;

revoke all on function public.shorts_de_mon_club(uuid) from public, anon;
revoke all on function public.shorts_de_tous() from public, anon;
grant execute on function public.shorts_de_mon_club(uuid) to authenticated;
grant execute on function public.shorts_de_tous() to authenticated;

-- ---------------------------------------------------------------------
-- 5. Lire le fichier vidéo, aimer
-- ---------------------------------------------------------------------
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
               and public.peut_voir_short(s.club_id, s.destination))
      from public.shorts s
     where s.id = public.short_du_fichier(p_nom)), false);
$$;

create or replace function public.aimer_short(p_short uuid, p_aime boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
begin
  -- Retirer son propre « j'aime » : toujours permis (sa donnée), même si le
  -- Short a changé d'onglet. Ne révèle rien : rien n'est rendu.
  if not coalesce(p_aime, false) then
    delete from public.shorts_jaime
     where short_id = p_short and user_id = (select auth.uid());
    return;
  end if;
  select s.club_id into v_club
    from public.shorts s
   where s.id = p_short
     and s.en_ligne_le is not null
     and public.peut_voir_short(s.club_id, s.destination)
     -- Comme les deux fils : le fichier vérifié est toujours là.
     and exists (select 1 from storage.objects o
                  where o.bucket_id = 'shorts-club' and o.name = s.chemin
                    and o.version = s.fichier_version);
  if v_club is null then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  insert into public.shorts_jaime (short_id, user_id, club_id)
  values (p_short, (select auth.uid()), v_club)
  on conflict (short_id, user_id) do nothing;
end;
$$;

revoke all on function public.peut_lire_short(text, text) from public, anon;
revoke all on function public.aimer_short(uuid, boolean) from public, anon;
grant execute on function public.peut_lire_short(text, text) to authenticated;
grant execute on function public.aimer_short(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 6. La liste du responsable, avec la destination
-- ---------------------------------------------------------------------
-- Son résultat change (une colonne de plus) : `create or replace` ne suffit pas.
drop function if exists public.shorts_du_club(uuid);
create function public.shorts_du_club(p_club uuid)
returns table (id uuid, chemin text, type_mime text, duree_s numeric,
               cree_le timestamptz, en_ligne_le timestamptz, jaime bigint,
               destination text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.chemin, s.type_mime, s.duree_s, s.cree_le, s.en_ligne_le,
         (select count(*) from public.shorts_jaime j where j.short_id = s.id),
         s.destination
    from public.shorts s
   where s.club_id = p_club
     and (select public.a_role(p_club, 'responsable'))
   order by s.cree_le desc;
$$;

revoke all on function public.shorts_du_club(uuid) from public, anon;
grant execute on function public.shorts_du_club(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 7. L'ancienne fonction des supporters (0020) : les mêmes règles
-- ---------------------------------------------------------------------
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
     and public.peut_voir_short(s.club_id, s.destination)
     and exists (select 1 from storage.objects o
                  where o.bucket_id = 'shorts-club' and o.name = s.chemin
                    and o.version = s.fichier_version)
   order by s.en_ligne_le desc
   limit 50;
$$;

revoke all on function public.supporter_shorts(uuid) from public, anon;
grant execute on function public.supporter_shorts(uuid) to authenticated;
