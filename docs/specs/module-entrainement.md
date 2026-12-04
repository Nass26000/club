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
- **E16 `/entrainement`** (dans le menu du cercle XI du staff et du joueur, D90), **E14
  `/evenements/nouveau`** pour programmer, **E15 `/evenements/[id]`** pour le détail, le
  bilan et l'annulation.
- Matrice du PRD §2 : programmer, écrire le bilan, annuler = responsable et entraîneur
  (ses équipes) ; voir = tout membre de l'équipe, joueur compris.

## Hors périmètre

Convocations, réponses, pointage, taux et séries de présence, règle de sélection,
message WhatsApp : **supprimés par D74**. Les tables `convocations` et
`regles_selection` restent en base, intactes et plus lues. · Programmes sur plusieurs
semaines, animations, rattachement d'un entraînement proposé à un entraînement programmé,
partage des exercices entre éducateurs : `docs/IDEES-HORS-PERIMETRE.md`. · Export iCal :
à préciser.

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

1. Entraîneur : cercle XI → Entraînement → « Programmer un entraînement » jeudi 19 h,
   stade municipal, objectif « pressing ». Il apparaît dans « À venir ».
2. Le retrouver dans le calendrier.
3. Le lendemain, écrire le bilan : il passe dans « Passés » avec son bilan.
4. En programmer un autre, l'annuler : il reste, marqué « annulé ».
5. Avec un compte joueur : la même liste, sans bouton.

---

## Onglet Exercices (D75, 30 nov. 2026) — `/entrainement/exercices`

Exigence **XI-10** du PRD. Staff seulement : l'onglet n'est pas montré au joueur, et un
joueur qui force l'adresse revient au Programme. Deux onglets en tête du module
(`.onglet-module`) : **Programme** | **Exercices**.

### De haut en bas

1. **Le groupe du jour** : nombre de joueurs (− / +, de 4 à 30) et intensité (Basse,
   Moyenne, Haute). Gardé sur le téléphone (localStorage), rien n'est envoyé.
2. **Entraînement proposé**, en résumé (une ligne par exercice, durée), puis « Voir et
   modifier » : un exercice par temps — échauffement, technique, tactique, physique (ou
   finition à basse intensité), retour au calme —, « Changer » (le suivant parmi les
   adaptés), « Retirer » / « Remettre », exercices **en plus**, **durée totale**,
   « Recommencer la proposition ». Si aucun exercice n'a l'intensité choisie, le plus
   proche est pris et l'écran le dit ; si aucun n'est jouable, il le dit aussi.
3. **« Créer un exercice »** (bouton vert, texte noir).
4. **Puces de catégorie** qui défilent au pouce : Toutes · Échauffement · Technique ·
   Tactique · Physique · Jeux réduits · Finition · Gardiens · Retour au calme · Mes
   exercices.
5. **Cartes** : catégorie, intensité (1 à 3 barres vertes), **durée fixe**, titre,
   joueurs, objectif ; au toucher, organisation, matériel, déroulement, points de
   coaching, variantes ; « Ajouter à l'entraînement ».

### Règles

- **Adapté** = jouable avec ce nombre de joueurs (entre min et max ; « par groupes » :
  dès le minimum) ET à l'intensité choisie (l'échauffement et le retour au calme vont
  avec toutes). Les non adaptés sont masqués **et comptés** (« Tout afficher »). « Mes
  exercices » les montre tous.
- Catalogue : `src/textes/exercices.ts` (46 exercices, au moins 4 par catégorie, durées
  de 5 à 45 min). Jamais « séance » à l'écran.
- Exercices du coach : table `exercices`, migration 0012, **privée à son auteur** tant
  qu'il est staff du club ; création, suppression, pas de modification en V1. Avant la
  0012, l'écran le dit en orange et le catalogue reste complet.

### Vitesse

Aucun toucher n'attend le réseau : filtres, intensité, nombre de joueurs, « Changer »,
ouvrir une carte se calculent dans le téléphone. Écran d'attente instantané
(`loading.tsx`) au changement d'onglet ; bouton « Enregistrement… » dès le toucher.
Mesure de référence (production, 30 nov.) : ~28 ms par toucher, ~110 ms par onglet.

### Tests

- Unitaires (`tests/unit/exercices.test.ts`) : catalogue complet, bornes, filtre ;
  **couverture** : de 8 à 24 joueurs, chaque catégorie a au moins un exercice adapté à
  chaque intensité, et l'entraînement proposé n'a jamais besoin de l'intensité voisine ;
  formulaire, mémoire.
- Droits (`tests/rls/exercices.test.ts`, 9 tests, verts depuis la 0012 jouée le 30 nov.) : l'auteur crée, relit,
  supprime ; personne d'autre ne voit ni ne supprime ; un joueur ne crée rien ; pas
  d'écriture dans un autre club ; auteur, id et date imposés par la base ; bornes.
- Parcours (`tests/e2e/entrainement.spec.ts`) : régler 14 joueurs en intensité haute,
  « Changer », filtre Tactique, ouvrir une carte, ajouter en plus, réglage gardé après
  rechargement ; créer puis supprimer un exercice quand la 0012 est jouée ; un vrai
  compte joueur n'a ni l'onglet ni l'accès par l'adresse.

