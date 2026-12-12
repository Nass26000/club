-- =====================================================================
-- CLUB XI — 0027 · les quatre corrections de la question 34 (D112)
--
-- Nassim (12 décembre 2026) : « Oui, prépare-les », selon les recommandations.
-- Trois d'entre elles sont ici (la quatrième, la vérification des adresses
-- e-mail, est un réglage de Supabase : docs/VERIFIER-LES-EMAILS.md).
--
--   1. EFFACER UN JOUEUR DÉJÀ ÉVALUÉ. Jusqu'ici la base refusait : une mesure
--      publiée, une vidéo ou un duel bloquaient tout. `effacer_joueur()`
--      efface tout d'un coup, ou rien : ses vidéos, ses mesures (publiées
--      comprises), puis sa fiche, qui emporte ses notes, ses feuilles de match,
--      ses convocations, ses événements et ses places dans les compositions.
--        · Le résultat d'un adversaire de duel lui appartient : il reste, seul
--          le lien vers le joueur effacé part.
--        · Le journal garde QUI a effacé et QUAND, mais plus le contenu des
--          lignes de ce joueur (nom, naissance, représentant légal, mesures) :
--          sans cela, l'effacement aurait laissé une copie de tout.
--        · Son COMPTE reste (adhésion, XI Quête, Santé) : ces données sont à
--          lui, le club ne les voit pas et ne les efface pas.
--        · `apercu_effacement_joueur()` compte ce qui va partir, pour l'écran
--          de confirmation.
--      Responsable du club seulement, comme avant. C'est désormais le SEUL
--      chemin : le droit d'effacer la ligne en direct est retiré, parce qu'il
--      laissait une copie complète de la fiche au journal.
--
--   2. UN CLUB EST VALIDÉ PAR CLUB XI AVANT DE PUBLIER. Publier l'espace
--      supporter (donc aussi montrer ses Shorts aux autres clubs, qui exige
--      un club publié) demande `clubs.valide_le`. Le responsable demande
--      (`demander_validation_club`), un VALIDATEUR décide
--      (`decider_validation_club`).
--        · Les validateurs sont dans la table `validateurs`, que l'application
--          ne peut ni lire ni écrire : on y entre par l'éditeur SQL seulement.
--        · Changer le numéro d'affiliation ou le NOM du club fait tomber la
--          validation ET la publication : c'est ce couple qui a été vérifié, et
--          c'est le nom que les autres clubs lisent à côté des Shorts.
--        · Valider porte sur le nom et le numéro que le validateur a LUS : s'ils
--          ont changé entre-temps, la base refuse.
--        · Un club DÉJÀ publié le reste, et paraît dans la liste du
--          validateur, qui peut le valider ou le retirer.
--
--   3. LE JOURNAL SE GARDE 12 MOIS. Au-delà, il ne se lit plus, et une tâche
--      de nuit l'efface (pg_cron, comme la 0015).
--
-- ORDRE : mettre le CODE en ligne d'abord, jouer ce fichier ensuite. Le nouveau
-- code marche sans la 0027 ; l'ancien, avec elle, perdrait la photo d'un joueur
-- en essayant de l'effacer en direct.
--
-- Rien n'est ouvert à `anon`. Aucune ligne n'est effacée en jouant ce fichier.
-- Retour en arrière : supabase/retours/0027_effacement_validation_journal.sql
-- Suppose 0001 à 0026 jouées (la 0015 n'est pas nécessaire).
-- =====================================================================

-- =====================================================================
-- 1. Effacer un joueur, tout d'un coup
-- =====================================================================

-- `on delete set null` sans préciser la colonne vidait AUSSI `club_id`, qui est
-- obligatoire : tout joueur cité comme adversaire était impossible à effacer.
alter table public.tentatives
  drop constraint if exists tentative_adversaire_du_meme_club;
alter table public.tentatives
  add constraint tentative_adversaire_du_meme_club
    foreign key (club_id, adversaire_id) references public.joueurs (club_id, id)
    on delete set null (adversaire_id);

/*
 * Le gel d'une journée publiée (0007), avec UNE exception : l'effacement d'un
 * joueur. `effacer_joueur()` pose le nom du joueur dans un réglage qui ne vit
 * que le temps de sa transaction ; l'application ne peut pas le poser (aucune
 * fonction exposée ne le fait, et elle n'écrit pas de SQL). L'exception ne
 * laisse passer que trois gestes, pour CE joueur-là :
 *   · effacer une de ses mesures ;
 *   · effacer la vidéo d'une de ses mesures ;
 *   · vider `adversaire_id` quand c'est lui l'adversaire, sans rien changer
 *     d'autre au résultat de l'autre joueur.
 */
create or replace function public.proteger_journee_publiee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_statut text;
  v_journee uuid;
  v_efface text := nullif(current_setting('clubxi.joueur_efface', true), '');
begin
  if v_efface is not null then
    if tg_table_name = 'tentatives' then
      if tg_op = 'DELETE' and old.joueur_id::text = v_efface then
        return old;
      end if;
      if tg_op = 'UPDATE'
         and old.adversaire_id::text = v_efface
         and new.adversaire_id is null
         and (to_jsonb(new) - 'adversaire_id' - 'modifie_le')
             = (to_jsonb(old) - 'adversaire_id' - 'modifie_le') then
        return new;
      end if;
    elsif tg_table_name = 'videos_mesure' and tg_op = 'DELETE' then
      if exists (select 1 from public.tentatives t
                  where t.id = old.tentative_id and t.joueur_id::text = v_efface) then
        return old;
      end if;
    end if;
  end if;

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

-- Ce qui partira, compté pour l'écran de confirmation. Rien si l'on n'est pas
-- responsable du club de ce joueur : on ne dit pas qu'une fiche existe.
create or replace function public.apercu_effacement_joueur(p_joueur uuid)
returns table (
  mesures bigint, mesures_publiees bigint, videos bigint, duels bigint,
  notes bigint, feuilles bigint, evenements bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.tentatives t where t.joueur_id = j.id),
    (select count(*) from public.tentatives t
       join public.ateliers a on a.id = t.atelier_id
       join public.journees_eval e on e.id = a.journee_id
      where t.joueur_id = j.id and e.statut = 'publiee'),
    (select count(*) from public.videos_mesure v
       join public.tentatives t on t.id = v.tentative_id
      where t.joueur_id = j.id),
    (select count(*) from public.tentatives t where t.adversaire_id = j.id),
    (select count(*) from public.notes_joueur n where n.joueur_id = j.id),
    (select count(*) from public.feuille_match f where f.joueur_id = j.id),
    (select count(*) from public.evenements_comportement c where c.joueur_id = j.id)
  from public.joueurs j
  where j.id = p_joueur
    and public.a_role(j.club_id, 'responsable');
$$;

create or replace function public.effacer_joueur(p_joueur uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club    uuid;
  v_mesures uuid[];
  v_videos  uuid[];
begin
  -- Verrou : aucune mesure ne s'ajoute pendant l'effacement.
  select j.club_id into v_club from public.joueurs j where j.id = p_joueur for update;
  if v_club is null or not public.a_role(v_club, 'responsable') then
    raise exception 'FICHE_INCONNUE' using errcode = '42501';
  end if;

  perform set_config('clubxi.joueur_efface', p_joueur::text, true);

  select coalesce(array_agg(t.id), '{}') into v_mesures
    from public.tentatives t where t.joueur_id = p_joueur;
  select coalesce(array_agg(v.id), '{}') into v_videos
    from public.videos_mesure v where v.tentative_id = any (v_mesures);

  -- Les vidéos avant les mesures (elles les retiennent), les mesures avant la fiche.
  delete from public.videos_mesure where id = any (v_videos);
  update public.tentatives set adversaire_id = null where adversaire_id = p_joueur;
  delete from public.tentatives where id = any (v_mesures);
  -- Le reste suit la fiche (cascade) : notes, feuilles de match, convocations,
  -- événements, équipes, places dans les compositions.
  delete from public.joueurs where id = p_joueur;

  perform set_config('clubxi.joueur_efface', '', true);

  -- Le journal : qui et quand restent, la copie des données part. Les lignes
  -- écrites à l'instant par les effacements ci-dessus sont comprises.
  update public.audit_log a
     set details = jsonb_build_object('efface', true)
   where a.club_id = v_club
     and a.action <> 'acces'
     and (
       (a.table_cible = 'joueurs' and a.ligne_id = p_joueur)
       or (a.table_cible = 'videos_mesure' and a.ligne_id = any (v_videos))
       or a.details ->> 'joueur_id' = p_joueur::text
       or a.details -> 'avant' ->> 'joueur_id' = p_joueur::text
       or a.details -> 'apres' ->> 'joueur_id' = p_joueur::text
     );
  -- Son identifiant cité ailleurs (capitaine d'une composition, adversaire d'un
  -- duel) : ces lignes parlent d'autre chose, on ne retire que la mention.
  update public.audit_log a
     set details = replace(a.details::text, p_joueur::text, 'efface')::jsonb
   where a.club_id = v_club
     and position(p_joueur::text in a.details::text) > 0;
end;
$$;

comment on function public.effacer_joueur(uuid) is
  'D112 : efface un joueur et tout ce que le club sait de lui, d''un seul tenant (responsable). Son compte, sa XI Quête et sa Santé restent à lui.';

revoke all on function public.apercu_effacement_joueur(uuid) from public, anon;
revoke all on function public.effacer_joueur(uuid) from public, anon;
grant execute on function public.apercu_effacement_joueur(uuid) to authenticated;
grant execute on function public.effacer_joueur(uuid) to authenticated;

-- Un seul chemin : effacer la ligne en direct laisserait une copie complète de
-- la fiche dans le journal.
drop policy if exists "joueur_suppression_par_le_responsable" on public.joueurs;
revoke delete on table public.joueurs from authenticated;

-- =====================================================================
-- 2. Un club est validé avant de publier
-- =====================================================================

-- Pas de `club_id` : ce n'est pas une donnée d'un club, c'est la liste des
-- personnes de CLUB XI. Aucun droit et aucune règle : l'application ne peut ni
-- la lire ni l'écrire. On y entre par l'éditeur SQL de Supabase.
create table if not exists public.validateurs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  cree_le timestamptz not null default now()
);

comment on table public.validateurs is
  'D112 : les comptes qui valident un club avant sa publication. Fermée à l''application ; remplie par l''éditeur SQL seulement.';

alter table public.validateurs enable row level security;
revoke all on table public.validateurs from public, anon, authenticated;

alter table public.clubs
  add column if not exists validation_demandee_le timestamptz;
alter table public.clubs
  add column if not exists valide_le timestamptz;

comment on column public.clubs.validation_demandee_le is
  'D112 : le responsable a demandé la validation. Écrit par demander_validation_club() seulement.';
comment on column public.clubs.valide_le is
  'D112 : club validé par CLUB XI ; null = ne peut pas publier. Écrit par decider_validation_club() seulement.';
-- Aucun droit d'écriture direct sur ces deux colonnes, exprès.

create or replace function public.est_validateur()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.validateurs where user_id = (select auth.uid()));
$$;

create or replace function public.demander_validation_club(p_club uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_club is null or not public.a_role(p_club, 'responsable') then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  if not exists (select 1 from public.clubs where id = p_club and numero_affiliation is not null) then
    raise exception 'supporter_sans_affiliation' using errcode = '42501';
  end if;
  update public.clubs
     set validation_demandee_le = now()
   where id = p_club and validation_demandee_le is null and valide_le is null;
end;
$$;

-- Les clubs qui attendent, puis ceux qui sont publiés ou validés. Au validateur
-- seul : les noms et adresses de TOUS les responsables en cours servent à savoir
-- qui est derrière la demande (un seul, choisi ici, pourrait cacher les autres).
-- La plus ancienne demande d'abord, sans limite : des dizaines de faux clubs ne
-- doivent pas pousser les vraies demandes hors de la liste.
create or replace function public.clubs_a_valider()
returns table (
  id uuid, nom text, ville text, numero_affiliation text,
  responsables text,
  demandee_le timestamptz, valide_le timestamptz, publie_le timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.nom, c.ville, c.numero_affiliation,
         r.liste,
         c.validation_demandee_le, c.valide_le, c.supporter_publie_le
    from public.clubs c
    left join lateral (
      select string_agg(concat_ws(' · ', nullif(p.nom, ''), u.email::text), ' ; ' order by a.debut, a.id) as liste
        from public.adhesions a
        join auth.users u on u.id = a.user_id
        left join public.profiles p on p.id = a.user_id
       where a.club_id = c.id and a.role = 'responsable'
         and a.debut <= current_date and (a.fin is null or a.fin >= current_date)
    ) r on true
   where (select public.est_validateur())
     and (c.validation_demandee_le is not null
          or c.valide_le is not null
          or c.supporter_publie_le is not null)
   order by (c.valide_le is null and c.validation_demandee_le is not null) desc,
            (c.valide_le is null) desc,
            c.validation_demandee_le nulls last, c.nom;
$$;

-- Valider, ou refuser. Refuser retire aussi la publication. Pour valider, on
-- redonne le nom et le numéro LUS à l'écran : le responsable a pu les changer
-- pendant la vérification.
create or replace function public.decider_validation_club(
  p_club uuid, p_valide boolean, p_nom text default null, p_numero text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fiche record;
begin
  if p_club is null or p_valide is null or not public.est_validateur() then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  select c.nom, c.numero_affiliation into v_fiche
    from public.clubs c where c.id = p_club for update;
  if p_valide then
    if v_fiche.numero_affiliation is null then
      raise exception 'supporter_sans_affiliation' using errcode = '42501';
    end if;
    if v_fiche.nom is distinct from p_nom or v_fiche.numero_affiliation is distinct from p_numero then
      raise exception 'supporter_club_modifie' using errcode = '42501';
    end if;
    update public.clubs set valide_le = now() where id = p_club and valide_le is null;
  else
    update public.clubs
       set valide_le = null, validation_demandee_le = null, supporter_publie_le = null
     where id = p_club;
  end if;
end;
$$;

revoke all on function public.est_validateur() from public, anon;
revoke all on function public.demander_validation_club(uuid) from public, anon;
revoke all on function public.clubs_a_valider() from public, anon;
revoke all on function public.decider_validation_club(uuid, boolean, text, text) from public, anon;
grant execute on function public.est_validateur() to authenticated;
grant execute on function public.demander_validation_club(uuid) to authenticated;
grant execute on function public.clubs_a_valider() to authenticated;
grant execute on function public.decider_validation_club(uuid, boolean, text, text) to authenticated;

-- Le numéro ou le nom vérifié change : la validation et la publication tombent.
create or replace function public.oublier_validation_club()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.numero_affiliation is distinct from old.numero_affiliation
     or new.nom is distinct from old.nom then
    new.valide_le := null;
    new.validation_demandee_le := null;
    new.supporter_publie_le := null;
  end if;
  return new;
end;
$$;

revoke all on function public.oublier_validation_club() from public, anon, authenticated;

drop trigger if exists oublier_validation_club on public.clubs;
create trigger oublier_validation_club before update of numero_affiliation, nom on public.clubs
  for each row execute function public.oublier_validation_club();

-- La 0017, avec la validation en plus.
create or replace function public.publier_espace_supporter(p_club uuid, p_publie boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fiche record;
begin
  if p_club is null or p_publie is null or not public.a_role(p_club, 'responsable') then
    raise exception 'supporter_refuse' using errcode = '42501';
  end if;
  -- Verrou : la validation ne se retire pas pendant qu'on publie.
  select numero_affiliation, valide_le, supporter_publie_le into v_fiche
    from public.clubs where id = p_club for update;
  if p_publie then
    -- Déjà publié : rien à refaire (un club publié avant la 0027 le reste).
    if v_fiche.supporter_publie_le is not null then
      return;
    end if;
    if v_fiche.numero_affiliation is null then
      raise exception 'supporter_sans_affiliation' using errcode = '42501';
    end if;
    if v_fiche.valide_le is null then
      raise exception 'supporter_club_non_valide' using errcode = '42501';
    end if;
    update public.clubs set supporter_publie_le = now() where id = p_club;
  elsif v_fiche.supporter_publie_le is not null then
    update public.clubs set supporter_publie_le = null where id = p_club;
  end if;
end;
$$;

revoke all on function public.publier_espace_supporter(uuid, boolean) from public, anon;
grant execute on function public.publier_espace_supporter(uuid, boolean) to authenticated;

-- =====================================================================
-- 3. Le journal se garde 12 mois
-- =====================================================================

-- Au-delà de 12 mois, plus rien ne se lit, même avant l'effacement de la nuit.
drop policy if exists "audit_lecture_par_le_responsable" on public.audit_log;
create policy "audit_lecture_par_le_responsable"
  on public.audit_log for select to authenticated
  using (
    club_id is not null
    and horodatage >= now() - interval '12 months'
    and public.a_role(club_id, 'responsable')
  );

create or replace function public.journal_menage()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.audit_log where horodatage < now() - interval '12 months';
$$;

-- Personne ne l'appelle depuis l'application : seule la tâche de nuit.
revoke all on function public.journal_menage() from public, anon, authenticated;

-- 3 h 27, heure du serveur : dix minutes après le ménage de la Santé (0015).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('journal-menage', '27 3 * * *', 'select public.journal_menage()');
  else
    raise warning 'pg_cron absent : le ménage de nuit du journal (journal_menage) n''est PAS planifié.';
  end if;
exception when others then
  -- Ne pas annuler toute la migration pour la tâche de nuit : on le signale,
  -- et la vérification d'après-migration le rattrape.
  raise warning 'Tâche de nuit journal-menage NON planifiée : %', sqlerrm;
end;
$$;
