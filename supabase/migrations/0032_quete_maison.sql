-- =====================================================================
-- CLUB XI — 0032 · XI Quête : trois exercices au plus, tous à la maison (D130)
--
-- Demande de Nassim (17 décembre 2026) : la quête du jour compte trois
-- exercices au plus, faisables depuis la maison ; les exercices de terrain
-- sont retirés ; le ballon entre dans la quête, dans un petit espace
-- (section XII, n° 101 à 110 ; le catalogue vit dans le code :
-- src/textes/quete-exercices.ts).
--
-- La base connaît deux choses du catalogue, qu'il faut élargir :
--   · `quete_journees.exercices` n'acceptait que les numéros 1 à 100 (0013) :
--     la règle passe à 1 à 120 (de la place pour la suite) ;
--   · `quete_xp_exercice` (0014, pour le classement) donnait l'XP des 100
--     exercices : elle donne aussi celle des n° 101 à 110. Les 100 premières
--     valeurs ne changent pas : les journées déjà validées gardent leurs points.
--     Un test unitaire vérifie que ces valeurs sont exactement celles du
--     catalogue (tests/unit/quete-classement.test.ts).
--
-- Non destructive : aucune donnée touchée, rien d'ouvert à `anon`, aucun
-- droit nouveau. Suppose 0013 et 0014 jouées. TOUT OU RIEN : joué d'un bloc.
-- Retour en arrière : supabase/retours/0032_quete_maison.sql
-- =====================================================================

begin;
set local lock_timeout = '3s';

-- 1. Les numéros acceptés : 1 à 120. La règle d'origine n'a pas de nom écrit
--    (contrainte de colonne) : on la retrouve par son texte.
do $$
declare
  v_nom text;
  v_retirees integer := 0;
begin
  for v_nom in
    select conname
    from pg_constraint
    where conrelid = 'public.quete_journees'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%cardinality(exercices) <= 20%'
  loop
    execute format('alter table public.quete_journees drop constraint %I', v_nom);
    v_retirees := v_retirees + 1;
  end loop;
  -- Une seule règle attendue (ou la nôtre, si la 0032 est rejouée) : sinon on
  -- arrête tout, plutôt que de laisser deux règles qui se contredisent.
  if v_retirees <> 1 then
    raise exception '0032 : % règle(s) des exercices trouvée(s) au lieu d''une : rien n''est changé.', v_retirees;
  end if;
end
$$;

alter table public.quete_journees
  add constraint quete_journee_exercices check (
    cardinality(exercices) <= 20
    and array_position(exercices, null) is null
    and 1 <= all (exercices) and 120 >= all (exercices)
    and public.quete_sans_doublon(exercices)
  );

-- 2. L'XP des exercices : les 100 du protocole, puis le ballon (101 à 110).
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
    10, 16, 20, 22, 26, 26, 24, 28, 28, 14,
    10, 14, 18, 14, 10, 10, 12, 14, 12, 16
  ])[p_numero], 0);
$$;

revoke all on function public.quete_xp_exercice(integer) from public, anon, authenticated;

commit;

select 'OK : la 0032 est jouée ; la quête accepte le ballon à la maison' as resultat;
