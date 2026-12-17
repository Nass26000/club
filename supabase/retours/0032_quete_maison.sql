-- =====================================================================
-- CLUB XI — retour en arrière de la 0032 (XI Quête à la maison, D130)
--
-- Remet la règle des numéros 1 à 100 (0013) et l'XP des 100 exercices (0014).
-- Refuse de s'appliquer si une journée porte déjà un exercice de ballon
-- (n° 101 et plus) : rien n'est effacé, il faut décider d'abord quoi en faire.
-- À jouer D'UN BLOC. Ce fichier n'est PAS une migration.
-- =====================================================================

begin;
set local lock_timeout = '3s';

do $$
begin
  if exists (select 1 from public.quete_journees where not (100 >= all (exercices))) then
    raise exception 'Des journées portent des exercices n° 101 et plus : retour refusé, rien n''est changé.';
  end if;
end
$$;

alter table public.quete_journees drop constraint if exists quete_journee_exercices;
alter table public.quete_journees
  add constraint quete_journees_exercices_check check (
    cardinality(exercices) <= 20
    and array_position(exercices, null) is null
    and 1 <= all (exercices) and 100 >= all (exercices)
    and public.quete_sans_doublon(exercices)
  );

create or replace function public.quete_xp_exercice(p_numero integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce((array[
    10, 8, 14, 12, 10, 18, 20, 16, 14, 12,
    8, 12, 14, 10, 10, 10, 10, 18, 10, 18,
    12, 12, 14, 16, 16, 16, 10, 12, 14, 20,
    10, 12, 16, 12, 12, 20, 22, 28, 20, 14,
    14, 14, 16, 16, 22, 14, 16, 16, 26, 10,
    16, 14, 30, 12, 20, 22, 10, 10, 14, 16,
    12, 12, 18, 12, 8, 18, 20, 22, 14, 14,
    20, 20, 20, 20, 22, 12, 12, 14, 16, 16,
    20, 22, 16, 12, 12, 14, 12, 10, 10, 18,
    10, 16, 20, 22, 26, 26, 24, 28, 28, 14
  ])[p_numero], 0);
$$;

revoke all on function public.quete_xp_exercice(integer) from public, anon, authenticated;

commit;

select 'OK : la 0032 est retirée' as resultat;
