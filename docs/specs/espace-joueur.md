# Espace joueur « XI Évolution » (D78)

Demande de Nassim du 1er décembre 2026 : construire l'espace du joueur d'après cinq
maquettes (Mon profil, Évaluations, Progression, Entraînement, Plus → Défis & quêtes,
Conseils IA, Recommandations, Statistiques), « avec quelque chose de simulé sur chaque
module », au style D77 et en respectant le formalisme fixé.

Modèles : `docs/maquettes/D78-modele-*.webp`.

## Deux adresses, une seule mise en page

| Adresse | Pour qui | Données |
|---|---|---|
| `/evolution` | le joueur connecté (sa fiche, et seulement la sienne) | **vraies**, lues avec ses droits (RLS) |
| `/demo/evolution` (mêmes onglets que la vraie page, D118) | tout le monde, par son adresse | **fictives** (D19), avec le bandeau « données fictives » |

Les deux pages affichent les mêmes composants (`src/components/evolution/`), nourris par
un même objet `EspaceJoueur` (`src/lib/evolution/types.ts`). La vraie page le construit
depuis la base (`src/lib/evolution/depot.ts`), la maquette depuis
`src/lib/donnees/evolution.ts` en passant par le dépôt de démonstration (D20).

Quand le joueur n'a encore ni fiche reliée ni mesure, la vraie page le dit (« non
évalué », en gris) et propose « Voir un exemple », qui mène à la maquette.

## Ce que montre chaque onglet

En haut, toujours : le portrait (photo ou initiales, numéro, drapeau), « Joueur n° »,
nom, postes, l'équipe, et un **bilan des tests** à la place du « Niveau global 78/100 » :
combien de tests sont **en progrès**, combien **incertains**, combien mesurés, et la date
de la dernière journée.

| Onglet | Contenu | Ce qui remplace ce que la maquette montre et que nos règles interdisent |
|---|---|---|
| **Mon profil** | mes mesures par dimension (mesure brute ± marge, rang) ; mes postes sur un petit terrain ; prochain rendez-vous ; courbe d'un test ; tests en un coup d'œil (dernière mesure, lecture, petite courbe) ; historique des évaluations | barres « 82 » → mesure brute + rang ; radar → postes sur le terrain ; « Recommandation IA » → prochain rendez-vous |
| **Évaluations** | chaque test : dernière mesure ± marge, version, rang, lecture de progression, toutes les mesures datées | notes → mesures |
| **Progression** | quatre tuiles (tests mesurés, en progrès, incertains, journées) ; classement dans l'équipe par test ; courbe au choix du test ; points forts et axes de travail **d'après les rangs** ; historique de progression | niveau, missions, points, objectifs → tuiles de comptage ; « Classement 3e/24 » gardé, par test (XI-01) |
| **Entraînement** | prochains entraînements (date, heure, lieu, objectif), prochain match, lien vers le programme | « Séance du jour » vidéo → prochain entraînement, sans vidéo |
| **Statistiques** | matchs joués, titularisations, minutes, buts, passes décisives, cartons | — |

### Les courbes
Une courbe ne relie que des mesures **du même test et de la même version** (jamais deux
versions : la courbe est par identifiant de protocole). Chaque point porte sa barre
d'erreur (± l'erreur type). L'axe est orienté « meilleur en haut » : pour un temps (plus
bas = meilleur) il est retourné, et la légende le dit.

### Points forts et axes de travail
Calculés à la volée, jamais stockés : un test où le joueur est dans le premier tiers de
son équipe est un point fort ; dans le dernier tiers, ou en recul, un axe de travail.
Sans rang (moins de deux joueurs mesurés), le test n'y figure que s'il est en recul : un
recul déclaré se lit sans classement.

## Ce qui reste hors de la vraie application

Défis & quêtes (points, récompenses), Conseils « IA » et Recommandations sont **hors du
périmètre V1** (`docs/PRD.md` §5). Ils n'ont existé que dans l'onglet « Plus » de la
maquette, **retiré par D118** : l'exemple a les mêmes onglets que la vraie page.

## « Qui es-tu ? » : le joueur choisit sa fiche (D135)

Un compte joueur qui n'est relié à aucune fiche, alors que son club a des fiches libres, est
envoyé sur `/qui-es-tu` par l'accueil, Évolution et Santé. Il y voit les fiches libres de son
club (prénom, nom, postes, numéro), touche « C'est moi » puis « Oui, c'est moi » : la fiche est
reliée tout de suite et il revient à l'accueil, avec tout son espace. Un seul choix ; ensuite
seul le responsable peut délier (sur la fiche : « Fiche choisie par le joueur le … »). Sans fiche
libre, l'écran dit « Ta fiche n'est pas encore créée ». « Je ne suis pas dans la liste » ramène
à l'accueil (`/accueil?fiche=plus-tard`) sans le renvoyer sur « Qui es-tu ? », avec un bouton
« Choisir ma fiche » pour plus tard. Un joueur déjà relié qui ouvre `/qui-es-tu` revient à
l'accueil. La base décide de tout (0033).

## Droits

Pour XI Évolution, aucune table ni politique ne change (« Qui es-tu ? » ajoute seulement deux
fonctions, migration 0033, D135). La vraie page lit avec les
droits du joueur : sa fiche (`joueurs.user_id = moi`), ses mesures publiées, les
événements de ses équipes, son temps de jeu. L'accès à la fiche est journalisé comme sur
la fiche (`journaliserAccesFiche`, que la base ignore pour sa propre fiche). L'adresse
ne prend aucun identifiant de joueur : on ne peut pas demander l'espace d'un autre.

## Navigation

Le joueur reçoit **« Évolution »** dans le menu du cercle XI (D90 ; le ☰ et la barre
du bas ont disparu). Le titre de l'écran reste « XI Évolution ». L'accueil du joueur garde « Mes
résultats » et gagne un lien vers son espace.

## Critères de recette
- Étant donné un joueur relié à sa fiche et sans mesure, quand il ouvre `/evolution`,
  alors il voit son nom et « non évalué », jamais un chiffre inventé.
- Étant donné un joueur, alors son menu et sa barre du bas proposent XI Évolution, et
  ceux du staff non.
- Étant donné la maquette, alors chaque onglet (les mêmes que la vraie page, D118) affiche du
  contenu, le bandeau « données fictives » est là, et aucune note sur 100 n'apparaît.
- Courbe, bilan, points forts, historique : fonctions pures, testées
  (`tests/unit/evolution.test.ts`).
- « Qui es-tu ? » (D135) : étant donné un joueur qui vient de rejoindre le club et des fiches
  libres, quand il arrive sur l'accueil, alors il est envoyé sur `/qui-es-tu` ; il ne voit que les
  fiches libres de son club ; après « C'est moi » puis « Oui, c'est moi », son accueil, son
  Évolution et sa Santé s'ouvrent, et chaque module de son menu s'affiche sans erreur
  (`tests/e2e/qui-es-tu.spec.ts`).
- Il ne choisit qu'une fois, jamais une fiche prise, archivée, d'une autre équipe (adhésion
  d'équipe) ou d'un autre club ; l'entraîneur, l'ancien joueur et l'anonyme ne peuvent rien ; le
  choix est journalisé et le responsable peut délier (`tests/rls/fiche-choisie.test.ts`).
- « Je ne suis pas dans la liste » le ramène à l'accueil sans le renvoyer sur « Qui es-tu ? ».

