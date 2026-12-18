-- =====================================================================
-- CLUB XI — retour en arrière de la 0035 (un seul fil de Shorts, D138)
--
-- Remet les règles de la 0023 (deux onglets), le défaut 'club', et remet en
-- 'club' EXACTEMENT les vidéos que la 0035 a passées en 'tous' (celles que
-- le journal marque `decision: D138`), si elles n'ont pas bougé depuis.
-- Aucune ligne effacée. À jouer D'UN BLOC. Ce fichier n'est PAS une migration.
-- =====================================================================

begin;
set local lock_timeout = '3s';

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
revoke all on function public.peut_voir_short(uuid, text) from public, anon, authenticated;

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
revoke all on function public.shorts_de_mon_club(uuid) from public, anon;
grant execute on function public.shorts_de_mon_club(uuid) to authenticated;

alter table public.shorts alter column destination set default 'club';

comment on column public.shorts.destination is
  'D99 : ''club'' (onglet Club : membres et supporters du club) ou ''tous'' (onglet Shorts : clubs publiés, D92). Jamais les deux.';

-- Les vidéos déplacées par la 0035, et pas déplacées à nouveau depuis.
with marquees as (
  select a.ligne_id, max(a.horodatage) as quand
    from public.audit_log a
   where a.table_cible = 'shorts'
     and a.details @> '{"decision": "D138", "avant": "club"}'
   group by a.ligne_id
),
remises as (
  update public.shorts s
     set destination = 'club'
    from marquees m
   where s.id = m.ligne_id
     and s.destination = 'tous'
     and not exists (select 1 from public.audit_log b
                      where b.table_cible = 'shorts'
                        and b.ligne_id = s.id
                        and b.details ? 'destination'
                        and b.horodatage > m.quand)
  returning s.id, s.club_id
)
insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
select r.club_id, null, 'modification', 'shorts', r.id,
       jsonb_build_object('destination', 'club', 'avant', 'tous', 'decision', 'retour D138')
  from remises r;

commit;

select 'OK : la 0035 est retirée' as resultat;
