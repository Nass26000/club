-- =====================================================================
-- CLUB XI — 0010 · refonte du module Effectif
--
-- Décisions D67 à D71 (29 novembre 2026), demandées par Nassim :
--   · fiche : poids, licence, date d'arrivée, statut administratif,
--     archivage (D71) ;
--   · état du joueur saisi par le staff : disponibilité, reprise prévue,
--     forme, moral, condition, énergie, rôle, objectif, accélération,
--     styles de jeu (D69, D70 — aucune donnée médicale) ;
--   · notes sur 99 saisies par l'éducateur, avec historique (D67) ;
--   · composition enregistrée par équipe, avec formation et capitaine (D68).
--
-- Non destructive : on AJOUTE des colonnes facultatives et des tables. Rien
-- n'est supprimé ni réécrit. Pour revenir en arrière : supprimer les deux
-- tables de composition, la table des notes, la vue et les colonnes ajoutées.
--
-- Suppose 0001 à 0009 déjà jouées.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. La fiche : identité administrative
-- ---------------------------------------------------------------------

alter table public.joueurs
  add column if not exists poids_kg integer;
alter table public.joueurs
  add column if not exists numero_licence text;
alter table public.joueurs
  add column if not exists date_arrivee date;
alter table public.joueurs
  add column if not exists statut_administratif text;
alter table public.joueurs
  add column if not exists archive_le timestamptz;

alter table public.joueurs drop constraint if exists joueur_poids_plausible;
alter table public.joueurs add constraint joueur_poids_plausible
  check (poids_kg is null or poids_kg between 35 and 160);

-- Lettres, chiffres et tirets, 4 à 20 caractères : on refuse l'absurde, pas
-- le format d'une fédération qu'on ne connaît pas.
alter table public.joueurs drop constraint if exists joueur_licence_format;
alter table public.joueurs add constraint joueur_licence_format
  check (numero_licence is null or numero_licence ~ '^[0-9A-Za-z-]{4,20}$');

-- Une licence ne désigne qu'un joueur dans un club.
-- Sans tenir compte des majuscules : « LIC-0001 » et « lic-0001 » sont la même licence.
drop index if exists public.joueur_licence_unique_dans_le_club;
create unique index joueur_licence_unique_dans_le_club
  on public.joueurs (club_id, upper(numero_licence))
  where numero_licence is not null;

alter table public.joueurs drop constraint if exists joueur_statut_administratif_connu;
alter table public.joueurs add constraint joueur_statut_administratif_connu
  check (statut_administratif is null
         or statut_administratif in ('licence_validee', 'licence_en_attente', 'sans_licence'));

-- ---------------------------------------------------------------------
-- 2. L'état du joueur, observé par le staff (D69, D70)
-- ---------------------------------------------------------------------

alter table public.joueurs
  add column if not exists disponibilite text;
alter table public.joueurs
  add column if not exists reprise_prevue date;
alter table public.joueurs
  add column if not exists forme smallint;
alter table public.joueurs
  add column if not exists moral smallint;
alter table public.joueurs
  add column if not exists condition_pct smallint;
alter table public.joueurs
  add column if not exists energie_pct smallint;
alter table public.joueurs
  add column if not exists role_sportif text;
alter table public.joueurs
  add column if not exists objectif_tactique text;
alter table public.joueurs
  add column if not exists type_acceleration text;
alter table public.joueurs
  add column if not exists styles_jeu text[];
alter table public.joueurs
  add column if not exists etat_maj_le timestamptz;

alter table public.joueurs drop constraint if exists joueur_disponibilite_connue;
alter table public.joueurs add constraint joueur_disponibilite_connue
  check (disponibilite is null
         or disponibilite in ('disponible', 'blesse', 'malade', 'suspendu', 'absent', 'reprise'));

-- Une date de reprise n'a de sens que pour un joueur indisponible.
alter table public.joueurs drop constraint if exists joueur_reprise_coherente;
alter table public.joueurs add constraint joueur_reprise_coherente
  check (reprise_prevue is null
         or (disponibilite is not null
             and disponibilite in ('blesse', 'malade', 'suspendu', 'absent', 'reprise')));

alter table public.joueurs drop constraint if exists joueur_forme_moral_bornes;
alter table public.joueurs add constraint joueur_forme_moral_bornes
  check ((forme is null or forme between 1 and 5) and (moral is null or moral between 1 and 5));

alter table public.joueurs drop constraint if exists joueur_pourcentages_bornes;
alter table public.joueurs add constraint joueur_pourcentages_bornes
  check ((condition_pct is null or condition_pct between 0 and 100)
         and (energie_pct is null or energie_pct between 0 and 100));

alter table public.joueurs drop constraint if exists joueur_role_sportif_longueur;
alter table public.joueurs add constraint joueur_role_sportif_longueur
  check (role_sportif is null or char_length(btrim(role_sportif)) between 1 and 40);

alter table public.joueurs drop constraint if exists joueur_objectif_connu;
alter table public.joueurs add constraint joueur_objectif_connu
  check (objectif_tactique is null
         or objectif_tactique in ('defensif', 'equilibre', 'offensif', 'soutien', 'liberte'));

alter table public.joueurs drop constraint if exists joueur_acceleration_connue;
alter table public.joueurs add constraint joueur_acceleration_connue
  check (type_acceleration is null
         or type_acceleration in ('explosive', 'controlee', 'longue'));

alter table public.joueurs drop constraint if exists joueur_styles_connus;
alter table public.joueurs add constraint joueur_styles_connus
  check (styles_jeu is null or (
    coalesce(array_length(styles_jeu, 1), 0) <= 10
    and styles_jeu <@ array[
      'frappe_puissante', 'frappe_de_loin', 'tir_enroule', 'jeu_de_tete',
      'passe_longue', 'passe_en_profondeur', 'centre', 'premier_controle',
      'dribble_court', 'conduite_rapide', 'pressing', 'tacle', 'interception',
      'duel_aerien', 'endurance', 'puissance', 'vitesse',
      'relance', 'sortie_aerienne', 'arret_reflexe'
    ]
  ));

-- La date de l'état se pose seule, dès qu'un de ses champs change : l'écran
-- dit « observé le … » sans qu'on puisse l'oublier ni la falsifier.
create or replace function public.dater_etat_joueur()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- Une fiche neuve sans aucune observation n'est « observée » par personne.
    if coalesce(new.disponibilite, new.role_sportif, new.objectif_tactique,
                new.type_acceleration) is not null
       or coalesce(new.forme, new.moral, new.condition_pct, new.energie_pct) is not null
       or new.reprise_prevue is not null
       or coalesce(array_length(new.styles_jeu, 1), 0) > 0 then
      new.etat_maj_le := now();
    else
      new.etat_maj_le := null;
    end if;
  elsif (
       new.disponibilite, new.reprise_prevue, new.forme, new.moral,
       new.condition_pct, new.energie_pct, new.role_sportif,
       new.objectif_tactique, new.type_acceleration, new.styles_jeu
     ) is distinct from (
       old.disponibilite, old.reprise_prevue, old.forme, old.moral,
       old.condition_pct, old.energie_pct, old.role_sportif,
       old.objectif_tactique, old.type_acceleration, old.styles_jeu
     ) then
    new.etat_maj_le := now();
  end if;
  return new;
end;
$$;

revoke all on function public.dater_etat_joueur() from public, anon, authenticated;

drop trigger if exists dater_etat_joueur on public.joueurs;
create trigger dater_etat_joueur before insert or update on public.joueurs
  for each row execute function public.dater_etat_joueur();

-- Les droits d'écriture : ceux du staff qui modifie la fiche (politique
-- « joueur_modification_par_le_staff »). `etat_maj_le` n'y est pas : seul le
-- déclencheur l'écrit.
grant update (poids_kg, numero_licence, date_arrivee, statut_administratif, archive_le,
              disponibilite, reprise_prevue, forme, moral, condition_pct, energie_pct,
              role_sportif, objectif_tactique, type_acceleration, styles_jeu)
  on table public.joueurs to authenticated;
grant insert (poids_kg, numero_licence, date_arrivee, statut_administratif,
              disponibilite, reprise_prevue, forme, moral, condition_pct, energie_pct,
              role_sportif, objectif_tactique, type_acceleration, styles_jeu)
  on table public.joueurs to authenticated;

-- ---------------------------------------------------------------------
-- 3. Les notes sur 99, saisies par le staff (D67)
-- ---------------------------------------------------------------------

create table if not exists public.notes_joueur (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  joueur_id  uuid not null,
  attribut   text not null check (attribut in (
    'generale', 'rapidite', 'tirs', 'passes', 'dribbles', 'defense', 'physique',
    'technique', 'intelligence_tactique', 'cognitif', 'jeu_collectif',
    'gestes_techniques',
    'gb_plongeon', 'gb_jeu_main', 'gb_jeu_pied', 'gb_reflexes', 'gb_placement', 'gb_vitesse'
  )),
  note       smallint not null,
  -- La date du jour À PARIS : la base tourne en UTC, et entre minuit et 2 h
  -- une note du jour serait sinon datée de la veille, ou refusée.
  evalue_le  date not null default (now() at time zone 'Europe/Paris')::date,
  -- Posé par le déclencheur : on ne note pas au nom d'un autre.
  auteur_id  uuid references public.profiles (id) on delete set null,
  cree_le    timestamptz not null default now(),

  -- Les gestes techniques se comptent en étoiles (1 à 5), le reste sur 99.
  constraint note_bornes check (
    (attribut = 'gestes_techniques' and note between 1 and 5)
    or (attribut <> 'gestes_techniques' and note between 1 and 99)
  ),
  constraint note_joueur_du_meme_club
    foreign key (club_id, joueur_id) references public.joueurs (club_id, id)
    on delete cascade
);

create index if not exists note_par_joueur
  on public.notes_joueur (joueur_id, attribut, evalue_le desc, cree_le desc);

comment on table public.notes_joueur is
  'Notes sur 99 saisies par le staff (D67). Jamais calculées. On ajoute, on n''écrase pas : l''historique reste.';

create or replace function public.verifier_note_joueur()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.auteur_id := (select auth.uid());
  if new.evalue_le > (now() at time zone 'Europe/Paris')::date then
    raise exception 'NOTE_DANS_LE_FUTUR' using hint = 'Une note ne se date pas du futur.';
  end if;
  return new;
end;
$$;

revoke all on function public.verifier_note_joueur() from public, anon, authenticated;

drop trigger if exists verifier_note_joueur on public.notes_joueur;
create trigger verifier_note_joueur before insert on public.notes_joueur
  for each row execute function public.verifier_note_joueur();

drop trigger if exists journaliser on public.notes_joueur;
create trigger journaliser after insert or update or delete on public.notes_joueur
  for each row execute function public.journaliser();

alter table public.notes_joueur enable row level security;

revoke all on table public.notes_joueur from anon, authenticated;
grant select, delete on table public.notes_joueur to authenticated;
grant insert (club_id, joueur_id, attribut, note, evalue_le)
  on table public.notes_joueur to authenticated;
-- Pas d'update : une note fausse se corrige par une nouvelle note.

drop policy if exists "note_lecture" on public.notes_joueur;
create policy "note_lecture"
  on public.notes_joueur for select to authenticated
  using (public.voit_le_joueur(joueur_id));

drop policy if exists "note_saisie_par_le_staff" on public.notes_joueur;
create policy "note_saisie_par_le_staff"
  on public.notes_joueur for insert to authenticated
  with check (public.modifie_le_joueur(joueur_id));

drop policy if exists "note_suppression_par_le_responsable" on public.notes_joueur;
create policy "note_suppression_par_le_responsable"
  on public.notes_joueur for delete to authenticated
  using (public.a_role(club_id, 'responsable'));

-- La note en vigueur de chaque qualité, et la précédente pour lire l'écart.
-- Calculée à la volée, jamais stockée. `security_invoker` : la RLS de la
-- table s'applique à qui lit la vue.
create or replace view public.v_notes_actuelles
with (security_invoker = true) as
select club_id, joueur_id, attribut, note, note_precedente, evalue_le
from (
  select
    n.club_id,
    n.joueur_id,
    n.attribut,
    n.note,
    lead(n.note) over (
      partition by n.joueur_id, n.attribut order by n.evalue_le desc, n.cree_le desc
    ) as note_precedente,
    n.evalue_le,
    row_number() over (
      partition by n.joueur_id, n.attribut order by n.evalue_le desc, n.cree_le desc
    ) as rang
  from public.notes_joueur n
) t
where rang = 1;

revoke all on public.v_notes_actuelles from public, anon, authenticated;
grant select on public.v_notes_actuelles to authenticated;

-- ---------------------------------------------------------------------
-- 4. La composition de chaque équipe (D68)
-- ---------------------------------------------------------------------

create table if not exists public.compositions (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  equipe_id    uuid not null,
  formation    text not null check (formation in (
    '4-3-3', '4-4-2', '4-2-3-1', '4-1-4-1', '4-5-1', '3-5-2', '3-4-3', '5-3-2', '5-4-1'
  )),
  capitaine_id uuid,
  modifie_le   timestamptz not null default now(),
  modifie_par  uuid references public.profiles (id) on delete set null,

  constraint composition_une_par_equipe unique (equipe_id),
  constraint composition_unique_dans_son_club unique (club_id, id),
  constraint composition_equipe_du_meme_club
    foreign key (club_id, equipe_id) references public.equipes (club_id, id)
    on delete cascade,
  -- Un capitaine archivé ou supprimé ne laisse pas une composition cassée.
  constraint composition_capitaine_du_meme_club
    foreign key (club_id, capitaine_id) references public.joueurs (club_id, id)
    on delete set null (capitaine_id)
);

create table if not exists public.composition_joueurs (
  id             uuid primary key default gen_random_uuid(),
  club_id        uuid not null,
  composition_id uuid not null,
  joueur_id      uuid not null,
  statut         text not null check (statut in ('titulaire', 'remplacant', 'reserviste')),
  -- La case du terrain (0 = gardien), seulement pour un titulaire.
  emplacement    smallint check (emplacement between 0 and 10),

  constraint composition_emplacement_si_titulaire
    check ((statut = 'titulaire') = (emplacement is not null)),
  constraint composition_joueur_unique unique (composition_id, joueur_id),
  constraint composition_ligne_du_meme_club
    foreign key (club_id, composition_id) references public.compositions (club_id, id)
    on delete cascade,
  constraint composition_joueur_du_meme_club
    foreign key (club_id, joueur_id) references public.joueurs (club_id, id)
    on delete cascade
);

create unique index if not exists composition_emplacement_unique
  on public.composition_joueurs (composition_id, emplacement)
  where emplacement is not null;

create index if not exists composition_ligne_par_joueur
  on public.composition_joueurs (joueur_id);

drop trigger if exists journaliser on public.compositions;
create trigger journaliser after insert or update or delete on public.compositions
  for each row execute function public.journaliser();

alter table public.compositions enable row level security;
alter table public.composition_joueurs enable row level security;

-- Lecture : qui encadre l'équipe. Les joueurs ne lisent pas la composition :
-- elle nomme des coéquipiers dont ils ne voient pas la fiche (T03).
-- Écriture : UNIQUEMENT par `enregistrer_composition()`, qui contrôle tout.
revoke all on table public.compositions from anon, authenticated;
revoke all on table public.composition_joueurs from anon, authenticated;
grant select on table public.compositions to authenticated;
grant select on table public.composition_joueurs to authenticated;

drop policy if exists "composition_lecture" on public.compositions;
create policy "composition_lecture"
  on public.compositions for select to authenticated
  using (public.encadre_l_equipe(equipe_id));

-- Lit `compositions`, une AUTRE table : pas de politique qui se relit (D41).
drop policy if exists "composition_ligne_lecture" on public.composition_joueurs;
create policy "composition_ligne_lecture"
  on public.composition_joueurs for select to authenticated
  using (exists (
    select 1 from public.compositions c
    where c.id = composition_id and public.encadre_l_equipe(c.equipe_id)
  ));

/*
 * Enregistre la composition d'une équipe d'un seul tenant.
 *
 * `p_lignes` : un tableau JSON de { "joueur": uuid, "statut": text,
 * "emplacement": int|null }. Refusé en bloc (rien n'est écrit) si :
 *   · on n'encadre pas l'équipe ;
 *   · un joueur apparaît deux fois, ou deux titulaires visent la même case ;
 *   · plus de onze titulaires, ou une case hors de 0 à 10 ;
 *   · un joueur n'est pas rattaché à l'équipe aujourd'hui, ou est archivé ;
 *   · le capitaine n'est pas titulaire.
 */
create or replace function public.enregistrer_composition(
  p_equipe uuid,
  p_formation text,
  p_capitaine uuid,
  p_lignes jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club        uuid;
  v_composition uuid;
  v_ligne       jsonb;
  v_joueur      uuid;
  v_statut      text;
  v_case        smallint;
  v_vus         uuid[] := '{}';
  v_cases       smallint[] := '{}';
begin
  if not public.encadre_l_equipe(p_equipe) then
    raise exception 'ACCES_REFUSE';
  end if;
  select club_id into v_club from public.equipes where id = p_equipe;

  if p_formation is null or p_formation not in ('4-3-3', '4-4-2', '4-2-3-1', '4-1-4-1', '4-5-1',
                         '3-5-2', '3-4-3', '5-3-2', '5-4-1') then
    raise exception 'COMPOSITION_INVALIDE' using hint = 'formation inconnue';
  end if;
  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) > 80 then
    raise exception 'COMPOSITION_INVALIDE' using hint = 'lignes';
  end if;

  for v_ligne in select * from jsonb_array_elements(p_lignes) loop
    begin
      v_joueur := (v_ligne ->> 'joueur')::uuid;
    exception when others then
      raise exception 'COMPOSITION_INVALIDE' using hint = 'joueur illisible';
    end;
    v_statut := v_ligne ->> 'statut';
    v_case := case when v_ligne ? 'emplacement' and jsonb_typeof(v_ligne -> 'emplacement') = 'number'
                   then (v_ligne ->> 'emplacement')::smallint end;

    if v_joueur is null or v_statut is null
       or v_statut not in ('titulaire', 'remplacant', 'reserviste') then
      raise exception 'COMPOSITION_INVALIDE' using hint = 'statut';
    end if;
    if v_joueur = any (v_vus) then
      raise exception 'COMPOSITION_INVALIDE' using hint = 'joueur en double';
    end if;
    v_vus := v_vus || v_joueur;

    if v_statut = 'titulaire' then
      if v_case is null or v_case not between 0 and 10 or v_case = any (v_cases) then
        raise exception 'COMPOSITION_INVALIDE' using hint = 'case';
      end if;
      v_cases := v_cases || v_case;
    elsif v_case is not null then
      raise exception 'COMPOSITION_INVALIDE' using hint = 'case hors terrain';
    end if;

    if not exists (
      select 1
      from public.joueurs j
      join public.joueurs_equipes je on je.joueur_id = j.id
      where j.id = v_joueur
        and j.club_id = v_club
        and j.archive_le is null
        and je.equipe_id = p_equipe
        and je.depuis <= current_date
        and (je.jusqu is null or je.jusqu >= current_date)
    ) then
      raise exception 'JOUEUR_NON_ELIGIBLE';
    end if;
  end loop;

  if p_capitaine is not null and not exists (
    select 1 from jsonb_array_elements(p_lignes) l
    where lower(l ->> 'joueur') = p_capitaine::text and (l ->> 'statut') = 'titulaire'
  ) then
    raise exception 'COMPOSITION_INVALIDE' using hint = 'capitaine hors du onze';
  end if;

  insert into public.compositions (club_id, equipe_id, formation, capitaine_id, modifie_par)
  values (v_club, p_equipe, p_formation, p_capitaine, (select auth.uid()))
  on conflict (equipe_id) do update
    set formation = excluded.formation,
        capitaine_id = excluded.capitaine_id,
        modifie_le = now(),
        modifie_par = excluded.modifie_par
  returning id into v_composition;

  delete from public.composition_joueurs where composition_id = v_composition;

  insert into public.composition_joueurs (club_id, composition_id, joueur_id, statut, emplacement)
  select v_club, v_composition, (l ->> 'joueur')::uuid, l ->> 'statut',
         case when jsonb_typeof(l -> 'emplacement') = 'number'
              then (l ->> 'emplacement')::smallint end
  from jsonb_array_elements(p_lignes) l;

  return v_composition;
end;
$$;

revoke all on function public.enregistrer_composition(uuid, text, uuid, jsonb) from public, anon;
grant execute on function public.enregistrer_composition(uuid, text, uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Archiver un joueur le sort des compositions (D71)
-- ---------------------------------------------------------------------

-- Security definer : le staff n'a aucun droit d'écriture direct sur les
-- compositions (tout passe par `enregistrer_composition`), mais l'archivage
-- doit les nettoyer. Ne touche qu'aux lignes du joueur archivé.
create or replace function public.retirer_joueur_archive()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.archive_le is not null and old.archive_le is null then
    delete from public.composition_joueurs where joueur_id = new.id;
    update public.compositions set capitaine_id = null where capitaine_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function public.retirer_joueur_archive() from public, anon, authenticated;

drop trigger if exists retirer_joueur_archive on public.joueurs;
create trigger retirer_joueur_archive after update of archive_le on public.joueurs
  for each row execute function public.retirer_joueur_archive();

-- ---------------------------------------------------------------------
-- 6. Créer une fiche complète d'un seul tenant
-- ---------------------------------------------------------------------

/*
 * `creer_joueur()` (0003) puis le reste de la fiche, dans UNE transaction :
 * si le reste est refusé (licence en double…), la fiche n'est pas créée à
 * moitié. Security INVOKER : la création passe par les contrôles de
 * `creer_joueur`, et la mise à jour par la RLS de la personne connectée.
 */
create or replace function public.creer_joueur_complet(
  p_club uuid,
  p_prenom text,
  p_nom text,
  p_date_naissance date,
  p_postes text[],
  p_pied_fort text,
  p_numero integer,
  p_equipe uuid,
  p_reste jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  v_id := public.creer_joueur(p_club, p_prenom, p_nom, p_date_naissance, p_postes,
                              p_pied_fort, p_numero, p_equipe);

  update public.joueurs set
    taille_cm                    = (p_reste ->> 'taille_cm')::integer,
    nationalite                  = p_reste ->> 'nationalite',
    poids_kg                     = (p_reste ->> 'poids_kg')::integer,
    numero_licence               = p_reste ->> 'numero_licence',
    date_arrivee                 = (p_reste ->> 'date_arrivee')::date,
    statut_administratif         = p_reste ->> 'statut_administratif',
    disponibilite                = p_reste ->> 'disponibilite',
    reprise_prevue               = (p_reste ->> 'reprise_prevue')::date,
    forme                        = (p_reste ->> 'forme')::smallint,
    moral                        = (p_reste ->> 'moral')::smallint,
    condition_pct                = (p_reste ->> 'condition_pct')::smallint,
    energie_pct                  = (p_reste ->> 'energie_pct')::smallint,
    role_sportif                 = p_reste ->> 'role_sportif',
    objectif_tactique            = p_reste ->> 'objectif_tactique',
    type_acceleration            = p_reste ->> 'type_acceleration',
    styles_jeu                   = case when jsonb_typeof(p_reste -> 'styles_jeu') = 'array'
                                        then array(select jsonb_array_elements_text(p_reste -> 'styles_jeu'))
                                   end,
    consentement_donnees_le      = case when (p_reste ->> 'consentement_donnees')::boolean then now() end,
    representant_legal_nom       = p_reste ->> 'representant_legal_nom',
    representant_legal_contact   = p_reste ->> 'representant_legal_contact',
    consentement_representant_le = case when (p_reste ->> 'consentement_representant')::boolean then now() end
  where id = v_id;

  if not found then
    raise exception 'ACCES_REFUSE';
  end if;
  return v_id;
end;
$$;

revoke all on function public.creer_joueur_complet(uuid, text, text, date, text[], text, integer, uuid, jsonb) from public, anon;
grant execute on function public.creer_joueur_complet(uuid, text, text, date, text[], text, integer, uuid, jsonb) to authenticated;
