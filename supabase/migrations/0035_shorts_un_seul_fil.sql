-- =====================================================================
-- CLUB XI — 0035 · Shorts : un seul fil, toutes les vidéos à tous les clubs (D138)
--
-- Demande de Nassim (18 décembre 2026) : plus d'onglet « Club » et d'onglet
-- « Shorts » ; un seul écran où défilent toutes les vidéos, et chaque vidéo
-- est vue par tous les clubs (plus de choix à la publication).
--
-- 1. `peut_voir_short(club, 'tous')` : la règle du club (membre du club, de
--    tout âge, ou supporter du club publié) OU la règle de tous les clubs
--    (club publié, et `peut_voir_les_shorts()` : supporter, staff, joueur de
--    15 ans et plus). Les membres gardent ainsi leurs propres vidéos, même
--    sous 15 ans ou club non publié. Lecture du fichier (`peut_lire_short`),
--    J'aime (`aimer_short`) et `supporter_shorts` passent par cette règle.
-- 2. `shorts_de_mon_club` rend toutes les vidéos en ligne du club, quel que
--    soit leur ancien onglet (mêmes colonnes, mêmes conditions de lecture).
-- 3. `shorts.destination` vaut 'tous' par défaut ; les vidéos en 'club'
--    passent en 'tous', chacune journalisée (`decision: D138`, `avant: club`),
--    ce qui permet au retour de les remettre exactement.
--
-- Inchangé : seul le responsable publie (case d'accord) ; un club non publié
-- ne sort pas de chez lui ; les moins de 15 ans ne voient pas les autres
-- clubs (D92) ; jamais qui a aimé ; rien n'est ouvert à `anon` ; les mêmes
-- colonnes listées sortent du club (D92).
--
-- Non destructive : aucune ligne effacée, colonne gardée. Suppose 0023 jouée.
-- TOUT OU RIEN. Retour : supabase/retours/0035_shorts_un_seul_fil.sql
-- =====================================================================

begin;
set local lock_timeout = '3s';

-- 1. Qui voit un Short en ligne -----------------------------------------
create or replace function public.peut_voir_short(p_club uuid, p_destination text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_destination not in ('club', 'tous') then false
    else
      -- La règle du club, pour les deux : membre du club, ou supporter du club publié.
      public.est_membre(p_club)
      or exists (select 1
                   from public.clubs c
                   join public.supporters sp on sp.club_id = c.id
                  where c.id = p_club
                    and c.supporter_publie_le is not null
                    and sp.user_id = (select auth.uid()))
      -- Plus, pour une vidéo de tous les clubs : le fil des clubs publiés (D92).
      or (p_destination = 'tous'
          and exists (select 1 from public.clubs c
                       where c.id = p_club and c.supporter_publie_le is not null)
          and public.peut_voir_les_shorts())
  end;
$$;
revoke all on function public.peut_voir_short(uuid, text) from public, anon, authenticated;

-- 2. Toutes les vidéos du club, sur un seul fil ----------------------------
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
     -- La règle du club : elle vaut pour les deux destinations.
     and (select public.peut_voir_short(p_club, 'club'))
     -- Le fichier vérifié est toujours là (pas effacé, pas remplacé).
     and exists (select 1 from storage.objects o
                  where o.bucket_id = 'shorts-club' and o.name = s.chemin
                    and o.version = s.fichier_version)
   order by s.en_ligne_le desc
   limit 50;
$$;
revoke all on function public.shorts_de_mon_club(uuid) from public, anon;
grant execute on function public.shorts_de_mon_club(uuid) to authenticated;

-- 3. Toutes les vidéos à tous les clubs -----------------------------------
alter table public.shorts alter column destination set default 'tous';

comment on column public.shorts.destination is
  'D138 : ''tous'' (un seul fil, vu par tous les clubs publiés) ; ''club'' ne vient plus de l''application, gardé pour le retour en arrière.';

with deplaces as (
  update public.shorts
     set destination = 'tous'
   where destination = 'club'
  returning id, club_id
)
insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
select d.club_id, null, 'modification', 'shorts', d.id,
       jsonb_build_object('destination', 'tous', 'avant', 'club', 'decision', 'D138')
  from deplaces d;

commit;

select 'OK : la 0035 est jouée ; les Shorts sont sur un seul fil, pour tous les clubs' as resultat;
