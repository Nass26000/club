-- =====================================================================
-- CLUB XI — 0021 · les Shorts ont leur page, vue par tout le club et au-delà (D92)
--
-- Nassim (4 décembre 2026) : les Shorts s'ouvrent par une icône en haut à
-- droite, sur une page à deux onglets :
--   · « Club »   : les Shorts de MON club — vus par tous ses membres (joueurs,
--                  staff, responsable) et par ses supporters ;
--   · « Shorts » : les Shorts de TOUS les clubs qui ont publié leur espace
--                  supporter — vus par les supporters (15 ans et plus, D87), le
--                  staff d'un club, et les joueurs de 15 ans et plus.
-- Publier reste au responsable seul, avec la case « accord des personnes
-- filmées » (0020, inchangé).
--
-- Exception écrite (D92) : la vidéo d'un club publié est vue par les membres
-- et les supporters des AUTRES clubs. Rien d'autre ne passe d'un club à
-- l'autre : seulement les colonnes listées ci-dessous, jamais une table.
--
-- Ce qui change (aucune table n'est modifiée, rien n'est ouvert à `anon`) :
--   1. `peut_voir_les_shorts()` (nouvelle) : le compte est supporter, ou
--      membre (adhésion en cours) d'un club comme staff, ou comme joueur de
--      15 ans et plus. MINEURS : comme l'espace supporter (D87) et l'onglet
--      Santé (D84), le fil des autres clubs est fermé aux moins de 15 ans ;
--      l'âge se lit sur la fiche joueur reliée au compte (sans fiche : fermé).
--      L'onglet « Club » (son propre club) reste ouvert à tous ses membres ;
--   2. `shorts_de_mon_club(p_club)` (nouvelle) : les Shorts en ligne d'un club,
--      pour ses membres, et pour ses supporters s'il est publié ;
--   3. `shorts_de_tous()` (nouvelle) : les Shorts en ligne des clubs publiés ;
--   4. `peut_lire_short` (élargie) : qui lit le fichier vidéo ;
--   5. `aimer_short` (élargie) : qui peut aimer.
-- `supporter_shorts` (0020) reste tel quel : plus appelé par l'application,
-- gardé pour un retour en arrière sans casse.
--
-- Les visionnages ne sont toujours pas journalisés (D89, confirmé par Nassim).
--
-- Non destructive. Retour en arrière (n'efface aucun Short ni aucun « j'aime ») :
--   drop function if exists public.shorts_de_tous();
--   drop function if exists public.shorts_de_mon_club(uuid);
--   puis rejouer, depuis la 0020, les corps de `peut_lire_short` et
--   `aimer_short` (section 3 et section 5),
--   puis drop function if exists public.peut_voir_les_shorts();
-- Suppose 0001 à 0020 jouées (`jour_paris` vient de la 0013).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Qui peut voir le fil de tous les clubs (15 ans et plus pour un joueur)
-- ---------------------------------------------------------------------
create or replace function public.peut_voir_les_shorts()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.est_supporter()
         or exists (
           select 1
             from public.adhesions a
            where a.user_id = (select auth.uid())
              and a.debut <= current_date
              and (a.fin is null or a.fin >= current_date)
              and (a.role in ('responsable', 'entraineur')
                   or exists (
                     select 1
                       from public.joueurs j
                      where j.club_id = a.club_id
                        and j.user_id = (select auth.uid())
                        and j.archive_le is null
                        and j.date_naissance
                            <= (public.jour_paris() - interval '15 years')::date)));
$$;

revoke all on function public.peut_voir_les_shorts() from public, anon;
grant execute on function public.peut_voir_les_shorts() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Les deux fils
-- ---------------------------------------------------------------------

-- Onglet « Club » : les Shorts en ligne du club, pour ses membres (même s'il
-- n'est pas publié) et pour les supporters qui le suivent (s'il est publié).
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
     and s.en_ligne_le is not null
     and (
       (select public.est_membre(p_club))
       or (c.supporter_publie_le is not null
           and exists (select 1 from public.supporters sp
                        where sp.user_id = (select auth.uid())
                          and sp.club_id = p_club))
     )
     -- Le fichier vérifié est toujours là (pas effacé, pas remplacé).
     and exists (select 1 from storage.objects o
                  where o.bucket_id = 'shorts-club' and o.name = s.chemin
                    and o.version = s.fichier_version)
   order by s.en_ligne_le desc
   limit 50;
$$;

-- Onglet « Shorts » : les Shorts en ligne de tous les clubs publiés.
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
   where s.en_ligne_le is not null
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
-- 3. Lire le fichier vidéo (politique `short_lecture` de la 0020, inchangée)
-- ---------------------------------------------------------------------
-- Le responsable du club : toujours. Les autres : le Short en ligne, dans la
-- version vérifiée, et soit membre du club, soit club publié et compte qui
-- peut voir les Shorts (supporter, ou membre d'un club).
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
               and (public.est_membre(s.club_id)
                    or (c.supporter_publie_le is not null
                        and public.peut_voir_les_shorts())))
      from public.shorts s
      join public.clubs c on c.id = s.club_id
     where s.id = public.short_du_fichier(p_nom)), false);
$$;

-- ---------------------------------------------------------------------
-- 4. Aimer : quiconque voit le Short. Toujours le nombre, jamais qui.
-- ---------------------------------------------------------------------
create or replace function public.aimer_short(p_short uuid, p_aime boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
begin
  select s.club_id into v_club
    from public.shorts s
    join public.clubs c on c.id = s.club_id
   where s.id = p_short
     and s.en_ligne_le is not null
     and (public.est_membre(s.club_id)
          or (c.supporter_publie_le is not null and public.peut_voir_les_shorts()))
     -- Comme les deux fils : le fichier vérifié est toujours là.
     and exists (select 1 from storage.objects o
                  where o.bucket_id = 'shorts-club' and o.name = s.chemin
                    and o.version = s.fichier_version);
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

revoke all on function public.peut_lire_short(text, text) from public, anon;
revoke all on function public.aimer_short(uuid, boolean) from public, anon;
grant execute on function public.peut_lire_short(text, text) to authenticated;
grant execute on function public.aimer_short(uuid, boolean) to authenticated;

comment on table public.shorts_jaime is
  'D89, D92 : les « j''aime » des Shorts (supporters et membres de clubs). Aucun accès direct : seul le nombre sort.';
