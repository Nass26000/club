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
- Navigation (D64, complétée par D77 et D81) : une barre en haut de chaque écran avec le menu
  **☰**, fermé par défaut, et **le cercle XI** en bas au centre (D81) : un toucher déploie
  les raccourcis en arc autour de lui (staff : Accueil, Calendrier, Entraînement, Effectif,
  Statistiques ; joueur : Accueil, Calendrier, Entraînement, Évolution, Quête) ; ses lignes
  dépendent du rôle actif (D74). Staff : Accueil, Effectif,
  Calendrier, Entraînement, Évaluations, Statistiques, Labo vidéo, et Réglages du club pour
  le responsable. Joueur : Accueil, Calendrier, Entraînement. Sur un ordinateur, l'application s'affiche
  dans un écran de téléphone au centre ; sur un téléphone, en plein écran.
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
  verte devant.
- **Boutons** : `.bouton-principal` vert qui brille, texte noir ; `.bouton-secondaire`
  en verre avec un trait vert en bas ; `.bouton-fleche` carré de verre ; onglets
  (`.onglet-module`) plein vert quand ils sont choisis.
- **Icônes** : `lucide-react` (trait fin). Le ballon, le logo CLUB XI (D82), le cercle XI (D81) et les vignettes
  d'exercice sont dessinés dans `src/components/Icones.tsx`.
- **Logo** (D82, modèle `docs/maquettes/D82-modele-logo.webp`) : « CLUB XI » tout en blanc,
  Montserrat Black Italique, deux virgules vertes (fines aux bouts, épaisses au milieu)
  autour de « XI ». Dans l'application seulement : l'icône du téléphone et celle de
  l'onglet ne changent pas.
- **Navigation** : barre du haut avec le logo et ☰ ; fil d'Ariane « Accueil ›
  Module » ; **cercle XI** en bas au centre (D81, modèle `docs/maquettes/D81-modele-cercle.webp`) :
  3,75 rem, anneau argenté et vert, « XI » blanc entre une virgule orange et une verte
  (l'orange de la charte remplace le jaune du modèle). Au repos, seul le cercle ; un toucher
  ouvre les 5 raccourcis en arc (de 170° à 10°, rayon 7,8 rem) : carré de verre au bord
  vert, icône, nom court ; l'écran en cours allumé en vert. Voile sombre derrière ;
  Échap, un toucher à côté ou un raccourci le referment.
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
