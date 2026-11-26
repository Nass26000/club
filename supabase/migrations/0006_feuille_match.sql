-- CLUB XI — Module Feuille de match (XI-08)
--
-- Spécification : docs/specs/module-feuille-match.md
-- Suppose les migrations 0001 à 0005 jouées.
--
-- Une ligne par joueur qui figure sur la feuille : titulaire ou remplaçant,
-- minutes d'entrée et de sortie, buts, passes décisives, cartons.
--
-- Les leçons des migrations précédentes s'appliquent : aucune politique ne
-- relit sa propre table (D41), clés étrangères composites, `id` dans les
-- droits d'insertion pour que la saisie au bord du terrain soit idempotente.

create table if not exists public.feuille_match (
  id            uuid primary key default gen_random_uuid(),
  club_id       uuid not null references public.clubs (id) on delete cascade,
  evenement_id  uuid not null,
  joueur_id     uuid not null,

  titulaire     boolean not null default false,
  -- Minutes de jeu. 0 = coup d'envoi. 120 couvre les prolongations.
  minute_entree integer check (minute_entree is null or minute_entree between 0 and 120),
  minute_sortie integer check (minute_sortie is null or minute_sortie between 0 and 120),

  buts            integer not null default 0 check (buts between 0 and 20),
  passes_d        integer not null default 0 check (passes_d between 0 and 20),
  cartons_jaunes  integer not null default 0 check (cartons_jaunes between 0 and 2),
  carton_rouge    boolean not null default false,

  cree_le       timestamptz not null default now(),
  modifie_le    timestamptz not null default now(),

  -- On ne sort pas avant d'être entré.
  constraint feuille_minutes_dans_l_ordre check (
    minute_entree is null or minute_sortie is null or minute_sortie >= minute_entree
  ),
  -- Un titulaire entre au coup d'envoi : sa minute d'entrée est 0 ou vide.
  constraint feuille_titulaire_entre_au_depart check (
    not titulaire or minute_entree is null or minute_entree = 0
  ),
  -- Un joueur qui n'est jamais entré n'a ni but, ni passe, ni carton.
  constraint feuille_pas_de_stats_sans_entrer check (
    minute_entree is not null
    or (buts = 0 and passes_d = 0 and cartons_jaunes = 0 and carton_rouge is false)
  ),

  constraint feuille_evenement_du_meme_club
    foreign key (club_id, evenement_id) references public.evenements (club_id, id)
    on delete cascade,
  constraint feuille_joueur_du_meme_club
    foreign key (club_id, joueur_id) references public.joueurs (club_id, id)
    on delete cascade,

  -- Un joueur n'apparaît qu'une fois sur une feuille.
  constraint feuille_unique unique (evenement_id, joueur_id)
);

create index if not exists feuille_par_joueur on public.feuille_match (joueur_id);
create index if not exists feuille_par_evenement on public.feuille_match (evenement_id);
create index if not exists feuille_par_club on public.feuille_match (club_id);

comment on table public.feuille_match is
  'Composition et faits de match (XI-08). Le temps de jeu cumulé se lit dans v_temps_jeu, jamais stocké.';

-- --- intendance -----------------------------------------------------------
drop trigger if exists marquer_modification on public.feuille_match;
create trigger marquer_modification before update on public.feuille_match
  for each row execute function public.marquer_modification();

drop trigger if exists journaliser on public.feuille_match;
create trigger journaliser after insert or update or delete on public.feuille_match
  for each row execute function public.journaliser();

-- --- la feuille n'existe que pour un MATCH --------------------------------
-- `check` ne peut pas regarder une autre table : il faut un déclencheur.
create or replace function public.verifier_feuille_match()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
begin
  select e.type into v_type from public.evenements e where e.id = new.evenement_id;
  if v_type is distinct from 'match' then
    raise exception 'PAS_UN_MATCH'
      using hint = 'Une feuille de match ne se remplit que pour un match.';
  end if;
  return new;
end;
$$;

revoke all on function public.verifier_feuille_match() from public, anon, authenticated;

drop trigger if exists verifier_feuille_match on public.feuille_match;
create trigger verifier_feuille_match
  before insert or update of evenement_id on public.feuille_match
  for each row execute function public.verifier_feuille_match();

-- ===========================================================================
-- Temps de jeu cumulé — calculé, jamais stocké
-- ===========================================================================

/*
 * Minutes jouées par joueur. Une ligne sans minute d'entrée ne compte pas :
 * le joueur était sur la feuille mais n'est pas entré.
 *
 * Une sortie vide veut dire « il a fini le match » : on compte jusqu'à 90.
 * C'est une convention, et elle se voit : le PRD ne demande pas la durée
 * réelle avec les arrêts de jeu, et personne au bord du terrain ne la note.
 *
 * `security_invoker` indispensable, comme pour les vues de la présence :
 * sans lui, la vue contourne la RLS et expose tous les clubs.
 */
create or replace view public.v_temps_jeu
with (security_invoker = true) as
select
  f.club_id,
  f.joueur_id,
  count(*) filter (where f.minute_entree is not null)        as matchs_joues,
  count(*) filter (where f.titulaire)                        as matchs_titulaire,
  coalesce(sum(coalesce(f.minute_sortie, 90) - f.minute_entree)
           filter (where f.minute_entree is not null), 0)    as minutes,
  coalesce(sum(f.buts), 0)                                   as buts,
  coalesce(sum(f.passes_d), 0)                               as passes_d,
  coalesce(sum(f.cartons_jaunes), 0)                         as cartons_jaunes,
  count(*) filter (where f.carton_rouge)                     as cartons_rouges
from public.feuille_match f
join public.evenements e
  on e.id = f.evenement_id
 and e.annule_le is null
group by f.club_id, f.joueur_id;

revoke all on public.v_temps_jeu from public, anon, authenticated;
grant select on public.v_temps_jeu to authenticated;

-- ===========================================================================
-- Permissions
-- ===========================================================================

alter table public.feuille_match enable row level security;
revoke all on table public.feuille_match from public, anon, authenticated;

grant select, delete on table public.feuille_match to authenticated;
grant insert (id, club_id, evenement_id, joueur_id, titulaire, minute_entree,
              minute_sortie, buts, passes_d, cartons_jaunes, carton_rouge)
  on table public.feuille_match to authenticated;
grant update (titulaire, minute_entree, minute_sortie, buts, passes_d,
              cartons_jaunes, carton_rouge)
  on table public.feuille_match to authenticated;

-- Un joueur lit SA ligne ; le staff lit celles de ses équipes.
-- `est_le_joueur` lit `joueurs`, `encadre_l_evenement` lit `evenements` :
-- aucune des deux ne relit `feuille_match`, donc `insert … returning` passe.
drop policy if exists "feuille_lecture" on public.feuille_match;
create policy "feuille_lecture"
  on public.feuille_match for select to authenticated
  using (
    public.est_le_joueur(joueur_id)
    or public.encadre_l_evenement(evenement_id)
  );

-- On n'inscrit sur la feuille qu'un joueur rattaché à l'équipe du match :
-- même règle que pour les convocations, et pour la même raison.
drop policy if exists "feuille_ecriture_par_le_staff" on public.feuille_match;
create policy "feuille_ecriture_par_le_staff"
  on public.feuille_match for insert to authenticated
  with check (
    public.encadre_l_evenement(evenement_id)
    and public.convocable_a_l_evenement(evenement_id, joueur_id)
  );

drop policy if exists "feuille_modification_par_le_staff" on public.feuille_match;
create policy "feuille_modification_par_le_staff"
  on public.feuille_match for update to authenticated
  using (public.encadre_l_evenement(evenement_id))
  with check (public.encadre_l_evenement(evenement_id));

drop policy if exists "feuille_suppression_par_le_staff" on public.feuille_match;
create policy "feuille_suppression_par_le_staff"
  on public.feuille_match for delete to authenticated
  using (public.encadre_l_evenement(evenement_id));
