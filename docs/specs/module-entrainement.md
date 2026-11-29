# Spécification — Module Entraînement

> Rédigée le 29 novembre 2026, après la décision D74 : le module Présence est supprimé,
> l'Entraînement prend sa place dans le menu. Aucune migration : tout existe déjà dans la
> table `evenements` (migration 0005).

## Objectif

Un entraîneur voit d'un coup d'œil les entraînements de son équipe, à venir et passés, et
en programme un nouveau en quelques secondes depuis son téléphone. Le joueur voit la même
liste pour savoir quand et où il s'entraîne.

## Exigences couvertes

- **M05-F01 à F03** (partie entraînement) et **XI-09** du PRD : liste, programmation,
  bilan, annulation. Critères de recette : `docs/PRD.md` §3, « Entraînements et
  calendrier ».
- **E16 `/entrainement`** (dans le menu ☰ du staff et du joueur), **E14
  `/evenements/nouveau`** pour programmer, **E15 `/evenements/[id]`** pour le détail, le
  bilan et l'annulation.
- Matrice du PRD §2 : programmer, écrire le bilan, annuler = responsable et entraîneur
  (ses équipes) ; voir = tout membre de l'équipe, joueur compris.

## Hors périmètre

Convocations, réponses, pointage, taux et séries de présence, règle de sélection,
message WhatsApp : **supprimés par D74**. Les tables `convocations` et
`regles_selection` restent en base, intactes et plus lues. · Contenu des entraînements
(exercices, programmes) : `docs/IDEES-HORS-PERIMETRE.md`. · Export iCal : à préciser.

## Données

Table `evenements`, lignes `type = 'seance'` : `date`, `heure`, `lieu`, `objectif`,
`bilan`, `annule_le`. En base le type reste `seance` ; à l'écran, le mot est toujours
**« Entraînement »**, jamais « Séance ». Les droits sont ceux de la migration 0005 :
lecture par qui voit l'équipe (`voit_l_equipe`), écriture par qui l'encadre
(`encadre_l_equipe`).

## Écran E16 `/entrainement`

- En-tête de module avec l'équipe active.
- **À venir** (du plus proche au plus lointain), puis **Passés** (du plus récent au plus
  ancien). Chaque ligne : date, heure, lieu, objectif ; pour un passé, le bilan
  (staff seulement, comme sur E15 : « visible du staff seulement »). Au-delà des 20
  passés les plus récents, l'écran le dit.
- Un entraînement annulé reste à sa place, marqué **« annulé »**.
- Staff seulement : bouton vert **« Programmer un entraînement »** (texte noir) qui ouvre
  E14 avec le type déjà choisi.
- Une ligne mène à E15.

## Cas limites

- **Aucun entraînement** → un message le dit et, pour le staff, propose d'en programmer
  un ; jamais une liste vide muette.
- **Entraînement passé sans bilan** → « pas de bilan », jamais un texte inventé.
- **Joueur sans équipe** → message clair, aucune donnée d'une autre équipe.
- **Le jour même** → l'entraînement est dans « À venir » jusqu'à la fin de la journée.
- **Joueur qui force l'adresse de E14** → renvoyé ; et même par l'API, la base refuse.

## Tests

- **Unitaires** : tri à venir / passés (bornes du jour même), libellés « annulé » et
  « pas de bilan », aucun « Séance » dans `src/textes/fr.ts`.
- **Permissions, positif et négatif** : l'entraîneur programme pour **ses** équipes
  seulement ; le joueur lit ceux de ses équipes et n'écrit rien ; isolement entre deux
  clubs ; visiteur non connecté muet.
- **Parcours** : programmer un entraînement, le retrouver dans « À venir » et dans le
  calendrier ; l'annuler ; écrire un bilan ; ouvrir l'écran avec un compte joueur, sans
  bouton de programmation.

## Vérification de bout en bout

1. Entraîneur : menu ☰ → Entraînement → « Programmer un entraînement » jeudi 19 h,
   stade municipal, objectif « pressing ». Il apparaît dans « À venir ».
2. Le retrouver dans le calendrier.
3. Le lendemain, écrire le bilan : il passe dans « Passés » avec son bilan.
4. En programmer un autre, l'annuler : il reste, marqué « annulé ».
5. Avec un compte joueur : la même liste, sans bouton.
