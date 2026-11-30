-- =====================================================================
-- CLUB XI — 0012 · les exercices créés par le coach (D75)
--
-- Le catalogue d'exercices vit dans le code (src/textes/exercices.ts) : il
-- n'a pas besoin de base. Cette table ne garde que les exercices qu'un
-- entraîneur ou un responsable crée lui-même (« Mes exercices »).
--
-- Droits (RLS) — la table est PRIVÉE À SON AUTEUR :
--   · lecture, création, suppression : l'auteur seulement, et seulement tant
--     qu'il est staff actif (entraîneur ou responsable) du club ;
--   · aucune modification en V1 ; aucun accès pour un joueur ni pour anon ;
--   · aucune donnée ne passe d'un club à l'autre.
-- Pas de journal d'audit : un exercice n'est ni une fiche, ni une vidéo, ni
-- une donnée sensible (CLAUDE.md), et son texte libre n'a rien à faire au journal.
--
-- Non destructive : une table, ses politiques, deux index. Retour en arrière :
--   drop table if exists public.exercices;
-- (ce retour en arrière EFFACE les exercices déjà créés par les coachs).
-- Suppose 0001 et 0002 jouées (elle ne dépend pas de 0003 à 0011).
-- =====================================================================

create table if not exists public.exercices (
  id           uuid primary key default gen_random_uuid(),
  club_id      uuid not null references public.clubs (id) on delete cascade,
  cree_par     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- La longueur BRUTE est bornée (pas seulement le texte sans ses espaces).
  titre        text not null check (char_length(titre) between 1 and 60 and btrim(titre) <> ''
                 and titre !~ '[[:cntrl:]]'),
  categorie    text not null check (categorie in (
                 'echauffement', 'technique', 'tactique', 'physique',
                 'jeux_reduits', 'finition', 'gardiens', 'recuperation')),
  duree_min    integer not null check (duree_min between 1 and 120),
  joueurs_min  integer not null check (joueurs_min between 1 and 40),
  joueurs_max  integer not null check (joueurs_max between 1 and 40),
  intensite    text not null check (intensite in ('basse', 'moyenne', 'haute')),
  objectif     text not null default '' check (char_length(objectif) <= 200),
  deroulement  text not null check (char_length(deroulement) between 1 and 1500 and btrim(deroulement) <> ''),
  consignes    text not null default '' check (char_length(consignes) <= 600),
  materiel     text not null default '' check (char_length(materiel) <= 200),
  cree_le      timestamptz not null default now(),

  constraint exercice_joueurs_dans_l_ordre check (joueurs_min <= joueurs_max),
  -- Retours à la ligne permis dans les textes longs, aucun autre caractère de contrôle.
  constraint exercice_textes_sans_controle check (
    objectif !~ '[\x01-\x09\x0B\x0C\x0E-\x1F\x7F]'
    and deroulement !~ '[\x01-\x09\x0B\x0C\x0E-\x1F\x7F]'
    and consignes !~ '[\x01-\x09\x0B\x0C\x0E-\x1F\x7F]'
    and materiel !~ '[\x01-\x09\x0B\x0C\x0E-\x1F\x7F]')
);

create index if not exists exercices_auteur_club
  on public.exercices (cree_par, club_id, cree_le desc);
-- Pour que la suppression d'un club (en cascade) ne parcoure pas toute la table.
create index if not exists exercices_club
  on public.exercices (club_id);

alter table public.exercices enable row level security;

revoke all on table public.exercices from public, anon, authenticated;
grant select, delete on table public.exercices to authenticated;
-- `id`, `cree_par` et `cree_le` ne se choisissent pas : la base les remplit.
grant insert (club_id, titre, categorie, duree_min, joueurs_min, joueurs_max,
              intensite, objectif, deroulement, consignes, materiel)
  on table public.exercices to authenticated;

drop policy if exists "exercice_lecture" on public.exercices;
create policy "exercice_lecture"
  on public.exercices for select to authenticated
  using (
    cree_par = (select auth.uid())
    and (public.a_role(club_id, 'entraineur') or public.a_role(club_id, 'responsable'))
  );

drop policy if exists "exercice_creation" on public.exercices;
create policy "exercice_creation"
  on public.exercices for insert to authenticated
  with check (
    cree_par = (select auth.uid())
    and (public.a_role(club_id, 'entraineur') or public.a_role(club_id, 'responsable'))
  );

drop policy if exists "exercice_suppression" on public.exercices;
create policy "exercice_suppression"
  on public.exercices for delete to authenticated
  using (
    cree_par = (select auth.uid())
    and (public.a_role(club_id, 'entraineur') or public.a_role(club_id, 'responsable'))
  );
