-- CLUB XI — Module Présence — séances, matchs, convocations, pointage, séries
--
-- Spécification : docs/specs/module-presence.md
-- Suppose les migrations 0001 à 0004 jouées.
--
-- Trois leçons des migrations précédentes sont appliquées d'office :
--   · une politique de lecture ne RELIT JAMAIS sa propre table : elle juge sur
--     les colonnes de la ligne, sinon un `insert … returning` se refuse
--     lui-même (D41) ;
--   · une colonne qui DONNE un droit ne s'écrit pas en direct : elle passe par
--     une fonction qui vérifie (D34). Ici, c'est la réponse du joueur à sa
--     convocation : sans cela, il pourrait aussi se pointer présent ;
--   · clés étrangères composites partout, pour qu'aucune ligne ne traverse
--     la frontière d'un club.

-- ===========================================================================
-- 1. Tables
-- ===========================================================================

create table if not exists public.evenements (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.clubs (id) on delete cascade,
  equipe_id  uuid not null,

  type       text not null check (type in ('seance', 'match')),
  date       date not null,
  heure      time,
  lieu       text check (lieu is null or char_length(btrim(lieu)) between 1 and 120),
  objectif   text check (objectif is null or char_length(objectif) <= 500),
  bilan      text check (bilan is null or char_length(bilan) <= 2000),

  adversaire   text check (adversaire is null or char_length(btrim(adversaire)) between 1 and 80),
  score_pour   integer check (score_pour is null or score_pour between 0 and 99),
  score_contre integer check (score_contre is null or score_contre between 0 and 99),

  -- Un événement annulé ne compte ni en présence ni en absence, pour personne.
  annule_le  timestamptz,

  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now(),

  -- Un adversaire et un score n'ont de sens que pour un match.
  constraint evenement_match_seulement check (
    type = 'match'
    or (adversaire is null and score_pour is null and score_contre is null)
  ),

  constraint evenement_equipe_du_meme_club
    foreign key (club_id, equipe_id) references public.equipes (club_id, id)
    on delete restrict,

  constraint evenement_unique_dans_son_club unique (club_id, id)
);

create index if not exists evenement_par_equipe on public.evenements (equipe_id, date desc);
create index if not exists evenement_par_club on public.evenements (club_id, date desc);

comment on table public.evenements is
  'Une séance ou un match d''une équipe. `annule_le` neutralise la ligne sans la perdre.';

-- --- convocations ---------------------------------------------------------
create table if not exists public.convocations (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  evenement_id uuid not null,
  joueur_id    uuid not null,

  -- Ce que le JOUEUR dit : il répond par `repondre_a_convocation()`.
  reponse    text check (reponse is null or reponse in ('oui', 'non')),
  motif      text check (motif is null or motif in
                ('travail_horaires', 'blesse', 'transport', 'personnel', 'autre')),
  repondu_le timestamptz,

  -- Ce que le STAFF constate, le jour venu.
  present    boolean,
  -- Le motif tel que l'entraîneur le constate. Il prime sur la déclaration du
  -- joueur dans le calcul des séries : sans lui, un joueur pointé absent
  -- pouvait se déclarer « blessé » après coup et neutraliser son absence,
  -- sans que personne ne puisse le corriger.
  motif_constate text check (motif_constate is null or motif_constate in
                ('travail_horaires', 'blesse', 'transport', 'personnel', 'autre')),
  retard_min integer check (retard_min is null or retard_min between 0 and 120),
  pointe_le  timestamptz,

  cree_le    timestamptz not null default now(),
  modifie_le timestamptz not null default now(),

  -- Un motif accompagne un refus ou une absence, jamais une présence.
  -- `is not distinct from` et non `=` : avec `reponse` et `present` à NULL,
  -- l'expression vaudrait NULL, et un `check` qui vaut NULL PASSE. C'est le
  -- même piège que `array_length('{}', 1)` en 0003.
  constraint convocation_motif_coherent check (
    motif is null
    or reponse is not distinct from 'non'
    or present is not distinct from false
  ),
  -- On n'est pas en retard quand on n'est pas là.
  constraint convocation_retard_coherent check (
    retard_min is null or present is true
  ),

  constraint convocation_evenement_du_meme_club
    foreign key (club_id, evenement_id) references public.evenements (club_id, id)
    on delete cascade,
  constraint convocation_joueur_du_meme_club
    foreign key (club_id, joueur_id) references public.joueurs (club_id, id)
    on delete cascade,

  -- Un joueur n'est convoqué qu'une fois au même événement.
  constraint convocation_unique unique (evenement_id, joueur_id)
);

create index if not exists convocation_par_joueur on public.convocations (joueur_id);
create index if not exists convocation_par_evenement on public.convocations (evenement_id);

-- --- règle de sélection (XI-07) -------------------------------------------
create table if not exists public.regles_selection (
  id               uuid primary key default gen_random_uuid(),
  club_id          uuid not null references public.clubs (id) on delete cascade,
  equipe_id        uuid not null,
  seuil_pct        integer not null check (seuil_pct between 0 and 100),
  periode_semaines integer not null default 4 check (periode_semaines between 1 and 52),
  active           boolean not null default true,
  cree_le          timestamptz not null default now(),
  modifie_le       timestamptz not null default now(),

  constraint regle_equipe_du_meme_club
    foreign key (club_id, equipe_id) references public.equipes (club_id, id)
    on delete cascade
);

create unique index if not exists regle_active_unique_par_equipe
  on public.regles_selection (equipe_id)
  where active;

comment on table public.regles_selection is
  'Seuil de présence que l''entraîneur se fixe. L''application ne refuse JAMAIS une convocation : la décision reste à lui (PRD, XI-07).';

-- ===========================================================================
-- 2. Intendance
-- ===========================================================================

do $$
declare
  t text;
begin
  foreach t in array array['evenements', 'convocations', 'regles_selection']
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
-- 3. Qui voit quoi
-- ===========================================================================

-- Encadrer une équipe : responsable du club, ou entraîneur de cette équipe.
create or replace function public.encadre_l_equipe(p_equipe uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.equipes e
    where e.id = p_equipe
      and (public.a_role(e.club_id, 'responsable') or public.entraine_equipe(e.id))
  );
$$;

-- Voir une équipe : l'encadrer, ou en faire partie comme joueur.
create or replace function public.voit_l_equipe(p_equipe uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select
    public.encadre_l_equipe(p_equipe)
    or exists (
      select 1
      from public.joueurs_equipes je
      join public.joueurs j on j.id = je.joueur_id
      where je.equipe_id = p_equipe
        and je.depuis <= current_date
        and (je.jusqu is null or je.jusqu >= current_date)
        and j.user_id = (select auth.uid())
        and public.est_membre(j.club_id)
    );
$$;

-- Être le titulaire de cette fiche joueur, et encore membre du club.
create or replace function public.est_le_joueur(p_joueur uuid)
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
      and j.user_id = (select auth.uid())
      and public.est_membre(j.club_id)
  );
$$;

-- Encadrer l'équipe d'un événement. Lit `evenements`, jamais `convocations` :
-- c'est ce qui permet de l'appeler depuis la politique des convocations sans
-- casser les `insert … returning`.
create or replace function public.encadre_l_evenement(p_evenement uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.evenements e
    where e.id = p_evenement
      and public.encadre_l_equipe(e.equipe_id)
  );
$$;

/*
 * Ce joueur est-il rattaché à l'équipe de cet événement ?
 *
 * Sans cette condition, un entraîneur convoquait à SA séance un joueur dont il
 * n'a pas le droit de lire la fiche — et récupérait ainsi son motif d'absence,
 * tout en dégradant son taux de présence. Même classe de faille que celle
 * fermée en 0003 pour les rattachements d'équipe.
 *
 * Deux fenêtres de dates, et c'est voulu : celle de l'événement (on convoque à
 * une séance passée un joueur qui était là à l'époque) OU celle d'aujourd'hui
 * (un joueur rattaché ce matin est convocable à la séance d'hier).
 *
 * Lit `joueurs_equipes` et `evenements`, jamais `convocations` : aucun risque
 * de refuser son propre `insert … returning` (D41).
 */
create or replace function public.convocable_a_l_evenement(p_evenement uuid, p_joueur uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.evenements e
    join public.joueurs_equipes je
      on je.equipe_id = e.equipe_id
     and je.joueur_id = p_joueur
     and (
       (je.depuis <= e.date and (je.jusqu is null or je.jusqu >= e.date))
       or (je.depuis <= current_date and (je.jusqu is null or je.jusqu >= current_date))
     )
    where e.id = p_evenement
  );
$$;

revoke all on function public.convocable_a_l_evenement(uuid, uuid) from public, anon;
grant execute on function public.convocable_a_l_evenement(uuid, uuid) to authenticated;

revoke all on function public.encadre_l_equipe(uuid) from public, anon;
revoke all on function public.voit_l_equipe(uuid) from public, anon;
revoke all on function public.est_le_joueur(uuid) from public, anon;
revoke all on function public.encadre_l_evenement(uuid) from public, anon;
grant execute on function public.encadre_l_equipe(uuid) to authenticated;
grant execute on function public.voit_l_equipe(uuid) to authenticated;
grant execute on function public.est_le_joueur(uuid) to authenticated;
grant execute on function public.encadre_l_evenement(uuid) to authenticated;

-- ===========================================================================
-- 4. Répondre à sa convocation — réservé au joueur concerné
-- ===========================================================================

/*
 * Un joueur répond « oui » ou « non », avec un motif s'il décline. Il ne touche
 * à RIEN d'autre.
 *
 * Pourquoi une fonction et pas une politique d'écriture : les droits de colonne
 * de PostgreSQL valent pour un RÔLE, et le staff comme les joueurs sont tous
 * `authenticated`. Ouvrir `reponse` au joueur ouvrirait aussi `present` — il
 * pourrait se pointer présent lui-même. La fonction ferme cette porte.
 */
create or replace function public.repondre_a_convocation(
  p_convocation uuid,
  p_reponse     text,
  p_motif       text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_joueur uuid;
  v_pointe timestamptz;
begin
  if p_reponse is not null and p_reponse not in ('oui', 'non') then
    raise exception 'REPONSE_INVALIDE' using errcode = '22023';
  end if;
  if p_motif is not null and p_motif not in
     ('travail_horaires', 'blesse', 'transport', 'personnel', 'autre') then
    raise exception 'MOTIF_INVALIDE' using errcode = '22023';
  end if;

  select c.joueur_id, c.pointe_le into v_joueur, v_pointe
    from public.convocations c where c.id = p_convocation;

  -- Même message que si elle n'existait pas : on ne confirme rien.
  if v_joueur is null or not public.est_le_joueur(v_joueur) then
    raise exception 'CONVOCATION_INCONNUE' using errcode = '42501';
  end if;

  -- Le staff a déjà pointé : on ne réécrit pas son constat. Sans ce verrou, un
  -- joueur pointé absent se déclarait « blessé » après coup et neutralisait son
  -- absence — la série ne cassait plus, et personne ne pouvait le corriger.
  if v_pointe is not null then
    raise exception 'SEANCE_DEJA_POINTEE' using errcode = '42501';
  end if;

  update public.convocations
     set reponse    = p_reponse,
         motif      = case when p_reponse = 'non' then p_motif else null end,
         repondu_le = case when p_reponse is null then null else now() end
   where id = p_convocation;
end;
$$;

/*
 * Le staff saisit la réponse d'un joueur qui n'a pas de compte — le cas
 * courant au début. Symétrique de la fonction du joueur, et journalisée comme
 * toute modification : on sait qui a répondu pour qui.
 */
create or replace function public.saisir_reponse_pour(
  p_convocation uuid,
  p_reponse     text,
  p_motif       text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_evenement uuid;
begin
  if p_reponse is not null and p_reponse not in ('oui', 'non') then
    raise exception 'REPONSE_INVALIDE' using errcode = '22023';
  end if;
  if p_motif is not null and p_motif not in
     ('travail_horaires', 'blesse', 'transport', 'personnel', 'autre') then
    raise exception 'MOTIF_INVALIDE' using errcode = '22023';
  end if;

  select c.evenement_id into v_evenement
    from public.convocations c where c.id = p_convocation;

  if v_evenement is null or not public.encadre_l_evenement(v_evenement) then
    raise exception 'CONVOCATION_INCONNUE' using errcode = '42501';
  end if;

  update public.convocations
     set reponse    = p_reponse,
         motif      = case when p_reponse = 'non' then p_motif else null end,
         repondu_le = case when p_reponse is null then null else now() end
   where id = p_convocation;
end;
$$;

revoke all on function public.repondre_a_convocation(uuid, text, text) from public, anon;
revoke all on function public.saisir_reponse_pour(uuid, text, text) from public, anon;
grant execute on function public.repondre_a_convocation(uuid, text, text) to authenticated;
grant execute on function public.saisir_reponse_pour(uuid, text, text) to authenticated;

-- ===========================================================================
-- 5. Vues de calcul — jamais stockées (règle de CLAUDE.md)
-- ===========================================================================

/*
 * `security_invoker = true` est INDISPENSABLE : sans lui, une vue s'exécute
 * avec les droits de son propriétaire et contourne la RLS des tables qu'elle
 * lit. Tout l'effectif de tous les clubs deviendrait lisible par n'importe qui.
 */

/*
 * Taux de présence : seulement les SÉANCES (décision D23), seulement les
 * événements non annulés, et seulement ce qui a été POINTÉ.
 *
 * Ce dernier point n'est pas un détail. Sans lui :
 *   · la séance de jeudi prochain comptait déjà comme une absence — un joueur
 *     présent 5 fois sur 6 affichait 71 % au lieu de 83 %, et passait sous un
 *     seuil de 70 % à cause d'une séance qui n'a pas eu lieu ;
 *   · un joueur convoqué mais jamais pointé affichait 0 %, alors que la règle
 *     est claire : un zéro accuserait à tort.
 *
 * On rend des COMPTES, pas des pourcentages : c'est l'écran qui divise, et
 * lui seul sait dire « — » plutôt que « 0 % ».
 *
 * Le taux « saison » est borné par la saison de l'équipe quand elle en a une,
 * sinon il court sur tout l'historique — sans quoi, à la deuxième saison du
 * pilote, « sur la saison » voudrait dire « depuis toujours ».
 */
create or replace view public.v_taux_presence
with (security_invoker = true) as
select
  c.club_id,
  c.joueur_id,
  count(*)                                                        as seances_convoque,
  count(*) filter (where c.present)                               as seances_presentes,
  count(*) filter (where e.date > current_date - 28)              as seances_4s,
  count(*) filter (where c.present and e.date > current_date - 28) as presentes_4s
from public.convocations c
join public.evenements e
  on e.id = c.evenement_id
 and e.annule_le is null
 and e.type = 'seance'
join public.equipes eq on eq.id = e.equipe_id
left join public.saisons s on s.id = eq.saison_id
where c.pointe_le is not null
  and (s.id is null or e.date between s.debut and s.fin)
group by c.club_id, c.joueur_id;

/*
 * Séries : séances suivies d'affilée, en remontant le temps. Une absence
 * « blessé » saute sans casser la série (XI-06).
 *
 * Le motif qui décide est celui que le STAFF a constaté quand il en a mis un,
 * et seulement à défaut celui que le joueur a déclaré. Sinon un joueur pointé
 * absent se déclarait blessé et sa série survivait, sans recours.
 *
 * Le filtre est DANS l'agrégat, pas dans le `where` : sinon un joueur dont la
 * dernière séance est une absence sort complètement de la vue, et l'écran
 * affiche « jamais pointé » au lieu de « série : 0 » — la lecture inverse de
 * la vérité.
 */
create or replace view public.v_series_presence
with (security_invoker = true) as
with pointages as (
  select
    c.club_id,
    c.joueur_id,
    c.present,
    coalesce(c.motif_constate, c.motif) as motif,
    row_number() over (partition by c.joueur_id order by e.date desc, e.id) as rang
  from public.convocations c
  join public.evenements e
    on e.id = c.evenement_id
   and e.annule_le is null
   and e.type = 'seance'
  where c.pointe_le is not null
),
coupure as (
  select joueur_id, min(rang) as rang
  from pointages
  where present is not true and motif is distinct from 'blesse'
  group by joueur_id
)
select
  p.club_id,
  p.joueur_id,
  count(*) filter (where p.present and (cp.rang is null or p.rang < cp.rang)) as serie
from pointages p
left join coupure cp on cp.joueur_id = p.joueur_id
group by p.club_id, p.joueur_id;

-- Les vues partent de zéro droit comme les tables : sur un vrai projet
-- Supabase, les privilèges par défaut donnent tout à `anon` sur les nouvelles
-- vues. Seul `security_invoker` tient la porte aujourd'hui ; si quelqu'un le
-- retirait un jour, tout l'effectif de tous les clubs deviendrait lisible.
revoke all on public.v_taux_presence   from public, anon, authenticated;
revoke all on public.v_series_presence from public, anon, authenticated;

grant select on public.v_taux_presence to authenticated;
grant select on public.v_series_presence to authenticated;

-- ===========================================================================
-- 6. Permissions
-- ===========================================================================

alter table public.evenements       enable row level security;
alter table public.convocations     enable row level security;
alter table public.regles_selection enable row level security;

revoke all on table public.evenements       from public, anon, authenticated;
revoke all on table public.convocations     from public, anon, authenticated;
revoke all on table public.regles_selection from public, anon, authenticated;

grant select, delete on table public.evenements to authenticated;
-- `id` est dans les droits d'insertion : le téléphone génère l'UUID et l'envoi
-- devient idempotent (TRD §5). Sans lui, renvoyer deux fois la même séance en
-- créerait deux. Il reste hors des droits de modification : une ligne ne change
-- pas d'identité.
grant insert (id, club_id, equipe_id, type, date, heure, lieu, objectif, adversaire)
  on table public.evenements to authenticated;
grant update (date, heure, lieu, objectif, bilan, adversaire, score_pour, score_contre, annule_le)
  on table public.evenements to authenticated;

grant select, delete on table public.convocations to authenticated;
grant insert (id, club_id, evenement_id, joueur_id) on table public.convocations to authenticated;
-- `reponse`, `motif` et `repondu_le` ne sont PAS là : ce sont les colonnes du
-- joueur, et elles passent par `repondre_a_convocation()`.
grant update (present, retard_min, pointe_le, motif_constate)
  on table public.convocations to authenticated;

grant select, delete on table public.regles_selection to authenticated;
grant insert (id, club_id, equipe_id, seuil_pct, periode_semaines, active)
  on table public.regles_selection to authenticated;
grant update (seuil_pct, periode_semaines, active)
  on table public.regles_selection to authenticated;

-- --- evenements -----------------------------------------------------------
drop policy if exists "evenement_lecture" on public.evenements;
create policy "evenement_lecture"
  on public.evenements for select to authenticated
  using (public.voit_l_equipe(equipe_id));

drop policy if exists "evenement_ecriture_par_le_staff" on public.evenements;
create policy "evenement_ecriture_par_le_staff"
  on public.evenements for insert to authenticated
  with check (public.encadre_l_equipe(equipe_id));

drop policy if exists "evenement_modification_par_le_staff" on public.evenements;
create policy "evenement_modification_par_le_staff"
  on public.evenements for update to authenticated
  using (public.encadre_l_equipe(equipe_id))
  with check (public.encadre_l_equipe(equipe_id));

drop policy if exists "evenement_suppression_par_le_staff" on public.evenements;
create policy "evenement_suppression_par_le_staff"
  on public.evenements for delete to authenticated
  using (public.encadre_l_equipe(equipe_id));

-- --- convocations ---------------------------------------------------------
-- Un joueur voit LA SIENNE. Le staff voit celles de ses équipes.
drop policy if exists "convocation_lecture" on public.convocations;
create policy "convocation_lecture"
  on public.convocations for select to authenticated
  using (
    public.est_le_joueur(joueur_id)
    or public.encadre_l_evenement(evenement_id)
  );

drop policy if exists "convocation_ecriture_par_le_staff" on public.convocations;
create policy "convocation_ecriture_par_le_staff"
  on public.convocations for insert to authenticated
  with check (
    public.encadre_l_evenement(evenement_id)
    and public.convocable_a_l_evenement(evenement_id, joueur_id)
  );

-- Le pointage appartient au staff. Le joueur, lui, passe par
-- `repondre_a_convocation()` : il ne peut pas se pointer présent.
drop policy if exists "convocation_pointage_par_le_staff" on public.convocations;
create policy "convocation_pointage_par_le_staff"
  on public.convocations for update to authenticated
  using (public.encadre_l_evenement(evenement_id))
  with check (public.encadre_l_evenement(evenement_id));

drop policy if exists "convocation_suppression_par_le_staff" on public.convocations;
create policy "convocation_suppression_par_le_staff"
  on public.convocations for delete to authenticated
  using (public.encadre_l_evenement(evenement_id));

-- --- regles_selection -----------------------------------------------------
-- Un joueur a le droit de savoir où est la barre : il la lit, sans la bouger.
drop policy if exists "regle_lecture" on public.regles_selection;
create policy "regle_lecture"
  on public.regles_selection for select to authenticated
  using (public.voit_l_equipe(equipe_id));

drop policy if exists "regle_creation_par_le_staff" on public.regles_selection;
create policy "regle_creation_par_le_staff"
  on public.regles_selection for insert to authenticated
  with check (public.encadre_l_equipe(equipe_id));

drop policy if exists "regle_modification_par_le_staff" on public.regles_selection;
create policy "regle_modification_par_le_staff"
  on public.regles_selection for update to authenticated
  using (public.encadre_l_equipe(equipe_id))
  with check (public.encadre_l_equipe(equipe_id));

drop policy if exists "regle_suppression_par_le_staff" on public.regles_selection;
create policy "regle_suppression_par_le_staff"
  on public.regles_selection for delete to authenticated
  using (public.encadre_l_equipe(equipe_id));
