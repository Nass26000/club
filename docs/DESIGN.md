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
| Absent, erreur, « indisponible » | Rouge | `#FF4D4F` | 6,1:1 |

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
- Navigation (D64) : une barre en haut de chaque écran avec le menu **☰**, fermé par
  défaut ; ses lignes dépendent du rôle actif. Sur un ordinateur, l'application s'affiche
  dans un écran de téléphone au centre ; sur un téléphone, en plein écran.
- ~~Barre latérale sur ordinateur et tablette ; 4 onglets en bas sur téléphone pour le
  joueur : Accueil, Calendrier, Progression, Profil.~~ Remplacé par D64.

## Écrans (19)

| N° | Écran | Pour qui | Contenu clé |
|---|---|---|---|
| E01 | Connexion et inscription | Tous | + aide « ajouter à l'écran d'accueil » (iPhone) |
| E02 | Choix du club et du rôle actif | Tous | liste des adhésions |
| E03 | Accueil staff | Responsable, entraîneur | prochaines séances, réponses en attente, alertes |
| E04 | Accueil joueur | Joueur | prochain rendez-vous, convocations, série de présence, seuil de sélection |
| E05 | Paramètres du club | Responsable | équipes, saison, invitations, rôles |
| E06 | Liste de l'effectif | Staff | filtres par poste et par équipe |
| E07 | Fiche joueur | Staff, joueur (la sienne) | identité, résultats, rangs, historique, présence, temps de jeu |
| E08 | Bibliothèque des protocoles | Staff | versions, verrouillage |
| E09 | Création d'une journée d'évaluation | Staff | affectation des 3 groupes |
| E10 | Saisie terrain d'un atelier (téléphone) | Entraîneur | gros boutons, hors ligne, indicateur d'envoi |
| E11 | Saisie d'un duel | Entraîneur | deux joueurs, deux résultats |
| E12 | Rapport de la journée | Staff, joueur (le sien) | individuel, collectif, classement interne, export |
| E13 | Calendrier | Tous | équipe et joueur |
| E14 | Création séance/match + convocations | Staff | bouton « partager sur WhatsApp » |
| E15 | Pointage et bilan de séance | Entraîneur | présent, absent, retard, motif |
| E16 | Tableau de présence de l'équipe | Staff | taux, motifs d'absence |
| E17 | Marquage vidéo image par image | Entraîneur | lecteur, ◀ ▶ image, marquer départ/arrivée, fps affiché |
| E18 | Feuille de match | Entraîneur | composition, minutes, buts, passes D, cartons |
| E19 | Carte de résultats et partage | Joueur | aperçu image, consentement, partage |

Maquettes détaillées : **À COMPLÉTER** (une capture ou un croquis par écran peut être
déposé dans `docs/maquettes/` ; Claude compare son rendu à la capture).
