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
| `/demo/evolution` | tout le monde, par son adresse | **fictives** (D19), avec le bandeau « données fictives » |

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
| **Plus** (maquette seulement) | Défis & quêtes, Conseils, Recommandations, Statistiques | voir plus bas |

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
périmètre V1** (`docs/PRD.md` §5 : M09 missions/XP, propositions par IA, M08 santé).
Conformément à `CLAUDE.md` (« propose-la et note-la, ne la code pas »), ils n'existent
**que dans la maquette**, avec des données fictives et une pastille « Maquette ». Ils ne
s'appuient ni sur la présence (supprimée par D74), ni sur la santé (M08), ni sur des
capteurs (D3). Les « conseils » de la maquette sont écrits à partir des rangs du joueur
fictif, pas par une IA. Les couleurs des défis spéciaux sont prises dans la charte
(orange, cyan, vert) : ni violet ni magenta.

## Droits

Aucune table, aucune migration, aucune politique ne change. La vraie page lit avec les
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
- Étant donné la maquette, alors chaque onglet et chaque rubrique de « Plus » affiche du
  contenu, le bandeau « données fictives » est là, et aucune note sur 100 n'apparaît.
- Courbe, bilan, points forts, historique : fonctions pures, testées
  (`tests/unit/evolution.test.ts`).
