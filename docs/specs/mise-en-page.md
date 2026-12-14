# Mise en page — la règle incontournable

> Fixée par Nassim le 27 novembre 2026, à partir de 36 captures d'EA FC 26 (mode
> Carrière Manager, OM). Elle complète la charte de `docs/DESIGN.md`, qui portait
> les couleurs et les polices mais laissait les maquettes « À COMPLÉTER ».

## La règle

**Chaque information visible sur les captures doit se retrouver dans CLUB XI, dans le
module qui lui revient — et dans aucun autre.** La mise en page des captures est le
modèle : en-tête à onglets, vue terrain, cartes de joueur, listes à colonnes,
sous-onglets.

Cette règle porte sur **la forme et le rangement**, pas sur le fond. Les règles non
négociables de `CLAUDE.md` tiennent toujours, et deux d'entre elles contredisent ce que
les captures affichent :

| Ce que la capture affiche | Ce que CLUB XI affiche à la place | Pourquoi |
|---|---|---|
| Note globale (90, 92, 89…) | la mesure brute + unité + marge : `4,21 s ± 0,05 s` — **sauf dans le module Effectif (D67)** : note sur 99 saisie par le staff, jamais calculée | « Aucune note globale, aucun score sur 100 » (`CLAUDE.md`). C'est la colonne vertébrale du produit : une note moyenne cache ce qu'on a mesuré et ce qu'on ignore. |
| Radar RAP · TIR · PAS · DRI · DÉF · PHY | la liste des dimensions mesurées, chacune avec sa valeur et sa marge ; « non évalué » en gris pour les autres | Un radar oblige à ramener chaque axe sur une échelle commune — donc à fabriquer un score. |
| Logos de clubs et de ligues | rien | « Aucun logo de ligue, compétition ou club tiers » (`CLAUDE.md`). |

Le reste de la mise en page est repris tel quel.

---

## Correspondance capture → module

### En-tête (toutes les captures)

`(logo) Équipe | **Gestion d'équipe** | Équipe · Tactiques · Missions` avec `L1` `R1`.

→ **Tous les écrans.** Un en-tête commun : le nom du module en gras, ses sous-onglets à
droite, et le club actif. C'est ce qui manquait le plus : aujourd'hui chaque écran est
une colonne de panneaux sans repère de navigation.

Au-dessus de cet en-tête, la barre de l'application porte le logo ; on passe d'un module
à l'autre par le **cercle XI**, en bas au centre (D64, remplacé par D81 et D90). Les captures n'en ont pas : c'est une demande de Nassim, du
29 novembre. L'en-tête de module garde son rôle : les sous-onglets **à l'intérieur** d'un
module.

### Vue terrain avec les joueurs placés (capture 1)

Onze cartes posées sur un terrain, par ligne : gardien en bas, défenseurs, milieux,
attaquants. Chaque carte porte le numéro, le nom, l'état de forme et un pictogramme.

→ **E18 feuille de match** (la composition) et **E06 effectif** (une vue « terrain » en
plus de la liste). La position vient des **postes** du joueur, pas d'un dispositif
tactique : CLUB XI ne gère pas de tactique.

### Bandeau « Remplaçants » et « Réservistes » (captures 1 et 36)

→ **E18 feuille de match.** Les joueurs de l'équipe portés sur la feuille sans être
titulaires, puis le reste de l'effectif disponible (D74 : plus de convocations).

→ **E06 effectif, onglet « Gestion d'équipe »** (29 nov., D66) : le terrain des
titulaires, puis les bandeaux Remplaçants et Réservistes, lus sur la feuille du prochain
match. Les deux flèches à côté d'un joueur lancent son remplacement ; un appui sur lui,
bref ou prolongé (D115), ouvre sa **fenêtre** (capture 2) : photo, nom, drapeau,
postes, pied, âge, taille, profil mesuré et temps de jeu (la présence en est retirée
par D74).

### Carte joueur (capture 2)

Photo, postes, drapeau, puis : Énergie, Moral, Pied, Type d'accélération, Rôle,
Objectif, Taille · Âge, Rapidité, Tirs, Passes, Dribbles, Défense, Physique, Gestes
techniques, Styles de jeu.

→ **E07 fiche joueur.** Ce que CLUB XI connaît et affiche :

| Capture | CLUB XI |
|---|---|
| Photo, nom, drapeau | photo (stockage privé du club), nom, numéro, drapeau et pays de nationalité — ajoutés le 29 nov. (D65) ; sans photo, les initiales |
| Postes (AG · AD · MG) | `joueurs.postes`, déjà là |
| Pied | `joueurs.pied_fort`, déjà là |
| Âge | calculé depuis `date_naissance`, déjà là |
| Énergie, Moral, Tranchant | **rien** : ce sont des jauges de jeu. L'équivalent honnête est le **temps de jeu**, déjà sur la fiche (la série et le taux de présence qui l'accompagnaient sont supprimés par D74) |
| Rapidité, Tirs, Dribbles… | le bloc **Profil mesuré** : une ligne par dimension que le club mesure, avec la valeur brute et sa marge, et « non évalué » en gris pour les autres. Les AXES du radar sont donc repris — ce sont les dimensions choisies par le club — mais pas la façon de les tracer. Une dimension sans mesure n'est pas un axe court : un radar dessinerait un creux, et on lirait une faiblesse là où il n'y a qu'une absence de mesure |
| Taille | à ajouter au modèle : utile, mesurée une fois, jamais devinée |

### Rôles familiers (captures 25 à 35)

Deux colonnes : le rôle, son poste, ses objectifs.

→ **E07 fiche joueur.** Dans CLUB XI, le « rôle » est le **poste**, et les « objectifs »
n'existent pas (pas de tactique). On affiche donc les postes du joueur, dans l'ordre
canonique, avec le nombre de matchs joués à chacun — une information que la feuille de
match donne déjà et que personne ne regarde aujourd'hui.

### Écran Tactiques (captures 3 à 13)

Dispositif, style de construction, approche défensive, présélections, rôles et objectifs
par joueur, 29 dispositifs.

→ **Module Effectif, onglets Tactique et Consignes (D72, 29 nov. 2026).** Tactiques
nommées par équipe (une active), présélection ◀ ▶, dispositif, style de construction et
approche défensive en menus déroulants, aperçu du terrain ; consignes d'équipe qui
déplacent les joueurs ; rôles par case avec zone d'activité en vert. Le radar, le rose et
les logos des captures ne sont pas repris.

### Classement de la ligue (capture 14)

Pos · Club · Joués · Vict. · Nul · Défaite · BP · BC · DB · Pts · À venir.

→ **Nouveau module « Résultats du club ».** CLUB XI ne connaît pas le classement de la
ligue (il faudrait saisir les résultats des autres clubs), mais il connaît **les siens** :
joués, gagnés, nuls, perdus, buts pour, buts contre, différence. Même tableau, une seule
ligne : la nôtre. Le PRD §4 cite le classement comme indicateur « suivi sans objectif ».

### Statistiques joueurs (captures 15 à 17)

Sous-onglets : Meilleurs buteurs · Passes d. · Invincibilité · Cartons jaunes · Cartons
rouges. Colonnes : Joueur · Équipe · Buts · Matchs.

→ **Nouveau module « Statistiques du club ».** Tout vient de la feuille de match (XI-08),
déjà en base : buts, passes décisives, cartons, minutes. L'« invincibilité » devient
**les matchs sans but encaissé**, qu'on connaît par le score. C'est le module qui manquait
le plus : la feuille de match se remplit, et rien ne la relit.

### Calendrier en grille mensuelle (capture 18)

Une grille par mois, le résultat dans la case, le prochain match en surbrillance, les
onglets de mois en haut.

→ **E13 calendrier**, pour les matchs et les entraînements. La liste des entraînements,
elle, a son module : **E16 Entraînement** (D74). Avant la grille, c'était une liste. La grille mensuelle est meilleure sur
téléphone pour voir venir, et elle montre les résultats passés d'un coup d'œil.

### Finances (captures 19 à 24)

Budget, revenus, dépenses, billetterie, maillots, masse salariale, mercato.

→ **Hors périmètre, entièrement.** Le PRD ne contient aucune gestion financière, et un
club de R3 n'en veut pas dans l'outil qui mesure ses joueurs. Noté dans
`docs/IDEES-HORS-PERIMETRE.md`.

---

## Ce que cette règle ajoute au modèle

Deux colonnes, dans la migration `0008` :

- `joueurs.taille_cm` — la taille, mesurée une fois, jamais devinée ;
- `evenements.domicile` — à domicile ou à l'extérieur. `lieu` ne suffisait pas : c'est
  du texte libre, et « Stade municipal » ne dit pas si c'est le nôtre. La base refuse
  cette colonne sur un entraînement : la question ne se pose que pour un match.

Tout le reste existe déjà — c'est l'affichage qui manquait.
