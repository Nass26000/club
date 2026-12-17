# XI Quête : le protocole de montée en niveau (D79)

Demande de Nassim du 2 décembre 2026 : un nouveau module avec le contenu du document
`docs/reference/Le-Systeme-100-exercices-football.pdf` (66 pages). Décision : `docs/DECISIONS.md`, D79.

## Ce que c'est

Un travail physique **à faire chez soi, sans matériel**, 15 à 40 minutes par jour. Chaque
jour, une **quête** : on la valide, on gagne de l'XP ; assez de quêtes validées font monter
de **palier** (10 paliers, de × 1,0 à × 4,0 du volume de base) et de **rang** (E, D, C, B,
A, S). Une série de jours consécutifs multiplie l'XP et donne des titres ; un jour manqué
coûte la série, jamais le palier.

## Qui voit quoi

| Qui | Ce qu'il voit |
|---|---|
| Le joueur (`/quete`) | sa carte de rang, sa quête du jour, le classement, sa progression, les exercices à la maison, le guide (son suivi santé est le module `/sante`, D124) |
| L'entraîneur, le responsable (`/quete`) | le classement (des totaux, les équipes qu'il encadre et le club), les exercices à la maison et le guide ; **jamais** les journées, les tests ni le suivi santé d'un joueur |
| Tout le monde (`/demo/quete`) | la maquette : un joueur fictif au rang C, bandeau « données fictives » |

Garanti par la base (RLS, migrations `0013_quete.sql` et `0014_quete_classement.sql`) :
chaque journée et chaque test sont à leur joueur, et à lui seul ; seuls ses totaux sortent,
par le classement (D80), nommés s'il l'accepte.

## Les onglets

| Onglet | Contenu |
|---|---|
| **Quête** (`?onglet=aujourdhui`, D127) | façon « fenêtre du système » (D126) : en haut, les cartes « Quête du jour » (exercices restants, anneau « faits / total ») et « Quêtes bonus », qui défilent ; une visite guidée de 6 bulles à la première ouverture (relancée par le bouton (i)) ; l'alerte « ATTENTION ! » avec le compte à rebours jusqu'à minuit, heure de Paris. Premier passage : le test d'entrée (6 valeurs) ou « commencer au palier 1 ». Ensuite : zone de pénalité éventuelle (avec le choix du palier de reprise après 7 jours), la checklist de trente secondes, le conseil d'échauffement, la quête de **trois exercices au plus** en trois blocs (Renforcement, Footing, Ballon à la maison ; D130) avec volume, séries et repos de chaque exercice, à cocher ; les quêtes bonus ; l'XP à gagner ; « Valider la quête » (seulement quand tout est coché) ; poser un jour de repos (aujourd'hui → J+7, un par semaine) ; annuler la journée |
| **Statistiques** | (D127) Jour / Semaine (lundi → dimanche) / Mois : « Progression de l'XP » (total et une barre par jour), quatre tuiles (XP gagnée, quêtes validées, exercices faits, quêtes bonus), les six axes travaillés sur la période en **barres** ; des comptes bruts recalculés depuis les journées, au joueur seul ; ni calories ni fréquence cardiaque (module Santé) |
| **Profil** (`?onglet=progression`, D127) | la carte du rang (lettre, palier, série, XP), puis les six rangs et leurs paliers, quêtes validées, série et meilleure série, XP totale, titres gagnés et à gagner, XP des 30 derniers jours, les six axes en **barres** avec le point de rupture, les tests d'entrée (bruts, datés) et « Refaire le test » |
| **Exercices** | les 103 fiches faisables à la maison (les 7 exercices de terrain retirés ne sont pas montrés, D130), filtres par section (12) et par rang ; chaque fiche : numéro, nom, rang, XP, exécution, pourquoi au football, débutant / intermédiaire / expert, échelle P1 à P10 (le palier du joueur en vert), à éviter, axes |
| **Guide** | la règle unique, les quatre lois, l'objectif du rang S, les rangs et leurs paliers, le tableau des quêtes à valider (cumul, durée), le moteur avec ses coefficients P1 à P10 et « ce que ça donne concrètement », les six axes et le point de rupture, l'exemple de quête d'un mercredi rang C palier 5 (51 XP), le test d'entrée et sa table de placement, nos lectures du document, séries et repos par rang, le squelette de la quête, exercices et sorties par rang, XP et bonus de série, zone de pénalité, quêtes bonus, semaine type et variante, règles de placement, sorties de course et allures (annexe A), les trois verrous, les signaux, la checklist, ce que le protocole ne remplace pas (annexe B) |

## Les règles (code : `src/lib/quete/`, testé dans `tests/unit/quete.test.ts`)

- **Rien de calculable n'est stocké.** Palier, rang, jetons, série, XP, titres, axes et
  zone de pénalité se recalculent à chaque affichage en rejouant les journées.
- **Palier** : palier de départ + montées (10 quêtes du palier 1 au 5, 14 du 5 au 8,
  18 ensuite) ; à 30 jours de série, palier offert si la barre est à moitié remplie ;
  jamais de descente.
- **Série** : une quête validée ou un repos déclaré (un par semaine, du lundi au dimanche)
  la prolonge ; un jour passé sans rien la remet à zéro ; aujourd'hui ne casse rien tant
  que la journée n'est pas finie.
- **XP** = somme des XP des exercices faits × (1 + palier × 0,1) × bonus de série
  (× 1 ; 1,10 à 3 jours ; 1,25 à 7 ; 1,50 à 14 ; 2 à 30 ; 2,5 à 100), arrondie ; les quêtes
  bonus s'ajoutent telles quelles. L'exemple du document vaut **171** (il écrit 176).
- **Zone de pénalité** : 1 jour manqué → volumes − 20 % ; 2 jours → rattrapage, 50 %,
  10 minutes ; 3 à 6 jours → quête du rang inférieur, et encore trois jours après le
  retour ; 7 jours et plus → palier de reprise proposé, que le joueur peut refuser.
- **Axe faible** : le plus bas en part du total, s'il est plus de 20 % sous la moyenne ; la
  quête y force un exercice.
- **Placement** : le palier de chaque test (bas de sa tranche : 1, 3, 5, 7 ou 9), le plus
  bas des deux du milieu, moins un cran, jamais sous 1.
- **La quête du jour** est déterministe (même date, même quête) et compte **trois
  exercices au plus, tous faisables depuis la maison** (D130, demande de Nassim du
  17 décembre 2026) : lundi un exercice de jambes (IV, V, VI), le Nordic et un exercice de
  ballon ; mardi le footing du rang et le ballon ; mercredi un exercice de poussée (I), un
  abdominal ou gainage (II, III) et le ballon ; jeudi une mobilité (X), un footing de
  récupération et le ballon ; vendredi une vivacité ou détente sur place (VIII, IX, repos de
  120 s) et le ballon ; samedi la Copenhague seule ; dimanche repos conseillé (footing de
  récupération facultatif). Séries du rang, **trois au plus**. Un exercice n'entre que si son
  rang est atteint, sauf la prévention (n° 30, 53, 62) et les footings ; à 14 jours de série,
  un exercice du rang supérieur prend la place du premier renforcement ; l'axe faible
  remplace le dernier renforcement s'il manque. Les exercices **retirés** (terrain : n° 81,
  82, 95 à 99) ne sont jamais proposés ni montrés ; ils restent au catalogue pour l'XP des
  journées passées. Le serveur ne compte, à la validation, que les exercices de la quête du
  jour (toutes variantes de la checklist confondues).
- **Le ballon à la maison** (section XII, n° 101 à 110) : jongles, touchers de semelles,
  tic-tac, passes contre un mur (pied fort, pied faible), conduite en huit, semelle-retrait,
  dans 2 × 2 m, sans centre, sans frappe, sans coup franc. Ils nourrissent l'agilité et la
  vitesse (les six axes restent).
- **Les footings** se donnent en « X km en Y minutes » (l'allure en découle et se resserre
  avec le palier) : récupération (n° 100), endurance (n° 93), tempo (n° 94). Mardi :
  endurance aux rangs E et D, tempo une semaine sur deux aux rangs C et B, tempo aux rangs A
  et S. Jeudi : récupération.
- **Semaine allégée** (annexe A) : la quatrième semaine de chaque cycle, comptée depuis
  le début, à 60 % (moins de distance, même allure) ; le mardi, une récupération remplace
  le tempo.
- **Palier de reprise** (7 jours d'arrêt et plus) : s'il l'accepte, le joueur fait sa
  quête de retour un cran sous son palier acquis ; le palier acquis ne descend jamais
  (loi 4), il le retrouve le lendemain.
- **Titres** : gagnés à la meilleure série, ils restent acquis.
- **XP annoncée = XP gagnée** : le téléphone et le serveur appellent la même fonction
  (`src/lib/quete/xp.ts`), dans le même ordre de calcul.
- **Checklist de trente secondes** : mal dormi → pas de détente, footing de récupération ;
  jambes lourdes → mobilité à la place des jambes, footing de récupération ; pas 20 minutes →
  un renforcement et le ballon, sans footing ;
  douleur → conseil seulement. Les huit variantes sont préparées par le serveur ; les
  réponses ne quittent jamais le téléphone.

## Le classement (D80, migration 0014)

Onglet « Classement », à côté de « Aujourd'hui » (et premier onglet du staff). **Il ne
montre que le classement** (demande de Nassim, 2 déc.) : une seule liste, avec quatre
colonnes — Place · Joueur (miniature de la photo de la fiche, prénom et nom) · Rang ·
Points. Ni carte de rang, ni réglage, ni catégorie, ni choix d'équipe.

| Élément | Règle |
|---|---|
| Ligne | place (podium vert 1 à 3, ex æquo si égalité, la suivante saute), miniature de la photo de la fiche (ou initiales), prénom et nom, rang (E à S), points (XP totale) |
| Lien | le nom ouvre la fiche joueur quand on a le droit de la lire : le staff ; un joueur, la sienne seulement (T03) |
| Qui figure | le joueur voit son équipe (le club s'il n'en a pas) ; l'entraîneur, son équipe ; le responsable, tout le club |
| Joueur qui a accepté | nommé, avec sa photo, pour son équipe, son club et le staff |
| Joueur qui n'a pas accepté | **classé quand même, avec ses points**, en « Joueur masqué » avec une silhouette ; ni nom, ni photo, ni identifiant ne quittent la base |
| Moi | ma ligne est surlignée et nommée pour moi, avec « anonyme pour les autres » si je n'ai pas accepté |
| Réglage | « Apparaître avec mon nom et ma photo », dans l'onglet **Progression** ; non par défaut, révocable ; le texte dit ce qui est montré et à qui |
| Qui est classé | les joueurs actifs du club, non archivés, dont la fiche est reliée au compte, rattachés aujourd'hui à l'équipe, et qui ont commencé leur quête |

Les totaux se recalculent à chaque lecture, **dans la base** (`quete_totaux`, la règle de
`rejouer` écrite à l'identique et vérifiée des deux côtés) ; `classement_quete` ne rend
que points, points de la semaine, série, quêtes validées et palier, dans un ordre tiré au
hasard. Jamais une journée, un exercice ni un test. Égalité de valeur : même place ; dans
l'affichage, le palier le plus haut d'abord, puis les nommés par ordre alphabétique, puis
les masqués. Pas de podium vert pour une valeur nulle. Le staff ne se voit proposer que les
équipes qu'il encadre (toutes pour le responsable), la sienne par défaut.

## La course à pied au GPS (D131)

Code : `src/lib/quete/course/` (calculs purs testés dans `tests/unit/quete-course.test.ts`),
`src/components/quete/course/`, pages `/quete/course` et `/demo/quete/course` ; parcours
`tests/e2e/quete-course.spec.ts`. Captures : `docs/maquettes/D131-*`.
- Dans la quête du jour, la ligne du footing porte **« Lancer la course »**
  (`/quete/course?n=93&km=4&min=25`) ; joueur seul (le staff est renvoyé à la quête).
- **Écran 1** : la carte (position et cercle de précision, bouton pour recentrer) ; Durée,
  Distance, Allure (sur les 30 dernières secondes) ; l'état du GPS (« GPS prêt » à 25 m ou mieux,
  seul moment où ▶ s'allume). Pendant la course : Pause / Reprendre ; **Terminer par un appui
  d'une seconde**. L'écran reste allumé (Wake Lock) ; la phrase « Garde CLUB XI ouvert » le dit.
  La course est recopiée dans le téléphone toutes les 4 s : un rechargement la reprend.
- **Écran 2, le bilan** : « Course à pied le matin / le midi / l'après-midi / le soir », le tracé
  (départ, arrivée, pointillés là où le GPS manquait), Distance, Allure moyenne, Durée de
  déplacement (sans pauses ni arrêts), Dénivelé positif (« — » sans altitude) ; l'objectif
  atteint ou non ; **Enregistrer** ou **Supprimer** (avec confirmation).
- **Précision** : point à plus de 25 m écarté, saut à plus de 12 m/s écarté, tremblement à
  l'arrêt ignoré (un point n'est gardé qu'en sortant du cercle de précision du précédent) ;
  coupure = silence du GPS de 20 s ou plus (téléphone verrouillé) : ligne droite comptée, dite
  estimée ; distance en pause non comptée.
- **Objectif atteint** : la distance (20 m de tolérance) et la durée de déplacement au plus le
  temps de l'objectif ; le n° 100 (récupération) : la distance seule ; plus d'un quart estimé :
  jamais validé. Une course réussie coche la case du footing du jour (décochable).
- **Ce qui reste dans le téléphone** : la course en cours, le bilan en attente, les courses
  enregistrées (bilan et tracé allégé à 1 500 points), 12 mois au plus, 200 au plus, une clé par
  compte et par club, effaçables (« Effacer toutes mes courses de ce téléphone »). La base ne
  reçoit rien de plus qu'avant : la validation de la quête, comme toujours.
- **Ménage et effacement** (comme la Santé) : à chaque ouverture de l'application, le
  téléphone retire les courses de plus de 12 mois et celles d'un club quitté ; « Effacer ma
  quête » efface aussi les courses du téléphone ; XI Quête fermé, le profil d'Évolution propose
  « Effacer mes courses à pied de ce téléphone ».
- **Position** : fermée partout (`geolocation=()`), ouverte (`self`) sur `/quete/course`,
  `/demo/quete/course` et `/apercu-iphone` seulement ; les liens chargent une page entière.
- **Pas fait, exprès** : écran verrouillé et course en arrière-plan (il faudrait une appli
  iPhone), calories, fréquence cardiaque, montre, records personnels, partage.

## La Santé : un module à part (D124)

Depuis le 15 décembre (D124), la Santé n'est plus un onglet de XI Quête : c'est le module
`/sante`, avec sa spec `docs/specs/sante.md`. Un ancien lien `/quete?onglet=sante` y renvoie.

## Ce qui n'est pas fait, exprès

- Pas de douleur ni d'écart droite/gauche enregistrés (dossier médical, question 24) ;
  le module Santé (D83, D122, D124) se limite aux repas, au poids, à l'eau et au sommeil.
- Pas de radar, pas de note sur 100, rien dans l'Effectif ni dans XI Évolution (le
  classement vit dans XI Quête seulement).
- Pas de notification de rappel (question 25).

## Base de données (migration `0013_quete.sql`, à jouer)

`quete_profils` (palier de départ), `quete_tests` (six valeurs bornées), `quete_journees`
(une par jour : validée ou repos, palier, exercices 1 à 120 depuis la 0032 (1 à 100 avant) sans doublon, défis d'une
liste fermée sans doublon). Une quête validée s'inscrit hier ou aujourd'hui (jour de
Paris), un repos d'hier à J+7 ; le passé plus ancien ne se modifie plus. Créer et modifier
exigent d'être joueur actif du club ; **lire et effacer ce qui est à soi est toujours
permis**, même après le départ du club (RGPD) ; personne d'autre ne lit ni n'efface rien.
L'onglet Progression a « Effacer toutes mes données de quête ». Pas de journal d'audit.
Retour en arrière : `drop table` des trois tables et des deux fonctions.

## Critères de recette

- Étant donné deux coéquipiers, l'un qui a accepté d'apparaître et l'autre non, alors
  chacun voit le nom et la photo du premier, et le second en « Joueur masqué » avec ses
  points, à sa place.
- Étant donné un joueur d'une autre équipe, alors le classement de l'équipe lui est
  fermé, celui du club ouvert ; un autre club et un visiteur ne voient rien.

- Étant donné un joueur sans profil, quand il ouvre `/quete`, alors il voit le test
  d'entrée et « commencer au palier 1 » ; ses six valeurs le placent au palier attendu.
- Étant donné une quête du jour, quand tout est coché et validé, alors la série prend un
  jour, l'XP gagnée est celle annoncée, et une seconde validation du même jour est refusée.
- Étant donné un coach, un responsable ou un autre joueur, alors aucune ligne de la quête
  d'un joueur ne lui est rendue (tests de permissions).
- Étant donné un joueur qui ouvre la quête du jour pour la première fois, alors la visite guidée
  montre ses 6 bulles et « Passer l'explication » la ferme pour de bon sur ce téléphone ; quand
  il coche un exercice, l'anneau passe à « 1/n » et « n − 1 exercices restants » ; le compte à
  rebours dit le temps jusqu'à minuit, heure de Paris (D126).
- Étant donné un joueur, alors ses onglets sont, dans l'ordre, Quête, Statistiques, Profil,
  Classement (puis Exercices, Guide) ; dans Statistiques, Jour, Semaine (7 barres, du lundi au
  dimanche) et Mois (une barre par jour) comptent l'XP, les quêtes validées, les exercices faits
  et les quêtes bonus de la période, sans calories ni fréquence cardiaque (D127).
- Étant donné un joueur qui lance la course de son footing, quand le GPS est prêt, alors ▶
  démarre le chrono ; Pause l'arrête ; un appui court sur Terminer ne fait rien, une seconde
  affiche le bilan sans calories ni fréquence cardiaque ; Enregistrer le ramène à sa quête, la
  case du footing cochée si l'objectif est atteint ; rien n'est envoyé à la base (D131).
- Étant donné n'importe quel jour et n'importe quel rang, alors la quête compte trois
  exercices au plus, aucun ne demande un terrain, un exercice de ballon à la maison est là du
  lundi au vendredi, et un footing se lit « X km en Y min · allure/km » (D130).
- Étant donné la maquette, alors chaque onglet a du contenu, aucune note sur 100, aucun
  radar, jamais « séance ».
