# Questions pour Nassim

Écrit par Claude quand il travaille seul. Une question par point, avec ce qu'il a fait
en attendant la réponse. Rien ici n'est bloquant pour voir la maquette tourner.

> Relis ce fichier au réveil : les réponses orientent les paliers suivants.

---

## 1. L'ordre des paliers — la plus importante

Tu m'as demandé cette nuit la liste de l'effectif (E06), la fiche joueur (E07), la
présence, la feuille de match et les évaluations. Ces fonctions appartiennent aux
**paliers 2 à 5**, pas au palier en cours.

Je les ai donc faites en **maquette** : écrans réels, données fictives, aucune base de
données, aucun rôle, aucune permission (décision D19). C'est l'option réversible : on
peut tout jeter sans rien casser.

**Ce que j'ai besoin de savoir :**
- Est-ce bien une maquette pour décider à quoi doivent ressembler ces écrans, ou
  attendais-tu la vraie fonction ?
- Si c'est la vraie fonction, il faut d'abord le Palier 2 (club, équipes, rôles,
  permissions) : sans lui, il n'existe aucune règle disant qui a le droit de voir quoi.
  Les écrans d'aujourd'hui montrent tout à tout le monde, ce qui est acceptable pour une
  maquette et inacceptable en vrai.
- Garde-t-on le plan (`docs/PLAN.md`) tel quel, ou le réécrit-on autour de ce que tu
  viens de voir ?

## 2. Le club pilote — bloque le Palier 2

Toujours **À COMPLÉTER** dans le PRD : **nom, ville et effectif réel** du club de
Régional 3 (combien de joueurs en seniors R3, combien en réserve).

En attendant, la maquette utilise « CLUB DÉMO », 22 joueurs en seniors R3 et 18 en
réserve, comme tu l'as indiqué. Aucun nom réel.

## 3. Les erreurs types des tests — je les ai inventées

L'erreur type d'un protocole décide de tout : ex aequo au classement, et surtout
« progrès » contre « incertain » (écart > 2 × erreur type). Le PRD dit qu'elle se mesure
entre l'essai à blanc et la semaine 0, donc on ne l'aura pas avant février.

Valeurs provisoires utilisées dans la maquette, à remplacer :

| Test | Unité | Erreur type provisoire |
|---|---|---|
| Sprint 10 m | s | 0,03 |
| Sprint 30 m | s | 0,05 |
| Détente verticale | cm | 1,5 |
| Agilité T-test | s | 0,15 |

**Question :** connais-tu des valeurs publiées pour ces tests chez des seniors amateurs ?
Sinon on garde celles-ci jusqu'à l'essai à blanc du 24 février, et on les remplace par les
vraies — c'est prévu.

## 4. La liste définitive des tests — bloque le Palier 5

Le PRD attend la liste signée par les trois éducateurs. La maquette en montre quatre
(sprint 10 m, sprint 30 m, détente verticale, T-test). Le cadrage en évoque d'autres :
conduite de balle chronométrée, passes sur cible, ateliers par poste.

**Question :** peux-tu obtenir la liste signée avant début février ?

## 5. Le seuil de la règle de sélection — bloque XI-07

Le PRD donne « ex. 70 % sur 4 semaines » comme exemple, pas comme décision.

**Question :** quel seuil, sur quelle durée ? Et est-ce le même pour les seniors R3 et
pour la réserve ?

## 6. Les téléphones Android des éducateurs — bloque le Palier 5

Marques et modèles exacts. Le piège connu : certains Android exportent un ralenti à
30 images/s de lecture alors qu'il a été filmé à 240. L'application sait déjà lire les
deux cadences et les affiche toutes les deux, mais il faut vérifier sur de vrais appareils.

## 7. Ton réseau Wi-Fi à la maison

Vérifié cette nuit : l'ordinateur est en `192.168.1.x` et l'iPhone en `192.168.0.x`.
Deux réseaux séparés, sans doute un répéteur ou une seconde box. Ce n'est pas un défaut
de l'application, mais ça reviendra au Palier 4 quand les notifications devront arriver
sur les téléphones des éducateurs.

**Question :** as-tu un répéteur Wi-Fi ou deux box à la maison ? Si oui, on pourra
brancher le téléphone sur le même réseau que l'ordinateur une bonne fois pour toutes.

## 8. Le classement ne peut pas suivre la règle du PRD à la lettre — décision à prendre

Le PRD dit : « écart entre deux joueurs inférieur à la marge d'erreur → ex aequo ».
C'est impossible à appliquer tel quel, et ce n'est pas un problème de code.

Imagine trois joueurs au T-test : 9,80 s, 9,90 s et 10,00 s, avec une erreur type de
0,15 s. Le premier et le deuxième sont trop proches pour être départagés. Le deuxième et
le troisième aussi. Mais le premier et le troisième sont séparés de 0,20 s, donc bien
départagés. Impossible de donner trois rangs qui respectent les trois règles à la fois.

**Ce que j'ai fait en attendant** (décision D22) : on n'est devancé que par ceux dont on
est sûr qu'ils font mieux. Le rang est donc « 1 + le nombre de joueurs qui font mieux de
plus d'une erreur type ». C'est stable, explicable, et deux mesures identiques sont
toujours ex aequo.

**La question** : est-ce ce que tu veux montrer aux joueurs ? Deux autres options :
- afficher un intervalle : « entre 4e et 9e sur 22 » — plus honnête, moins parlant ;
- ne pas afficher de rang du tout quand l'erreur type est trop grande devant les écarts
  réels — c'est le cas du T-test aujourd'hui, où presque tout le monde est ex aequo.

Ça se tranche dans la spec du Palier 5. C'est la décision la plus importante du
classement interne (XI-01), celle qui décide de ce qu'un joueur lit sur sa carte.

## 9. Le taux de présence compte-t-il les matchs ?

J'ai décidé que **non** (décision D23) : être retenu pour un match est une sélection de
l'entraîneur, pas une présence du joueur. Un joueur assidu mais peu sélectionné ne doit
pas être puni par le chiffre.

À confirmer au Palier 4, parce que ce taux sert ensuite à la règle de sélection (XI-07).

## 10. La maquette ne demande pas de se connecter

`/effectif` et `/joueurs/…` s'ouvrent sans compte, et montrent tout à tout le monde.
C'est volontaire pour une maquette sur données fictives : rien de réel n'y est exposé,
et protéger ces écrans aurait demandé d'inventer des rôles avant le Palier 2.

**À ne pas oublier** : dans la vraie version, la matrice du PRD §2 s'applique — un
joueur ne voit que sa propre fiche (T03), un entraîneur seulement ses équipes, et chaque
accès à une fiche est journalisé. Rien de tout cela n'existe dans la maquette.

## 11. Ce que je n'ai pas eu le temps de faire cette nuit

La consigne « tous les champs modifiables » est faite pour les **joueurs** (chaque
information de la fiche se modifie depuis l'écran). Pas encore pour les équipes, les
séances ni les feuilles de match : elles s'affichent mais ne se modifient pas encore.

**Question :** c'est à faire en priorité, ou on attend la vraie base de données du
Palier 2 pour ne pas construire deux fois ?
