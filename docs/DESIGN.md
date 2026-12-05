# CLUB XI — Charte graphique et écrans

Charte figée (décision D4). Aucune couleur hors de ce tableau.

## Couleurs

| Rôle | Nom | Code | Contraste sur fond |
|---|---|---|---|
| Fond principal | Noir profond | `#050A09` | — |
| Cartes et panneaux | Noir vert | `#0F1A17` | — |
| Accent : boutons, sélection, progression | Vert citron XI | `#5AF502` | 13,8:1 |
| Titres et texte | Blanc | `#F2F7F5` | 18,4:1 |
| Texte secondaire, « non évalué » | Gris | `#8A9A95` | 6,8:1 |
| Deuxième série de données | Cyan | `#20DDE8` | 11,9:1 |
| Attention, « incertain » | Orange | `#FFB020` | 10,9:1 |
| Erreur, « indisponible » | Rouge | `#FF4D4F` | 6,1:1 |

Jetons Tailwind (`tailwind.config`) : `fond`, `carte`, `accent`, `texte`, `secondaire`,
`cyan`, `incertain`, `erreur`.

## Typographie (polices gratuites)
- Titres : **Montserrat Black Italique**, en MAJUSCULES.
- Texte courant et chiffres : **Inter** (chiffres tabulaires pour les mesures).

## Règles d'usage
- Bouton vert → texte noir.
- Violet et magenta : marketing uniquement, jamais dans l'application.
- Aucun logo de ligue, de compétition ou de club tiers, y compris sur la carte partageable.
- Pas de test validé → « non évalué » en gris. Marge d'erreur > progrès → « incertain » en orange.
- Mesure affichée : `4,21 s ± 0,05 s` (virgule décimale française, unité, marge).
- **Shorts (D92)** : en haut à droite de tous les écrans (à la place de l'ancien ☰), un
  rond de verre au bord vert avec un clap blanc et plein (vert plein sur la page
  Shorts). Sur la page : deux pilules transparentes arrondies « Club » et « Shorts »
  (choisie : blanche, texte noir, liseré vert) ; le « + » du responsable en bas au
  centre, rectangle blanc arrondi, « + » noir, deux ombres décalées verte et blanche ;
  panneau du bas en verre au bord vert.
- **Actu football (D93)** : cartes d'articles en verre (`.carte-article`), la première en
  pleine largeur, les deux suivantes côte à côte ; photo 3:2 en haut, titre sur 3 lignes
  au plus ; sans photo, l'icône journal (jamais le logo de L'Équipe). Classements et
  journées dans des cadres `.verre`, points en vert gras ; « Voir tout le classement »
  et « Voir les n matchs » en menus déroulants verts (`.menu-deroulant`, petit chevron
  qui se retourne). Aucun logo d'équipe ni de compétition.
- **Mon équipe (D94)** : `.tableau-affichage`, rectangle de verre au bord vert coupé en
  deux par une diagonale verte de 2 px (dégradé en biais à 100°). Titres des moitiés en
  petites capitales vertes ; score dans un `.hexagone-plein` (vert, texte noir), heure
  dans un `.hexagone-vide` (vert pâle, texte vert) ; l'équipe suivie écrite en vert.
- Navigation (D64, D77, D81, puis **D90**) : en haut, le logo (et l'icône des Shorts, D92) ; **le cercle XI**, en
  bas au centre, est le **seul menu** (le ☰ a disparu). Un toucher ouvre un disque de verre
  qui porte **toutes** les entrées du rôle actif (D74), plus « Déconnexion » :
  sans club 4 tuiles, joueur 7, supporter 8, entraîneur 10, responsable 12. Sur un
  ordinateur, l'application s'affiche dans un écran de téléphone au centre, à la taille
  d'un iPhone 12 Pro Max (428 × 926, D91) ; sur un
  téléphone, en plein écran.
- ~~Barre latérale sur ordinateur et tablette ; 4 onglets en bas sur téléphone pour le
  joueur : Accueil, Calendrier, Progression, Profil.~~ Remplacé par D64.

## Style (D77, 1er déc. 2026)

Modèle : deux maquettes de Nassim (Calendrier, Exercices), dans
`docs/maquettes/D77-modele-calendrier.webp` et `D77-modele-exercices.webp`. Appliqué à tous les écrans par
les classes communes de `src/app/globals.css`.

- **Fond** : dégradé vert sombre, une lueur en haut à droite, une plus faible en bas à
  gauche, un faisceau de lumière en biais. Il ne défile pas. Une image de fond (stade)
  viendra plus tard : la poser dans `public/fond/`, puis remplir `--image-fond`.
- **Panneaux** (`.panneau`) : verre sombre, bord vert lumineux, légère lueur verte.
  Petits cadres à l'intérieur : `.verre`. Titre de panneau : `TitrePanneau`, une icône
  verte devant, pleine, dans une petite tuile arrondie teintée de vert (`.tuile-titre`,
  D90).
- **Boutons** : `.bouton-principal` vert qui brille, texte noir ; `.bouton-secondaire`
  en verre avec un trait vert en bas ; `.bouton-fleche` carré de verre ; onglets
  (`.onglet-module`) plein vert quand ils sont choisis.
- **Icônes** (D90, façon Apple) : bibliothèque **Phosphor** (`@phosphor-icons/react`,
  licence MIT), la plus proche des SF Symbols (interdits hors des apps Apple). Un seul
  fichier l'importe : `src/components/Pictos.tsx` ; les écrans importent de lui. Le poids
  suit la taille, comme les SF Symbols : `bold` en dessous de 20 px, `regular` au-dessus ;
  `fill` (plein) pour ce qui est choisi : tuiles du cercle, onglet sélectionné, titre de
  panneau, « J'aime » donné. Le ballon, le logo CLUB XI (D82), le cercle XI (D81) et les
  vignettes d'exercice restent dessinés dans `src/components/Icones.tsx`. Un test
  interdit tout retour de `lucide-react`.
- **Logo** (D82, modèle `docs/maquettes/D82-modele-logo.webp`) : « CLUB XI » tout en blanc,
  Montserrat Black Italique, deux virgules vertes (fines aux bouts, épaisses au milieu)
  autour de « XI ». Dans l'application seulement : l'icône du téléphone et celle de
  l'onglet ne changent pas.
- **Navigation** : barre du haut avec le logo seul ; fil d'Ariane « Accueil ›
  Module » ; **cercle XI** en bas au centre (D81, modèle `docs/maquettes/D81-modele-cercle.webp`) :
  5 rem (agrandi d'un tiers le 5 déc. 2026, avant 3,75 rem ; le grand XI au centre du
  disque, 6,33 rem), anneau argenté et vert, « XI » blanc entre une virgule orange et une verte
  (l'orange de la charte remplace le jaune du modèle). **Menu du cercle (D90)** :
  - un toucher fait sortir du XI un **disque de verre** (flou, bord vert lumineux), avec
    un mouvement de ressort sans rebond (~0,4 s), les tuiles l'une après l'autre ; il
    rentre dans le XI par le même chemin ; voile sombre et flou derrière ;
  - **6 tuiles au plus : en arc** au-dessus du XI (170° à 10°) ; **au-delà : en cercle
    complet** autour d'un grand XI posé au milieu de l'écran (le XI du bas s'efface), en
    partant du haut dans le sens des aiguilles d'une montre ;
  - le rayon grandit avec le nombre de tuiles, juste assez pour qu'aucune tuile (icône et
    nom) n'en touche une autre ; si le disque ne tient pas, tout se réduit d'une même
    échelle (calcul `dispositionDuCercle`, `src/lib/navigation/menu.ts`, testé) ;
  - **tuile** : carré aux coins à 22 % (comme les icônes d'iPhone), en verre, reflet en
    haut, dessin blanc plein ; l'écran en cours : tuile verte, dessin noir, nom vert ;
    Déconnexion : dessin rouge (`erreur`) ; un nom court dessous (14 signes au plus) ;
  - l'e-mail du compte en petit sous le disque ;
  - Échap, un toucher à côté, le grand XI du centre ou une tuile le referment ;
    « Réduire les animations » : simple fondu ; « Réduire la transparence » : verre plein.
- **Calendrier** : pastille verte pour un entraînement, ballon pour un match, légende
  dessinée sous la grille.

## Écrans (numéros E01 à E19, dont E02 supprimé)

Les numéros ne bougent pas, pour que les renvois des autres documents restent justes.
D74 (29 nov. 2026) a supprimé la présence, la bibliothèque de tests comme écran à part et
le choix du club et du rôle : E02 disparaît, E08 devient un onglet, E14 à E16 changent de
contenu.

| N° | Écran | Pour qui | Contenu clé |
|---|---|---|---|
| E01 | Connexion et inscription | Tous | + aide « ajouter à l'écran d'accueil » (iPhone) |
| ~~E02~~ | ~~Choix du club et du rôle actif~~ | — | supprimé (D74) : club rejoint le plus récemment, rôle le plus élevé, pris automatiquement |
| E03 | Accueil staff | Responsable, entraîneur | prochains entraînements et matchs, alertes |
| E04 | Accueil joueur | Joueur | prochain rendez-vous (entraînement ou match), ses résultats |
| E05 | Paramètres du club | Responsable | équipes, saison, invitations, rôles |
| E06 | Liste de l'effectif | Staff | filtres par poste et par équipe |
| E07 | Fiche joueur | Staff, joueur (la sienne) | identité, résultats, rangs, historique, temps de jeu |
| E08 | Onglet « Tests » de l'écran Évaluations (`/evaluations/tests`) | Staff | créer un test, versions, verrouillage — plus un écran à part (D74) |
| E09 | Création d'une journée d'évaluation | Staff | affectation des 3 groupes |
| E10 | Saisie terrain d'un atelier (téléphone) | Entraîneur | gros boutons, hors ligne, indicateur d'envoi |
| E11 | Saisie d'un duel | Entraîneur | deux joueurs, deux résultats |
| E12 | Rapport de la journée | Staff, joueur (le sien) | individuel, collectif, classement interne, export |
| E13 | Calendrier | Tous | équipe et joueur |
| E14 | Programmer un entraînement ou un match (`/evenements/nouveau`) | Staff | date, heure, lieu, objectif ; adversaire et domicile pour un match |
| E15 | Détail d'un entraînement ou d'un match (`/evenements/[id]`) | Tous (bilan et annulation : staff) | bilan, annulation, lien vers la feuille de match |
| E16 | Entraînement (`/entrainement`) | Tous | onglet **Programme** : à venir / passés : date, heure, lieu, objectif, bilan, « annulé » ; bouton « Programmer un entraînement » pour le staff. Onglet **Exercices** (`/entrainement/exercices`, staff, D75) : groupe du jour (joueurs, intensité), entraînement proposé avec durée totale, puces de catégorie, cartes d'exercice, « Créer un exercice » |
| E17 | Marquage vidéo image par image | Entraîneur | lecteur, ◀ ▶ image, marquer départ/arrivée, fps affiché |
| E18 | Feuille de match | Entraîneur | composition, minutes, buts, passes D, cartons |
| E19 | Carte de résultats et partage | Joueur | aperçu image, consentement, partage |

Maquettes détaillées : **À COMPLÉTER** (une capture ou un croquis par écran peut être
déposé dans `docs/maquettes/` ; Claude compare son rendu à la capture).

### Espace joueur (D78)

Modèles : `docs/maquettes/D78-modele-*.webp`. En-tête du joueur (portrait, numéro, nom,
postes, équipe) avec un **bilan des tests** à la place du niveau global ; cinq onglets en
grille, icône au-dessus du libellé ; courbes SVG en vert (`Courbe`, `MiniCourbe`), barre
d'erreur grise à chaque point ; postes sur un petit terrain (`TerrainPostes`). Composants
dans `src/components/evolution/`.

### XI Quête (D79)

Module à onglets (`EnTeteModule`, icônes) : Aujourd'hui, Progression, Exercices, Guide
(Exercices et Guide seulement pour le staff). **Carte de rang** : la lettre du rang dans un
carré au bord vert, son titre en Montserrat Black Italique, la barre des quêtes validées
(vert plein sur fond translucide), trois tuiles en verre (série avec une flamme orange, XP,
titres) et les titres en pastilles vertes. Quête du jour : blocs numérotés en petites
capitales vertes, une ligne en verre par exercice (case à cocher, numéro gris, nom,
séries · repos, volume en vert à droite). Checklist en segments Oui / Non ; l'allègement
s'affiche en orange. Axes de travail en **barres horizontales** (l'axe faible en orange),
jamais de radar. Fiches d'exercice repliables (`<details>`), échelle P1–P10 en 5 × 2 cases,
le palier du joueur en vert plein. Composants : `src/components/quete/`.
