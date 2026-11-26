-- CLUB XI — Palier 3 — fiches joueurs
--
-- Spécification : docs/specs/palier-3.md
-- Suppose la migration 0002_club_et_roles.sql déjà jouée.
--
-- C'est ici que T03 devient entier : « un joueur ne peut pas ouvrir les données
-- d'un autre » (PRD §3). Le palier 2 n'en posait que la fondation, faute de
-- fiches à protéger.
--
-- C'est ici aussi qu'arrive le journal des ACCÈS. Le palier 2 ne journalisait
-- que les modifications : il n'y avait rien à consulter.
--
-- Deux principes, appris de la relecture de sécurité :
--   · le lien entre une fiche et un COMPTE ne se pose pas par un `update`
--     ordinaire. C'est lui qui donne le droit de lire la fiche : il passe par
--     une fonction qui vérifie que le compte est membre du club ;
--   · on ne rattache à une équipe qu'une fiche qu'on a DÉJÀ le droit de voir.
--     Sans cela, rattacher la fiche d'autrui à sa propre équipe suffisait à
--     se donner le droit de la lire.

-- ===========================================================================
-- 1. Tables
-- ===========================================================================

create table if not exists public.joueurs (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  -- Facultatif : une fiche existe bien avant que la personne ait un compte,
  -- et lui survit si elle supprime le sien. Ce lien n'est JAMAIS écrit
  -- directement depuis le navigateur : voir `rattacher_compte_au_joueur()`.
  user_id     uuid references public.profiles (id) on delete set null,

  prenom      text not null check (char_length(btrim(prenom)) between 1 and 60),
  nom         text not null check (char_length(btrim(nom)) between 1 and 60),
  date_naissance date not null check (date_naissance >= date '1900-01-01'),

  -- `coalesce` indispensable : `array_length('{}', 1)` rend NULL, et un `check`
  -- qui vaut NULL passe. Sans lui, un tableau de postes VIDE serait accepté.
  postes      text[] not null
                check (coalesce(array_length(postes, 1), 0) between 1 and 4)
                check (postes <@ array['gardien', 'defenseur', 'milieu', 'attaquant']),
  pied_fort   text not null check (pied_fort in ('droit', 'gauche', 'les_deux')),
  numero      integer check (numero is null or numero between 1 and 99),

  -- RGPD (TRD §9) : un consentement se garde AVEC SA DATE, sinon il ne prouve
  -- rien. Null = pas donné.
  consentement_donnees_le      timestamptz,
  -- Celui-ci n'appartient qu'au joueur : seule `enregistrer_consentement()`
  -- l'écrit, et seulement pour le titulaire de la fiche. Un consentement au
  -- partage coché par le club ne prouverait rien (XI-02).
  consentement_partage_le      timestamptz,

  -- Joueur mineur (PRD §2) : représentant légal et date de son consentement.
  -- `btrim` : une chaîne vide ne doit pas passer pour un représentant renseigné,
  -- sinon l'alerte orange de la fiche disparaîtrait sans que personne ne soit
  -- identifié.
  representant_legal_nom       text
    check (representant_legal_nom is null
           or char_length(btrim(representant_legal_nom)) between 1 and 120),
  representant_legal_contact   text
    check (representant_legal_contact is null
           or char_length(btrim(representant_legal_contact)) between 1 and 180),
  consentement_representant_le timestamptz,

  cree_le     timestamptz not null default now(),
  modifie_le  timestamptz not null default now(),

  -- Un consentement parental daté sans représentant identifié ne vaut rien.
  constraint consentement_representant_complet check (
    consentement_representant_le is null
    or (representant_legal_nom is not null and representant_legal_contact is not null)
  ),

  -- Nécessaire pour que `joueurs_equipes` vise (club_id, joueur_id).
  constraint joueur_unique_dans_son_club unique (club_id, id)
);

comment on table public.joueurs is
  'Fiche d''un joueur. user_id est facultatif : la fiche précède le compte et lui survit. Il ne s''écrit que par rattacher_compte_au_joueur().';

-- Un même compte ne tient pas deux fiches dans le même club.
create unique index if not exists joueur_un_compte_par_club
  on public.joueurs (club_id, user_id)
  where user_id is not null;

create index if not exists joueur_par_club on public.joueurs (club_id);
create index if not exists joueur_par_compte on public.joueurs (user_id);

-- --- rattachement aux équipes ---------------------------------------------
-- Une table à part, et non une colonne : un joueur peut tenir la réserve ET
-- dépanner en seniors la même saison (TRD §3, `joueurs_equipes`).
create table if not exists public.joueurs_equipes (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  joueur_id  uuid not null,
  equipe_id  uuid not null,
  depuis     date not null default current_date,
  jusqu      date,
  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now(),

  constraint rattachement_dates_dans_l_ordre check (jusqu is null or jusqu >= depuis),

  constraint rattachement_joueur_du_meme_club
    foreign key (club_id, joueur_id) references public.joueurs (club_id, id)
    on delete cascade,
  -- `restrict` comme au palier 2 : supprimer une équipe ne doit pas détacher
  -- des joueurs en silence. L'écran détache d'abord et le dit.
  constraint rattachement_equipe_du_meme_club
    foreign key (club_id, equipe_id) references public.equipes (club_id, id)
    on delete restrict
);

-- L'index sert les lectures de `voit_le_joueur`, qui filtrent sur les dates.
create index if not exists rattachement_par_joueur
  on public.joueurs_equipes (joueur_id, depuis, jusqu);
create index if not exists rattachement_par_equipe on public.joueurs_equipes (equipe_id);

-- ===========================================================================
-- 2. Intendance et contrôles de saisie
-- ===========================================================================

-- Trois contrôles que `check` ne peut pas faire : ils ont besoin de la date du
-- jour (qui n'est pas immuable) ou d'une sous-requête.
create or replace function public.verifier_fiche_joueur()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.date_naissance >= current_date then
    raise exception 'DATE_DE_NAISSANCE_DANS_LE_FUTUR'
      using hint = 'Vérifiez la date saisie.';
  end if;
  if new.date_naissance < current_date - interval '100 years' then
    raise exception 'DATE_DE_NAISSANCE_TROP_ANCIENNE'
      using hint = 'Vérifiez la date saisie.';
  end if;

  -- Postes : on enlève les doublons et on remet l'ordre du terrain, pour que
  -- « milieu, milieu » ne compte pas pour deux et que l'affichage soit stable.
  new.postes := array(
    select p
    from unnest(array['gardien', 'defenseur', 'milieu', 'attaquant']) as p
    where p = any (new.postes)
  );

  if new.consentement_donnees_le > now()
     or new.consentement_partage_le > now()
     or new.consentement_representant_le > now() then
    raise exception 'CONSENTEMENT_DATE_DANS_LE_FUTUR'
      using hint = 'Un consentement ne peut pas être daté du futur.';
  end if;

  return new;
end;
$$;

revoke all on function public.verifier_fiche_joueur() from public, anon, authenticated;

drop trigger if exists verifier_date_naissance on public.joueurs;
drop trigger if exists verifier_fiche_joueur on public.joueurs;
create trigger verifier_fiche_joueur
  before insert or update on public.joueurs
  for each row execute function public.verifier_fiche_joueur();

-- Un joueur n'est pas rattaché deux fois à la même équipe EN MÊME TEMPS.
-- Un index unique partiel ne sait pas l'exprimer (`current_date` n'est pas
-- immuable dans un prédicat, et deux périodes bornées peuvent se chevaucher) :
-- il faut comparer les périodes.
create or replace function public.verifier_rattachement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.joueurs_equipes autre
    where autre.joueur_id = new.joueur_id
      and autre.equipe_id = new.equipe_id
      and autre.id <> new.id
      and daterange(autre.depuis, autre.jusqu, '[]')
          && daterange(new.depuis, new.jusqu, '[]')
  ) then
    raise exception 'RATTACHEMENT_EN_DOUBLE'
      using hint = 'Ce joueur est déjà rattaché à cette équipe sur cette période.';
  end if;
  return new;
end;
$$;

revoke all on function public.verifier_rattachement() from public, anon, authenticated;

drop trigger if exists verifier_rattachement on public.joueurs_equipes;
create trigger verifier_rattachement
  before insert or update on public.joueurs_equipes
  for each row execute function public.verifier_rattachement();

-- `modifie_le` et journal des modifications : les mêmes fonctions qu'au palier 2.
do $$
declare
  t text;
begin
  foreach t in array array['joueurs', 'joueurs_equipes']
  loop
    execute format('drop trigger if exists marquer_modification on public.%I', t);
    execute format(
      'create trigger marquer_modification before update on public.%I
         for each row execute function public.marquer_modification()', t);

    execute format('drop trigger if exists journaliser on public.%I', t);
    execute format(
      'create trigger journaliser after insert or update or delete on public.%I
         for each row execute function public.journaliser()', t);
  end loop;
end;
$$;

-- ===========================================================================
-- 3. Qui voit quoi, qui modifie quoi (matrice du PRD §2)
-- ===========================================================================

/*
 * « Voir fiches joueurs » : Responsable = toutes · Entraîneur = ses équipes ·
 * Joueur = la sienne.
 *
 * Deux détails qui comptent, et qui ont manqué à la première version :
 *   · le titulaire doit être MEMBRE ACTIF du club. Sans cela, quelqu'un dont
 *     l'adhésion est terminée gardait l'accès à vie ;
 *   · un rattachement d'équipe ne compte que s'il est EN COURS, avec les mêmes
 *     bornes de dates que les adhésions du palier 2.
 */
create or replace function public.voit_le_joueur(p_joueur uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.joueurs j
    where j.id = p_joueur
      and (
        -- lui-même, tant qu'il est membre du club
        (j.user_id = (select auth.uid()) and public.est_membre(j.club_id))
        -- responsable de son club
        or public.a_role(j.club_id, 'responsable')
        -- entraîneur d'une des équipes où il est rattaché aujourd'hui
        or exists (
          select 1
          from public.joueurs_equipes je
          where je.joueur_id = j.id
            and je.depuis <= current_date
            and (je.jusqu is null or je.jusqu >= current_date)
            and public.entraine_equipe(je.equipe_id)
        )
      )
  );
$$;

-- « Créer / modifier fiches joueurs » : Responsable = oui · Entraîneur = ses
-- équipes · Joueur = NON. Un joueur ne corrige pas sa propre fiche.
create or replace function public.modifie_le_joueur(p_joueur uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.joueurs j
    where j.id = p_joueur
      and (
        public.a_role(j.club_id, 'responsable')
        or exists (
          select 1
          from public.joueurs_equipes je
          where je.joueur_id = j.id
            and je.depuis <= current_date
            and (je.jusqu is null or je.jusqu >= current_date)
            and public.entraine_equipe(je.equipe_id)
        )
      )
  );
$$;

revoke all on function public.voit_le_joueur(uuid) from public, anon;
revoke all on function public.modifie_le_joueur(uuid) from public, anon;
grant execute on function public.voit_le_joueur(uuid) to authenticated;
grant execute on function public.modifie_le_joueur(uuid) to authenticated;

-- ===========================================================================
-- 4. Écritures qui demandent plus qu'une politique
-- ===========================================================================

/*
 * Créer une fiche et la rattacher à une équipe : indivisible.
 *
 * Une politique d'insertion ne peut juger que du club et du rôle, puisque la
 * fiche n'existe pas encore. Un entraîneur créait donc des fiches qu'il ne
 * pouvait ensuite ni voir, ni rattacher, ni supprimer — et `insert … returning`
 * lui rendait une erreur alors que la ligne était écrite : un clic de plus, une
 * fiche orpheline de plus.
 *
 * Ici, un entraîneur doit désigner une équipe qu'il entraîne. Il voit donc
 * toujours ce qu'il vient de créer.
 */
create or replace function public.creer_joueur(
  p_club          uuid,
  p_prenom        text,
  p_nom           text,
  p_date_naissance date,
  p_postes        text[],
  p_pied_fort     text,
  p_numero        integer default null,
  p_equipe        uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'CONNEXION_REQUISE' using errcode = '42501';
  end if;

  if not (
    public.a_role(p_club, 'responsable') or public.a_role(p_club, 'entraineur')
  ) then
    raise exception 'DROIT_REFUSE' using errcode = '42501';
  end if;

  -- Un entraîneur ne crée que dans l'une de SES équipes.
  if not public.a_role(p_club, 'responsable') then
    if p_equipe is null or not public.entraine_equipe(p_equipe) then
      raise exception 'EQUIPE_HORS_DE_VOS_EQUIPES' using errcode = '42501';
    end if;
  end if;

  insert into public.joueurs (club_id, prenom, nom, date_naissance, postes, pied_fort, numero)
  values (p_club, btrim(p_prenom), btrim(p_nom), p_date_naissance, p_postes, p_pied_fort, p_numero)
  returning id into v_id;

  if p_equipe is not null then
    insert into public.joueurs_equipes (club_id, joueur_id, equipe_id)
    values (p_club, v_id, p_equipe);
  end if;

  return v_id;
end;
$$;

/*
 * Lier une fiche à un COMPTE. Ce lien donne le droit de lire la fiche : il ne
 * peut donc pas être un `update` ordinaire.
 *
 * Deux abus fermés ici :
 *   · un membre du staff s'inscrivait comme titulaire d'une fiche et la lisait
 *     ensuite à vie, y compris après la fin de son adhésion — en expulsant au
 *     passage le vrai joueur de sa propre fiche ;
 *   · un responsable ouvrait une fiche à un compte étranger au club, sans
 *     invitation ni consentement.
 *
 * `p_compte` à NULL détache le compte de la fiche.
 */
create or replace function public.rattacher_compte_au_joueur(p_joueur uuid, p_compte uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club   uuid;
  v_actuel uuid;
begin
  select j.club_id, j.user_id into v_club, v_actuel
    from public.joueurs j where j.id = p_joueur;

  -- Même message dans les deux cas : on ne dit pas qu'une fiche existe.
  if v_club is null or not public.a_role(v_club, 'responsable') then
    raise exception 'FICHE_INCONNUE' using errcode = '42501';
  end if;

  if p_compte is null then
    update public.joueurs set user_id = null where id = p_joueur;
    return;
  end if;

  if not public.est_membre_du_club(v_club, p_compte) then
    raise exception 'COMPTE_PAS_MEMBRE_DU_CLUB' using errcode = '42501';
  end if;

  if v_actuel is not null and v_actuel <> p_compte then
    raise exception 'FICHE_DEJA_RATTACHEE' using errcode = '42501';
  end if;

  update public.joueurs set user_id = p_compte where id = p_joueur;
end;
$$;

/*
 * Le consentement au partage de sa carte de résultats appartient au JOUEUR
 * (PRD §2 : « La sienne, s'il y consent »). Le club ne peut pas le cocher à sa
 * place : un consentement donné par quelqu'un d'autre ne prouve rien.
 *
 * Fenêtre volontairement étroite : une seule colonne, et seulement pour le
 * titulaire de la fiche. Ce n'est pas rouvrir « le joueur modifie sa fiche ».
 */
create or replace function public.enregistrer_consentement(p_joueur uuid, p_partage boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.joueurs
     set consentement_partage_le = case when p_partage then now() else null end
   where id = p_joueur
     and user_id = (select auth.uid());
end;
$$;

revoke all on function public.creer_joueur(uuid, text, text, date, text[], text, integer, uuid)
  from public, anon;
revoke all on function public.rattacher_compte_au_joueur(uuid, uuid) from public, anon;
revoke all on function public.enregistrer_consentement(uuid, boolean) from public, anon;

grant execute on function public.creer_joueur(uuid, text, text, date, text[], text, integer, uuid)
  to authenticated;
grant execute on function public.rattacher_compte_au_joueur(uuid, uuid) to authenticated;
grant execute on function public.enregistrer_consentement(uuid, boolean) to authenticated;

-- ===========================================================================
-- 5. Journal des ACCÈS (PRD §3, transverse)
-- ===========================================================================

-- Écrit une ligne `acces`. Elle vérifie ELLE-MÊME le droit de voir la ligne :
-- sans cela, être `authenticated` suffirait à écrire ce qu'on veut dans le
-- journal, puisque aucun rôle du navigateur n'a le droit d'y insérer.
--
-- Deux silences volontaires :
--   · on ne journalise pas quelqu'un qui lit SA PROPRE fiche ;
--   · on ne réécrit pas la même ligne deux fois en dix minutes, sinon un
--     rafraîchissement d'écran noierait le journal.
create or replace function public.journaliser_acces(p_table text, p_ligne uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_club uuid;
  v_titulaire uuid;
begin
  if v_user is null or p_ligne is null then
    return;
  end if;

  -- Une seule table journalisable pour l'instant ; les vidéos arrivent au
  -- palier 5. On refuse tout le reste au lieu de l'accepter en silence.
  if p_table <> 'joueurs' then
    return;
  end if;

  if not public.voit_le_joueur(p_ligne) then
    return;
  end if;

  select j.club_id, j.user_id into v_club, v_titulaire
    from public.joueurs j where j.id = p_ligne;

  if v_club is null or v_titulaire = v_user then
    return;
  end if;

  if exists (
    select 1
    from public.audit_log a
    where a.action = 'acces'
      and a.table_cible = p_table
      and a.ligne_id = p_ligne
      and a.user_id = v_user
      and a.horodatage > now() - interval '10 minutes'
  ) then
    return;
  end if;

  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (v_club, v_user, 'acces', p_table, p_ligne, jsonb_build_object('consultation', true));
end;
$$;

comment on function public.journaliser_acces(text, uuid) is
  'Journalise la consultation d''une fiche par QUELQU''UN D''AUTRE. Vérifie le droit de voir avant d''écrire, et ne répète pas la même ligne avant dix minutes.';

revoke all on function public.journaliser_acces(text, uuid) from public, anon;
grant execute on function public.journaliser_acces(text, uuid) to authenticated;

-- Sans cet index, la vérification « déjà journalisé ? » parcourt tout le
-- journal à chaque fiche ouverte, et le journal ne fait que grossir.
create index if not exists audit_acces_par_ligne
  on public.audit_log (table_cible, ligne_id, user_id, horodatage desc)
  where action = 'acces';

-- ===========================================================================
-- 6. Permissions : rien par défaut, puis le strict nécessaire
-- ===========================================================================

alter table public.joueurs         enable row level security;
alter table public.joueurs_equipes enable row level security;

revoke all on table public.joueurs         from public, anon, authenticated;
revoke all on table public.joueurs_equipes from public, anon, authenticated;

grant select, delete on table public.joueurs to authenticated;

-- Ni `user_id` (c'est lui qui donne le droit de lire : il passe par
-- `rattacher_compte_au_joueur()`), ni `consentement_partage_le` (il appartient
-- au joueur : il passe par `enregistrer_consentement()`).
grant insert (
  club_id, prenom, nom, date_naissance, postes, pied_fort, numero,
  consentement_donnees_le,
  representant_legal_nom, representant_legal_contact, consentement_representant_le
) on table public.joueurs to authenticated;

-- Ni `club_id` ni `id` non plus : une fiche ne change pas de club.
grant update (
  prenom, nom, date_naissance, postes, pied_fort, numero,
  consentement_donnees_le,
  representant_legal_nom, representant_legal_contact, consentement_representant_le
) on table public.joueurs to authenticated;

grant select, delete on table public.joueurs_equipes to authenticated;
grant insert (club_id, joueur_id, equipe_id, depuis) on table public.joueurs_equipes to authenticated;
grant update (equipe_id, depuis, jusqu) on table public.joueurs_equipes to authenticated;

-- --- joueurs --------------------------------------------------------------
-- T03 est ici : la condition de lecture ne laisse passer que le titulaire
-- encore membre, le responsable du club et l'entraîneur de ses équipes.
drop policy if exists "joueur_lecture" on public.joueurs;
create policy "joueur_lecture"
  on public.joueurs for select to authenticated
  using (public.voit_le_joueur(id));

-- Seul le responsable crée une fiche en direct : il voit tout son club, donc
-- il ne peut pas fabriquer une fiche qu'il ne pourrait plus ouvrir. Un
-- entraîneur passe par `creer_joueur()`, qui l'oblige à désigner une de ses
-- équipes.
drop policy if exists "joueur_creation_par_le_staff" on public.joueurs;
drop policy if exists "joueur_creation_par_le_responsable" on public.joueurs;
create policy "joueur_creation_par_le_responsable"
  on public.joueurs for insert to authenticated
  with check (public.a_role(club_id, 'responsable'));

drop policy if exists "joueur_modification_par_le_staff" on public.joueurs;
create policy "joueur_modification_par_le_staff"
  on public.joueurs for update to authenticated
  using (public.modifie_le_joueur(id))
  with check (public.modifie_le_joueur(id));

-- Seul un responsable supprime une fiche : c'est une perte d'historique.
drop policy if exists "joueur_suppression_par_le_responsable" on public.joueurs;
create policy "joueur_suppression_par_le_responsable"
  on public.joueurs for delete to authenticated
  using (public.a_role(club_id, 'responsable'));

-- --- joueurs_equipes ------------------------------------------------------
drop policy if exists "rattachement_lecture" on public.joueurs_equipes;
create policy "rattachement_lecture"
  on public.joueurs_equipes for select to authenticated
  using (public.voit_le_joueur(joueur_id));

-- `voit_le_joueur(joueur_id)` est la condition qui compte. Sans elle, un
-- entraîneur rattachait la fiche d'un joueur qu'il n'avait pas le droit de
-- voir à sa propre équipe — et se donnait ainsi le droit de la lire et de la
-- modifier, en deux ordres SQL.
drop policy if exists "rattachement_creation" on public.joueurs_equipes;
create policy "rattachement_creation"
  on public.joueurs_equipes for insert to authenticated
  with check (
    (public.a_role(club_id, 'responsable') or public.entraine_equipe(equipe_id))
    and public.voit_le_joueur(joueur_id)
  );

drop policy if exists "rattachement_modification" on public.joueurs_equipes;
create policy "rattachement_modification"
  on public.joueurs_equipes for update to authenticated
  using (
    (public.a_role(club_id, 'responsable') or public.entraine_equipe(equipe_id))
    and public.voit_le_joueur(joueur_id)
  )
  with check (
    (public.a_role(club_id, 'responsable') or public.entraine_equipe(equipe_id))
    and public.voit_le_joueur(joueur_id)
  );

drop policy if exists "rattachement_suppression" on public.joueurs_equipes;
create policy "rattachement_suppression"
  on public.joueurs_equipes for delete to authenticated
  using (
    (public.a_role(club_id, 'responsable') or public.entraine_equipe(equipe_id))
    and public.voit_le_joueur(joueur_id)
  );
