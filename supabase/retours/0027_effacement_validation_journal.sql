-- =====================================================================
-- CLUB XI — retour en arrière de la 0027 (D112)
--
-- SQL exact, à jouer D'UN BLOC (éditeur SQL de Supabase), seulement si l'on
-- veut défaire la 0027. Ce qui est déjà effacé (un joueur, le journal de plus
-- de 12 mois) ne revient pas. La liste des validateurs et les dates de
-- validation sont oubliées ; les clubs publiés le restent.
--
-- Corps recopiés à l'identique (vérifié par tests/unit/migration-0027.test.ts) :
--   · `proteger_journee_publiee` : 0007 ;
--   · `publier_espace_supporter` : 0017.
-- La correction de la clé `tentative_adversaire_du_meme_club` reste : l'ancienne
-- était un défaut, et la remettre bloquerait à nouveau les suppressions.
-- Ce fichier n'est PAS une migration : il n'est pas dans `migrations/`.
-- =====================================================================

begin;

-- 1. Effacer un joueur
drop function if exists public.effacer_joueur(uuid);
drop function if exists public.apercu_effacement_joueur(uuid);
grant delete on table public.joueurs to authenticated;
drop policy if exists "joueur_suppression_par_le_responsable" on public.joueurs;
create policy "joueur_suppression_par_le_responsable"
  on public.joueurs for delete to authenticated
  using (public.a_role(club_id, 'responsable'));

create or replace function public.proteger_journee_publiee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_statut text;
  v_journee uuid;
begin
  if tg_table_name = 'tentatives' then
    select a.journee_id into v_journee
      from public.ateliers a
      where a.id = coalesce(new.atelier_id, old.atelier_id);
  elsif tg_table_name = 'videos_mesure' then
    select a.journee_id into v_journee
      from public.tentatives t
      join public.ateliers a on a.id = t.atelier_id
      where t.id = coalesce(new.tentative_id, old.tentative_id);
  else
    v_journee := coalesce(new.journee_id, old.journee_id);
  end if;

  select j.statut into v_statut from public.journees_eval j where j.id = v_journee;

  /*
   * `v_statut is null` compte comme un refus, et ce n'est pas de la prudence
   * décorative : quand une cascade supprime l'atelier ou la journée, le parent
   * est déjà parti quand le déclencheur cherche le statut. Il trouvait NULL,
   * le test échouait, et des résultats PUBLIÉS disparaissaient sans un mot.
   * Un garde-fou qui s'ouvre quand il ne sait pas ne garde rien.
   */
  if v_statut is null or v_statut = 'publiee' then
    raise exception 'JOURNEE_PUBLIEE'
      using hint = 'Cette journée est publiée. Dépubliez-la avant de corriger.';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.proteger_journee_publiee() from public, anon, authenticated;

-- 2. La validation des clubs
create or replace function public.publier_espace_supporter(p_club uuid, p_publie boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_club is null or p_publie is null or not public.a_role(p_club, 'responsable') then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  -- Contre les faux clubs : on ne publie qu'un club qui porte son numéro
  -- d'affiliation (fiche du club, Paramètres).
  if p_publie and not exists (
    select 1 from public.clubs where id = p_club and numero_affiliation is not null
  ) then
    raise exception 'supporter_sans_affiliation' using errcode = '42501';
  end if;
  update public.clubs
     set supporter_publie_le = case when p_publie then coalesce(supporter_publie_le, now()) end
   where id = p_club
     and supporter_publie_le is distinct from
         (case when p_publie then coalesce(supporter_publie_le, now()) end);
end;
$$;

revoke all on function public.publier_espace_supporter(uuid, boolean) from public, anon;
grant execute on function public.publier_espace_supporter(uuid, boolean) to authenticated;

drop trigger if exists oublier_validation_club on public.clubs;
drop function if exists public.oublier_validation_club();
drop function if exists public.decider_validation_club(uuid, boolean, text, text);
drop function if exists public.clubs_a_valider();
drop function if exists public.demander_validation_club(uuid);
drop function if exists public.est_validateur();
alter table public.clubs
  drop column if exists valide_le,
  drop column if exists validation_demandee_le;
drop table if exists public.validateurs;

-- 3. Le journal
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('journal-menage');
  end if;
exception when others then
  raise warning 'Tâche de nuit journal-menage non retirée : %', sqlerrm;
end;
$$;
drop function if exists public.journal_menage();
drop policy if exists "audit_lecture_par_le_responsable" on public.audit_log;
create policy "audit_lecture_par_le_responsable"
  on public.audit_log for select to authenticated
  using (club_id is not null and public.a_role(club_id, 'responsable'));

commit;
