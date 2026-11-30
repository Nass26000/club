-- =====================================================================
-- CLUB XI — 0011 · les tactiques d'une équipe (D72)
--
-- Des tactiques nommées par équipe, une seule active. Chacune porte une
-- présélection, un dispositif, un style de construction, une approche
-- défensive, des consignes d'équipe et, par case, un rôle et un objectif.
--
-- Mêmes principes que les compositions (D68) :
--   · lecture par qui encadre l'équipe (pas les joueurs) ;
--   · écriture UNIQUEMENT par des fonctions qui contrôlent chaque valeur.
--
-- Non destructive : une table et quatre fonctions, et `enregistrer_composition`
-- (0010) remplacée pour suivre la tactique active. Retour en arrière, dans l'ordre :
--   1) drop table public.tactiques ;
--   2) supprimer enregistrer_tactique, supprimer_tactique, verifier_roles_tactique,
--      consignes_sans_doublon ;
--   3) rejouer la version 0010 de enregistrer_composition (ne PAS la supprimer :
--      la version 0011 lit public.tactiques et échouerait sans elle).
-- Toute retouche de consignes_sans_doublon passe en revue de sécurité : les
-- lignes déjà en base ne sont pas revérifiées.
-- Suppose 0001 à 0010 déjà jouées.
-- =====================================================================

/*
 * Une liste de consignes plate (une dimension), sans doublon ni valeur vide.
 * Dans une fonction parce que Postgres refuse une sous-requête directement
 * dans une contrainte de table (erreur 0A000, rencontrée le 30 nov.).
 */
create or replace function public.consignes_sans_doublon(p text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_ndims(p), 1) = 1
     and cardinality(p) = (select count(distinct x) from unnest(p) as x);
$$;

revoke all on function public.consignes_sans_doublon(text[]) from public, anon;
grant execute on function public.consignes_sans_doublon(text[]) to authenticated;

create table if not exists public.tactiques (
  id                 uuid primary key default gen_random_uuid(),
  club_id            uuid not null references public.clubs (id) on delete cascade,
  equipe_id          uuid not null,
  nom                text not null check (char_length(btrim(nom)) between 1 and 40 and nom !~ '[[:cntrl:]]'),
  active             boolean not null default false,
  preselection       text check (preselection is null or preselection in (
                       'pressing_haut', 'possession', 'contre_attaque', 'bloc_equilibre')),
  dispositif         text not null check (dispositif in (
                       '4-3-3', '4-4-2', '4-2-3-1', '4-1-4-1', '4-5-1', '3-5-2', '3-4-3', '5-3-2', '5-4-1')),
  style_construction text not null check (style_construction in ('passes_courtes', 'equilibre', 'jeu_direct')),
  approche_defensive text not null check (approche_defensive in ('haute', 'moyenne', 'basse')),
  consignes          text[] not null default '{}' check (
                       coalesce(array_length(consignes, 1), 0) <= 10
                       and consignes <@ array[
                         'pressing_apres_perte', 'bloc_compact', 'largeur_max', 'lateraux_offensifs',
                         'repli_rapide', 'rester_en_position', 'jouer_court_gardien',
                         'patience_construction', 'jeu_dans_le_dos', 'chercher_pivot'
                       ]),
  roles              jsonb not null default '{}'::jsonb check (jsonb_typeof(roles) = 'object'),

  -- Une liste plate, sans doublon : le contrôle de longueur ci-dessus compte
  -- mal un tableau à deux dimensions.
  constraint tactique_consignes_plates_sans_doublon check (public.consignes_sans_doublon(consignes)),
  modifie_le         timestamptz not null default now(),
  modifie_par        uuid references public.profiles (id) on delete set null,

  constraint tactique_equipe_du_meme_club
    foreign key (club_id, equipe_id) references public.equipes (club_id, id)
    on delete cascade
);

-- Une seule tactique active par équipe.
create unique index if not exists tactique_une_active_par_equipe
  on public.tactiques (equipe_id) where active;

-- Deux tactiques d'une même équipe ne portent pas le même nom.
create unique index if not exists tactique_nom_unique_par_equipe
  on public.tactiques (equipe_id, lower(btrim(nom)));

drop trigger if exists journaliser on public.tactiques;
create trigger journaliser after insert or update or delete on public.tactiques
  for each row execute function public.journaliser();

alter table public.tactiques enable row level security;

revoke all on table public.tactiques from anon, authenticated;
grant select on table public.tactiques to authenticated;

drop policy if exists "tactique_lecture" on public.tactiques;
create policy "tactique_lecture"
  on public.tactiques for select to authenticated
  using (public.encadre_l_equipe(equipe_id));

/*
 * Vérifie les rôles : un objet { "0".."10" : { "role": …, "objectif": … } },
 * rôles et objectifs pris dans des listes fermées. Rend true ou lève.
 */
create or replace function public.verifier_roles_tactique(p_roles jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_cle   text;
  v_case  jsonb;
begin
  if p_roles is null or jsonb_typeof(p_roles) <> 'object' then
    raise exception 'TACTIQUE_INVALIDE' using hint = 'rôles';
  end if;
  for v_cle, v_case in select * from jsonb_each(p_roles) loop
    if v_cle !~ '^(10|[0-9])$' or jsonb_typeof(v_case) <> 'object' then
      raise exception 'TACTIQUE_INVALIDE' using hint = 'case';
    end if;
    -- Rien d'autre que le rôle et l'objectif : pas de texte libre recopié au journal.
    if exists (select 1 from jsonb_object_keys(v_case) k where k not in ('role', 'objectif')) then
      raise exception 'TACTIQUE_INVALIDE' using hint = 'case';
    end if;
    if (v_case ->> 'role') is null or (v_case ->> 'role') not in (
         'gardien', 'gardien_libero', 'lateral', 'lateral_offensif', 'faux_lateral', 'piston',
         'defenseur_central', 'stoppeur', 'relanceur', 'sentinelle', 'recuperateur',
         'meneur_recule', 'box_to_box', 'relayeur', 'meneur_de_jeu', 'mezzala',
         'meneur_offensif', 'faux_10', 'ombre_attaquant', 'ailier', 'ailier_interieur',
         'attaquant_de_cote', 'avant_centre', 'pivot', 'renard', 'faux_9') then
      raise exception 'TACTIQUE_INVALIDE' using hint = 'rôle';
    end if;
    if (v_case ->> 'objectif') is null
       or (v_case ->> 'objectif') not in ('defendre', 'equilibre', 'attaquer') then
      raise exception 'TACTIQUE_INVALIDE' using hint = 'objectif';
    end if;
  end loop;
  return true;
end;
$$;

/*
 * Crée (p_id null) ou modifie une tactique, et l'active si demandé. Refusé en
 * bloc si l'on n'encadre pas l'équipe, si la tactique est d'une autre équipe,
 * ou si une valeur sort des listes.
 */
create or replace function public.enregistrer_tactique(
  p_id            uuid,
  p_equipe        uuid,
  p_nom           text,
  p_preselection  text,
  p_dispositif    text,
  p_style         text,
  p_approche      text,
  p_consignes     text[],
  p_roles         jsonb,
  p_activer       boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_club uuid;
  v_id   uuid;
begin
  if p_equipe is null or not public.encadre_l_equipe(p_equipe) then
    raise exception 'ACCES_REFUSE';
  end if;
  select club_id into v_club from public.equipes where id = p_equipe;

  if p_nom is null or p_nom ~ '[[:cntrl:]]' or char_length(btrim(p_nom)) not between 1 and 40
     or p_dispositif is null or p_style is null or p_approche is null
     or p_consignes is null or p_activer is null then
    raise exception 'TACTIQUE_INVALIDE' using hint = 'champ manquant';
  end if;
  perform public.verifier_roles_tactique(p_roles);

  if p_id is not null and not exists (
    select 1 from public.tactiques where id = p_id and equipe_id = p_equipe
  ) then
    raise exception 'ACCES_REFUSE';
  end if;

  -- Activer celle-ci désactive les autres de l'équipe, AVANT l'écriture
  -- (sinon l'index « une seule active » refuserait).
  if p_activer then
    update public.tactiques set active = false, modifie_le = now(), modifie_par = (select auth.uid())
    where equipe_id = p_equipe and active and (p_id is null or id <> p_id);
  end if;

  if p_id is null then
    insert into public.tactiques (club_id, equipe_id, nom, active, preselection, dispositif,
                                  style_construction, approche_defensive, consignes, roles, modifie_par)
    values (v_club, p_equipe, btrim(p_nom), p_activer, p_preselection, p_dispositif,
            p_style, p_approche, p_consignes, p_roles, (select auth.uid()))
    returning id into v_id;
  else
    update public.tactiques set
      nom = btrim(p_nom),
      active = p_activer or active,
      preselection = p_preselection,
      dispositif = p_dispositif,
      style_construction = p_style,
      approche_defensive = p_approche,
      consignes = p_consignes,
      roles = p_roles,
      modifie_le = now(),
      modifie_par = (select auth.uid())
    where id = p_id
    returning id into v_id;
  end if;

  -- Le dispositif de la tactique active est la formation de la composition,
  -- qu'on vienne de l'activer ou qu'on modifie celle qui l'est déjà.
  if exists (select 1 from public.tactiques where id = v_id and active) then
    update public.compositions
    set formation = p_dispositif, modifie_le = now(), modifie_par = (select auth.uid())
    where equipe_id = p_equipe and formation <> p_dispositif;
  end if;

  return v_id;
end;
$$;

create or replace function public.supprimer_tactique(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_equipe uuid;
begin
  select equipe_id into v_equipe from public.tactiques where id = p_id;
  if v_equipe is null or not public.encadre_l_equipe(v_equipe) then
    raise exception 'ACCES_REFUSE';
  end if;
  delete from public.tactiques where id = p_id;
end;
$$;

revoke all on function public.verifier_roles_tactique(jsonb) from public, anon;
grant execute on function public.verifier_roles_tactique(jsonb) to authenticated;
revoke all on function public.enregistrer_tactique(uuid, uuid, text, text, text, text, text, text[], jsonb, boolean) from public, anon;
grant execute on function public.enregistrer_tactique(uuid, uuid, text, text, text, text, text, text[], jsonb, boolean) to authenticated;
revoke all on function public.supprimer_tactique(uuid) from public, anon;
grant execute on function public.supprimer_tactique(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- La composition suit la tactique active (D72)
--
-- Même fonction qu'en 0010, avec un contrôle de plus : une composition ne
-- s'enregistre pas dans une autre formation que le dispositif de la
-- tactique active. Sans lui, seul l'écran tenait la règle.
-- ---------------------------------------------------------------------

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
  -- D72 : la formation est celle de la tactique active, s'il y en a une.
  if exists (select 1 from public.tactiques
             where equipe_id = p_equipe and active and dispositif <> p_formation) then
    raise exception 'COMPOSITION_INVALIDE' using hint = 'formation imposée par la tactique active';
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

