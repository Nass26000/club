# Idées hors périmètre

Ce que Nassim demande et qui sort de `docs/PRD.md`. Noté ici, pas codé — règle de
`CLAUDE.md` et décision D43.

Rien n'est perdu : cette liste se relit à la fin de la V1, quand on décidera de la suite.

---

## 26 novembre 2026 — les visuels de présentation

Nassim a montré seize visuels d'un CLUB XI beaucoup plus large que la V1. Ils dessinent
un produit crédible et ambitieux. Presque tout y est **déjà prévu comme hors V1** par le
PRD §5, qui dit « ne pas coder ».

### Ce qui est hors périmètre, et où c'est écrit

| Module du visuel | Où le PRD l'exclut | Ce qu'il faudrait pour le faire |
|---|---|---|
| Analyse vidéo IA, caméra embarquée, détection d'actions | §5 « M06 analyse vidéo IA », « caméras et capteurs » | un modèle de vision, du matériel, de l'hébergement vidéo lourd : un projet en soi |
| ~~Préparation tactique, compositions, plans de jeu, zones d'influence~~ — **entré dans le périmètre par D68 et D72** (29 nov. 2026) | §5 « M03 tactique » | un éditeur de terrain, un modèle de données tactique |
| ~~Contenu des entraînements : bibliothèque d'exercices, animations, programmes~~ — **la bibliothèque d'exercices est entrée dans le périmètre par D75** (30 nov. 2026) ; les animations et les programmes sur plusieurs semaines restent dehors | §5 « M04 performance physique » (pour la charge) | du contenu pédagogique à produire, pas seulement du code |
| Santé, blessures, rééducation, nutrition, hydratation — **les repas (kcal), le poids, l'IMC et les pas du joueur sont entrés par D83** (3 déc. 2026), privés au joueur ; blessures, rééducation et hydratation restent dehors | §5 « M08 santé/nutrition » | **données de santé** : un cadre RGPD bien plus lourd que le reste (TRD §9 dit « pas de données de santé ») |
| XI Évolution : niveaux, XP, missions, quêtes, récompenses | §5 « M09 missions/XP » (les séries de présence, seules prévues en V1, sont supprimées par D74) | un moteur de progression et du contenu |
| Espace supporter, Shorts, actualités du club | §5 « P01 Shorts et espace supporter » | modération, hébergement vidéo, audience publique |
| Finances, cotisations, licences, documents, logistique | §5 « M07 administration/finances » | comptabilité, conservation de documents |
| Rôles préparateur physique, staff médical, communication | §5 « autres rôles » | une matrice de permissions à réécrire |
| Rôle parent | §2 « hors V1 (obligatoire avant toute vente aux académies) » | consentement parental, comptes liés |

### Deux points qui ne sont pas une question de périmètre, mais de principe

Ceux-là demandent une **décision de Nassim**, pas seulement du temps.

**1. Les notes globales sur 100.** Les visuels affichent partout « 78/100 », « 82/100 »,
« Performance 8,2/10 », et des radars Technique 83 / Physique 78 / Mental 85.

`CLAUDE.md` l'interdit en règle non négociable : *« Aucune note globale, aucun score sur
100. On affiche la mesure brute + unité + marge d'erreur. »* Et `docs/PRD.md` §3 ajoute
**EVAL-F06** : *« aucun score brut présenté comme étalonné »*.

Ce n'est pas une contrainte technique, c'est la promesse du produit. Un « 82/100 » qui
agrège vitesse, mental et tactique ne repose sur rien de mesurable : c'est ce que fait un
jeu vidéo. Tout le protocole de preuve de CLUB XI — mesure brute, marge d'erreur, progrès
seulement si l'écart dépasse deux fois l'erreur type — existe pour dire le contraire :
*voici ce qu'on a mesuré, voici ce qu'on ne sait pas.*

Un club peut vérifier « 4,21 s ± 0,05 s au sprint 30 m ». Personne ne peut vérifier un 82.

**À trancher** : soit la règle tient et les visuels évoluent, soit tu décides que la note
globale est le produit — et il faut alors réécrire le PRD, le TRD et la charte, et
assumer qu'on ne pourra plus prouver de progression. Je ne peux pas coder les deux.

**2. Les logos de championnats et les joueurs réels.** Les visuels montrent Ligue 1,
Premier League, LaLiga, Serie A, Bundesliga, Champions League, et des images de joueurs
professionnels identifiables.

`CLAUDE.md` : *« Aucun logo de ligue, compétition ou club tiers, y compris sur la carte
partageable. »* Ce n'est pas qu'une règle de charte : ce sont des marques déposées et des
droits à l'image. Les afficher dans un produit vendu expose le club et toi.

**À trancher** : ces écrans restent du visuel de présentation, ou il faut des licences.

---

## Ce qui est fait à la place

Tout ce que le PRD contient et qui n'existait pas encore, construit module par module :
présence et convocations (supprimées depuis par D74), feuille de match, centre
d'évaluation, mesure vidéo rattachée aux tentatives, classement interne, carte partageable, accueils staff et joueur.

C'est la V1 promise au club pilote, et c'est elle qui doit tenir le 3 mars.

> Rappel de la règle du PRD §5 : aucune fonction ajoutée pendant les paliers sans en
> retirer une de même taille.

## Ce que les 36 captures d'EA FC montrent et que CLUB XI ne fera pas

Notées le 28 novembre 2026, à partir de la règle de mise en page
(`docs/specs/mise-en-page.md`). Elles sont réalisables, elles ne sont pas au PRD.

- **Gestion tactique** (captures 3 à 13) : dispositif parmi 29, style de construction,
  approche défensive, présélections, rôle et objectif par joueur. C'est un jeu de
  manager ; le PRD §5 l'exclut. Seule la **vue terrain** a été reprise, pour la
  composition — et la position vient du poste, pas d'un dispositif.
- **Finances** (captures 19 à 24) : budget, billetterie, ventes de maillots, masse
  salariale, coûts de déplacement, transferts, mercato. Rien de tout cela n'est au PRD,
  et un club de R3 ne veut pas sa comptabilité dans l'outil qui mesure ses joueurs.
- **Classement de la poule** (capture 14) : il faudrait saisir à la main les résultats
  des autres clubs chaque semaine. Le module Statistiques donne **notre** ligne — joués,
  G, N, P, BP, BC, DB, points — ce qui est l'information utile sans le travail de saisie.
- **Note globale et radar** (toutes les cartes joueur) : refusés par principe, pas par
  manque de temps. Voir `docs/specs/mise-en-page.md`.

---

## 29 novembre 2026 — ce que D74 a retiré

Nassim a retiré du menu et de l'application le **suivi de présence** : convocations,
réponses et motifs, pointage, taux et séries de présence, seuil de sélection, message
WhatsApp. Les données déjà en base sont gardées, invisibles : si l'idée revient, elle
repart de là, sans rien perdre. À rouvrir seulement sur demande de Nassim.

---

## 30 novembre 2026 — après D75 (exercices d'entraînement)

Deux suites possibles, à décider par Nassim, pas codées :

- **Rattacher l'entraînement proposé à un entraînement programmé** : aujourd'hui, il est
  gardé sur le téléphone du coach. Le rattacher demanderait une table de plus (les
  exercices d'un entraînement) et permettrait au joueur de voir le contenu prévu.
- **Partager ses exercices avec les autres éducateurs du club** : aujourd'hui, « Mes
  exercices » est privé à son auteur. Le partager demande de décider qui modifie et qui
  supprime un exercice partagé.

