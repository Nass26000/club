-- =====================================================================
-- CLUB XI — 0008 · la taille du joueur, et domicile ou extérieur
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


-- ---------------------------------------------------------------------
-- Domicile ou extérieur
--
-- Les captures affichent « Domicile » ou « Extérieur » sur chaque match à
-- venir, et c'est une information qu'un club suit vraiment : on ne prépare
-- pas un déplacement comme une réception, et le bilan à domicile n'est
-- jamais celui de l'extérieur.
--
-- `lieu` ne suffit pas : c'est du texte libre, et « Stade municipal » ne dit
-- pas si c'est le nôtre. D'où une colonne à part.
--
-- Nullable, et c'est voulu : les matchs déjà saisis n'ont pas l'information,
-- et la deviner serait pire que de l'afficher comme manquante.
-- ---------------------------------------------------------------------

alter table public.evenements
  add column if not exists domicile boolean;

-- Une séance n'est ni à domicile ni à l'extérieur : la question ne se pose
-- que pour un match, et la base le tient plutôt que l'écran.
alter table public.evenements
  drop constraint if exists evenement_domicile_seulement_pour_un_match;
alter table public.evenements
  add constraint evenement_domicile_seulement_pour_un_match
  check (domicile is null or type = 'match');

comment on column public.evenements.domicile is
  'Match à domicile (true) ou à l''extérieur (false). NULL = non précisé, ou séance.';

grant update (domicile) on table public.evenements to authenticated;
grant insert (domicile) on table public.evenements to authenticated;
