-- =====================================================================
-- CLUB XI — 0024 · les événements de comportement d'un joueur (D100)
--
-- Nassim (5 décembre 2026) : dans Effectif, un onglet « Événements » : la
-- description d'un comportement inadapté, d'une absence à l'entraînement non
-- prévenue, d'un carton reçu. Les événements sont rattachés à la fiche du
-- joueur ; sur sa carte, un bouton « Événements » montre leur liste et un
-- score comportemental expliqué.
--
-- Ce que fait cette migration :
--   1. la table `evenements_comportement` : un fait daté, son type, sa
--      description (1 à 500 caractères, ni e-mail ni téléphone), son auteur ;
--   2. les droits : le STAFF DU JOUEUR seulement (responsable du club, ou
--      entraîneur d'une équipe du joueur : `modifie_le_joueur`, comme les
--      notes D67) lit, ajoute et efface. Jamais le joueur lui-même dans
--      l'application, jamais un autre joueur, un supporter ou un autre club ;
--      rien n'est ouvert à `anon`. Pas de modification : une erreur se corrige
--      en effaçant puis en ressaisissant (les deux restent au journal) ;
--   3. le journal (`audit_log`) : chaque ajout et chaque effacement, par un
--      déclencheur propre à cette table qui n'écrit PAS la description (le
--      journal générique recopie toute la ligne et la garderait sans fin) :
--      seulement le joueur, le type, la date du fait et l'auteur ; un
--      effacement par la purge est marqué comme tel ;
--   4. la conservation : 12 mois. Un fait plus ancien n'est plus lu, et il
--      est effacé à chaque nouvel ajout dans le club (déclencheur), sans
--      attendre une tâche planifiée ; les lignes de journal de cette table
--      de plus de 12 mois partent avec lui. La fiche du joueur effacée
--      emporte ses événements (clé étrangère `on delete cascade`).
-- La LECTURE n'est pas journalisée, comme les notes du staff (D67) : seul le
-- staff du joueur lit, et chaque ajout ou effacement est tracé (D100).
-- Le score comportemental n'est PAS stocké : l'application le calcule à la
-- volée depuis la liste (D100).
--
-- Non destructive : une table neuve, rien d'autre ne change.
-- Retour en arrière (efface les événements saisis) :
--   drop table if exists public.evenements_comportement;
--   drop function if exists public.verifier_evenement_comportement();
--   drop function if exists public.purger_evenements_comportement();
--   drop function if exists public.journaliser_evenement_comportement();
-- Les lignes de journal de cette table restent après le `drop table` (sans
-- description). Pour les retirer aussi :
--   delete from public.audit_log where table_cible = 'evenements_comportement';
-- Suppose 0001 à 0023 jouées (`audit_log` : 0002 ; `modifie_le_joueur` : 0004).
-- =====================================================================

create table if not exists public.evenements_comportement (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references public.clubs (id) on delete cascade,
  joueur_id   uuid not null,
  type        text not null check (type in (
    'absence_non_prevenue', 'comportement_inadapte', 'carton_jaune', 'carton_rouge'
  )),
  -- Le jour du fait, à Paris ; jamais dans le futur, jamais plus vieux qu'un an.
  date_fait   date not null default (now() at time zone 'Europe/Paris')::date,
  description text not null check (char_length(btrim(description)) between 1 and 500),
  -- Posé par le déclencheur : on ne saisit pas au nom d'un autre.
  auteur_id   uuid references public.profiles (id) on delete set null,
  cree_le     timestamptz not null default now(),

  constraint evenement_joueur_du_meme_club
    foreign key (club_id, joueur_id) references public.joueurs (club_id, id)
    on delete cascade,
  -- Une description lue par le staff seulement, mais qui reste une note sur
  -- une personne : pas de coordonnées dedans (comme les actus, D87).
  -- Mêmes motifs que les actus (0018).
  constraint comportement_sans_coordonnees check (
        description !~ '[^[:space:]@]+@[^[:space:]@]+\.[[:alpha:]]{2,}'
    and description !~ '(\+33|\m0)[1-9]([ .-]?[0-9]{2}){4}'
  )
);

-- Noms propres à cette table : `evenement_par_club` existe déjà (0005, sur
-- `evenements`), et `if not exists` l'aurait sauté sans rien dire.
create index if not exists comportement_par_joueur
  on public.evenements_comportement (joueur_id, date_fait desc, cree_le desc);
create index if not exists comportement_par_club
  on public.evenements_comportement (club_id, date_fait);

comment on table public.evenements_comportement is
  'D100 : faits de comportement d''un joueur (absence non prévenue, comportement inadapté, carton). Staff du joueur seulement. Conservés 12 mois. Le score se calcule à la volée.';

-- ---------------------------------------------------------------------
-- Le déclencheur d'avant : auteur, date, club du joueur
-- ---------------------------------------------------------------------
create or replace function public.verifier_evenement_comportement()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_aujourdhui date := (now() at time zone 'Europe/Paris')::date;
begin
  new.auteur_id := (select auth.uid());
  new.description := btrim(new.description);
  if new.date_fait > v_aujourdhui then
    raise exception 'comportement_date' using errcode = '22023',
      hint = 'Un événement ne se date pas du futur.';
  end if;
  if new.date_fait < (v_aujourdhui - interval '12 months')::date then
    raise exception 'comportement_date' using errcode = '22023',
      hint = 'Un événement de plus de 12 mois n''est pas conservé.';
  end if;
  return new;
end;
$$;

revoke all on function public.verifier_evenement_comportement() from public, anon, authenticated;

drop trigger if exists verifier_evenement_comportement on public.evenements_comportement;
create trigger verifier_evenement_comportement before insert on public.evenements_comportement
  for each row execute function public.verifier_evenement_comportement();

-- ---------------------------------------------------------------------
-- Le journal, sans la description
-- ---------------------------------------------------------------------
create or replace function public.journaliser_evenement_comportement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ligne public.evenements_comportement%rowtype;
  v_purge boolean := coalesce(current_setting('clubxi.purge_comportement', true), '') = 'oui';
begin
  if tg_op = 'DELETE' then v_ligne := old; else v_ligne := new; end if;
  -- Le club a disparu (effacement du club en cascade) : plus rien à tracer.
  if not exists (select 1 from public.clubs where id = v_ligne.club_id) then
    return null;
  end if;
  insert into public.audit_log (club_id, user_id, action, table_cible, ligne_id, details)
  values (
    v_ligne.club_id,
    (select auth.uid()),
    case when tg_op = 'DELETE' then 'suppression' else 'creation' end,
    'evenements_comportement',
    v_ligne.id,
    jsonb_build_object(
      'joueur_id', v_ligne.joueur_id,
      'type', v_ligne.type,
      'date_fait', v_ligne.date_fait,
      'auteur_id', v_ligne.auteur_id
    ) || case when v_purge then jsonb_build_object('purge_12_mois', true) else '{}'::jsonb end
  );
  return null;
end;
$$;

revoke all on function public.journaliser_evenement_comportement() from public, anon, authenticated;

drop trigger if exists journaliser on public.evenements_comportement;
drop trigger if exists journaliser_evenement_comportement on public.evenements_comportement;
create trigger journaliser_evenement_comportement
  after insert or delete on public.evenements_comportement
  for each row execute function public.journaliser_evenement_comportement();

-- ---------------------------------------------------------------------
-- La conservation : 12 mois, effacés au fil des ajouts
-- ---------------------------------------------------------------------
-- `security definer` : l'effacement d'un fait trop vieux ne dépend pas des
-- droits de qui ajoute (un entraîneur n'efface pas, sinon, les faits d'une
-- autre équipe). Il ne touche que le club de la ligne ajoutée.
create or replace function public.purger_evenements_comportement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limite date := ((now() at time zone 'Europe/Paris')::date - interval '12 months')::date;
begin
  -- Marque les effacements qui suivent comme « purge » dans le journal
  -- (le temps de cette transaction seulement).
  perform set_config('clubxi.purge_comportement', 'oui', true);
  delete from public.evenements_comportement
   where club_id = new.club_id
     and date_fait < v_limite;
  perform set_config('clubxi.purge_comportement', '', true);
  -- Le journal de cette table suit la même durée.
  delete from public.audit_log
   where club_id = new.club_id
     and table_cible = 'evenements_comportement'
     and horodatage < now() - interval '12 months';
  return null;
end;
$$;

revoke all on function public.purger_evenements_comportement() from public, anon, authenticated;

drop trigger if exists purger_evenements_comportement on public.evenements_comportement;
create trigger purger_evenements_comportement after insert on public.evenements_comportement
  for each row execute function public.purger_evenements_comportement();

-- ---------------------------------------------------------------------
-- Les droits : le staff du joueur, et lui seul
-- ---------------------------------------------------------------------
alter table public.evenements_comportement enable row level security;

revoke all on table public.evenements_comportement from public, anon, authenticated;
grant select, delete on table public.evenements_comportement to authenticated;
grant insert (id, club_id, joueur_id, type, date_fait, description)
  on table public.evenements_comportement to authenticated;
-- Pas d'update : une erreur s'efface et se ressaisit, au journal.

drop policy if exists "evenement_lecture_du_staff" on public.evenements_comportement;
create policy "evenement_lecture_du_staff"
  on public.evenements_comportement for select to authenticated
  using (
    public.modifie_le_joueur(joueur_id)
    -- Au-delà de 12 mois, plus rien ne se lit, même avant l'effacement.
    and date_fait >= ((now() at time zone 'Europe/Paris')::date - interval '12 months')::date
  );

drop policy if exists "evenement_saisie_du_staff" on public.evenements_comportement;
create policy "evenement_saisie_du_staff"
  on public.evenements_comportement for insert to authenticated
  with check (public.modifie_le_joueur(joueur_id));

drop policy if exists "evenement_effacement_du_staff" on public.evenements_comportement;
create policy "evenement_effacement_du_staff"
  on public.evenements_comportement for delete to authenticated
  using (public.modifie_le_joueur(joueur_id));
