-- =====================================================================
-- CLUB XI — 0008 · la taille du joueur
--
-- La règle de mise en page du 27 novembre (docs/specs/mise-en-page.md)
-- demande que chaque information des captures se retrouve dans le bon
-- module. Une seule manquait au modèle : la taille.
--
-- Elle mérite sa colonne : elle se mesure une fois, elle ne se devine
-- pas, et elle éclaire une mesure physique. Elle reste facultative — un
-- club qui ne l'a pas prise ne doit pas être bloqué, et l'écran affiche
-- alors « non renseignée » plutôt qu'un zéro.
-- =====================================================================

alter table public.joueurs
  add column if not exists taille_cm integer;

-- Bornes larges et humaines : on refuse l'absurde (une taille de 3 cm ou
-- de 3 mètres vient d'une faute de frappe), pas le rare.
alter table public.joueurs
  drop constraint if exists joueur_taille_plausible;
alter table public.joueurs
  add constraint joueur_taille_plausible
  check (taille_cm is null or taille_cm between 120 and 230);

comment on column public.joueurs.taille_cm is
  'Taille en centimètres, mesurée une fois. Facultative : NULL = non renseignée.';

-- Les droits d'écriture : la même liste que les autres champs de la fiche,
-- donc le staff qui modifie la fiche peut la renseigner.
grant update (taille_cm) on table public.joueurs to authenticated;
grant insert (taille_cm) on table public.joueurs to authenticated;
