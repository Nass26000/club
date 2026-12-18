-- =====================================================================
-- CLUB XI — 0033 · le joueur choisit sa fiche en arrivant au club (D135)
--
-- Demande de Nassim (18 décembre 2026) : un joueur qui rejoint le club par
-- un lien d'invitation doit tout voir, comme un joueur relié à sa fiche.
-- À la connexion, l'écran « Qui es-tu ? » lui montre les fiches libres de
-- son club ; il choisit la sienne, reliée tout de suite.
--
-- D34 disait : le lien fiche ↔ compte passe par le responsable seul
-- (`rattacher_compte_au_joueur`, 0003, inchangée ici). D135 l'assouplit
-- pour ce seul cas, avec ses bornes :
--   · seulement un compte qui a une adhésion ACTIVE de rôle `joueur` dans le
--     club (un lien d'invitation ne sert qu'une fois, 14 jours au plus) ;
--   · seulement s'il n'a encore AUCUNE fiche dans ce club, et s'il n'en a
--     jamais choisi une (un seul choix : si le responsable délie, c'est lui
--     qui relie ensuite) ;
--   · seulement une fiche sans compte et non archivée ; si l'adhésion est
--     limitée à une équipe, seulement une fiche de cette équipe ;
--   · journalisé (`audit_log`, lu par le responsable).
--
-- Deux fonctions, aux colonnes listées, jamais ouvertes à `anon` :
--   · `fiches_a_choisir()`  : id, club, prénom, nom, postes, numéro ;
--   · `choisir_ma_fiche(id)` : relie, ou refuse avec FICHE_INDISPONIBLE
--     (un seul message : on ne dit pas pourquoi, ni si la fiche existe).
-- Aucune politique RLS n'est changée.
--
-- Non destructive : aucune donnée touchée. Suppose 0002, 0003, 0010 (colonne
-- `archive_le`) et 0028 jouées. TOUT OU RIEN : joué d'un bloc.
-- Retour en arrière : supabase/retours/0033_joueur_choisit_sa_fiche.sql
-- =====================================================================

begin;
set local lock_timeout = '3s';

-- ---------------------------------------------------------------------
-- 1. Les fiches que je peux choisir
-- ---------------------------------------------------------------------
create or replace function public.fiches_a_choisir()
returns table (id uuid, club_id uuid, prenom text, nom text, postes text[], numero integer)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct j.id, j.club_id, j.prenom, j.nom, j.postes, j.numero
  from public.joueurs j
  join public.adhesions a
    on a.club_id = j.club_id
   and a.user_id = (select auth.uid())
   and a.role = 'joueur'
   and a.debut <= current_date
   and (a.fin is null or a.fin >= current_date)
  where j.user_id is null
    and j.archive_le is null
    -- Je n'ai encore aucune fiche dans ce club.
    and not exists (
      select 1 from public.joueurs m
      where m.club_id = j.club_id and m.user_id = (select auth.uid())
    )
    -- Un seul choix, pour de bon : si le responsable a délié une fiche que ce
    -- compte avait choisie, c'est lui qui le reliera désormais (revue 0033).
    and not exists (
      select 1 from public.audit_log l
      where l.club_id = j.club_id
        and l.user_id = (select auth.uid())
        and l.table_cible = 'joueurs'
        and l.details @> '{"fiche_choisie_par_le_joueur": true}'::jsonb
    )
    -- Adhésion limitée à une équipe : seulement les fiches de cette équipe.
    and (
      a.perimetre = 'club'
      or exists (
        select 1 from public.joueurs_equipes r
        where r.joueur_id = j.id
          and r.equipe_id = a.equipe_id
          and r.depuis <= current_date
          and (r.jusqu is null or r.jusqu >= current_date)
      )
    )
  order by j.nom, j.prenom, j.id;
$$;

revoke all on function public.fiches_a_choisir() from public, anon;
grant execute on function public.fiches_a_choisir() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Je choisis la mienne
-- ---------------------------------------------------------------------
create or replace function public.choisir_ma_fiche(p_joueur uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_moi  uuid := (select auth.uid());
  v_club uuid;
begin
  if v_moi is null or p_joueur is null then
    raise exception 'FICHE_INDISPONIBLE' using errcode = '42501';
  end if;

  -- D'abord le droit : la fiche doit être dans la liste que la personne a le
  -- droit de voir (mêmes règles, écrites une seule fois). On ne verrouille
  -- jamais une fiche qu'on n'a pas le droit de choisir.
  select f.club_id into v_club
    from public.fiches_a_choisir() f
   where f.id = p_joueur;
  if v_club is null then
    raise exception 'FICHE_INDISPONIBLE' using errcode = '42501';
  end if;

  -- Puis le verrou : deux personnes ne prennent pas la même fiche en même
  -- temps (la seconde relit la ligne et la trouve prise).
  perform 1
    from public.joueurs j
   where j.id = p_joueur
     and j.user_id is null
     and j.archive_le is null
   for update;
  if not found then
    raise exception 'FICHE_INDISPONIBLE' using errcode = '42501';
  end if;

  update public.joueurs set user_id = v_moi where id = p_joueur;

  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (v_club, v_moi, 'modification', 'joueurs', p_joueur,
          jsonb_build_object('fiche_choisie_par_le_joueur', true));
end;
$$;

revoke all on function public.choisir_ma_fiche(uuid) from public, anon;
grant execute on function public.choisir_ma_fiche(uuid) to authenticated;

commit;

select 'OK : la 0033 est jouée ; le joueur peut choisir sa fiche' as resultat;
