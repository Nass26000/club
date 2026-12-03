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
| Le joueur (`/quete`) | sa carte de rang, sa quête du jour, le classement, **son suivi santé (D83)**, sa progression, les 100 exercices, le guide |
| L'entraîneur, le responsable (`/quete`) | le classement (des totaux, les équipes qu'il encadre et le club), les 100 exercices et le guide ; **jamais** les journées, les tests ni le suivi santé d'un joueur |
| Tout le monde (`/demo/quete`) | la maquette : un joueur fictif au rang C, bandeau « données fictives » |

Garanti par la base (RLS, migrations `0013_quete.sql` et `0014_quete_classement.sql`) :
chaque journée et chaque test sont à leur joueur, et à lui seul ; seuls ses totaux sortent,
par le classement (D80), nommés s'il l'accepte.

## Les onglets

| Onglet | Contenu |
|---|---|
| **Aujourd'hui** | premier passage : le test d'entrée (6 valeurs) ou « commencer au palier 1 ». Ensuite : zone de pénalité éventuelle (avec le choix du palier de reprise après 7 jours), la checklist de trente secondes, la quête en six blocs (Activation, Explosif, Force, Centre, Verrou, Retour au calme) avec volume, séries et repos de chaque exercice, à cocher ; les quêtes bonus ; l'XP à gagner ; « Valider la quête » (seulement quand tout est coché) ; poser un jour de repos (aujourd'hui → J+7, un par semaine) ; annuler la journée |
| **Santé** (D83) | voir plus bas : nutrition (photo, kcal, total du jour, historique), poids et IMC, nombre de pas |
| **Progression** | les six rangs et leurs paliers, quêtes validées, série et meilleure série, XP totale, titres gagnés et à gagner, XP des 30 derniers jours, les six axes en **barres** avec le point de rupture, les tests d'entrée (bruts, datés) et « Refaire le test » |
| **Exercices** | les 100 fiches, filtres par section (11) et par rang ; chaque fiche : numéro, nom, rang, XP, exécution, pourquoi au football, débutant / intermédiaire / expert, échelle P1 à P10 (le palier du joueur en vert), à éviter, axes |
| **Guide** | la règle unique, les quatre lois, l'objectif du rang S, les rangs et leurs paliers, le tableau des quêtes à valider (cumul, durée), le moteur avec ses coefficients P1 à P10 et « ce que ça donne concrètement », les six axes et le point de rupture, l'exemple de quête rang C palier 5 (171 XP), le test d'entrée et sa table de placement, nos lectures du document, séries et repos par rang, le squelette de la quête, exercices et sorties par rang, XP et bonus de série, zone de pénalité, quêtes bonus, semaine type et variante, règles de placement, sorties de course et allures (annexe A), les trois verrous, les signaux, la checklist, ce que le protocole ne remplace pas (annexe B) |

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
- **La quête du jour** est déterministe (même date, même quête). Lundi bas du corps
  (sections IV, V et VI ; Nordic au Verrou), mardi course, mercredi haut du corps, jeudi
  mobilité + footing (Nordic), **vendredi seulement pliométrie et vivacité** (sections VIII
  et IX, trois exercices au plus, repos de 120 s : veille de match, on réveille sans
  charger), samedi Activation + Copenhague, dimanche repos conseillé (footing de
  récupération facultatif). **Exercices par quête** (E 4, D 5, C 6, B 6, A 7, S 8) = blocs
  Explosif + Force + Centre (aux rangs A et S, le bloc Force compte donc 5 à 6
  exercices) ; Activation (marche talons/pointes + deux mobilités), Verrou (Copenhague
  ou Nordic + équilibre, l'équilibre yeux fermés n° 63 si l'agilité est l'axe faible)
  et Retour au calme (deux étirements tenus, trois si la mobilité est l'axe faible) s'y
  ajoutent. Un exercice n'entre que si son rang est atteint, sauf les trois verrous
  (n° 30, 53, 62) ; à 14 jours de série, un exercice du rang supérieur.
- **Les sorties de course** suivent le tableau des rangs, pas le rang de leur fiche :
  mardi footing (E), lignes droites (D), 30/30 (C), 30/30 ou côtes une semaine sur deux
  (B), rotation sur les quatre sorties intenses (A, S). Les footings du tableau sont ceux
  du mardi (E, D), du jeudi, et la récupération du dimanche. Une deuxième sortie intense
  (rangs B à S) ne tient pas dans une semaine avec match : le vendredi est la veille du
  match, et le jeudi est à 48 h du mardi mais c'est la journée de régénération.
- **Semaine allégée** (annexe A) : la quatrième semaine de chaque cycle, comptée depuis
  le début, à 60 % du volume ; le mardi, un footing facile remplace la sortie intense.
- **Palier de reprise** (7 jours d'arrêt et plus) : s'il l'accepte, le joueur fait sa
  quête de retour un cran sous son palier acquis ; le palier acquis ne descend jamais
  (loi 4), il le retrouve le lendemain.
- **Titres** : gagnés à la meilleure série, ils restent acquis.
- **XP annoncée = XP gagnée** : le téléphone et le serveur appellent la même fonction
  (`src/lib/quete/xp.ts`), dans le même ordre de calcul.
- **Checklist de trente secondes** : mal dormi → sans explosif, rien ajouté ailleurs ;
  jambes lourdes → mobilité à la place, autant d'exercices ; pas 20 minutes → Activation, un exercice de force, Verrou ;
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

## L'onglet Santé (D83, migration 0015)

Demande de Nassim du 3 décembre : la nutrition avec la photo du repas et ses kcal, le
total quand les repas sont du même jour, l'historique en dessous, le poids saisi à la main
et sa courbe avec l'IMC, un petit bouton « Nombre de pas » à côté, avec le nombre du jour.

| Élément | Règle |
|---|---|
| Accès | le joueur seul, **15 ans ou plus** d'après sa fiche reliée (D84 ; sinon un message dit pourquoi) ; le staff n'a pas l'onglet et la base ne lui rend rien ; rien n'entre dans le classement |
| Activation | rien ne s'enregistre avant que le joueur coche l'accord (données de santé) ; la taille est reprise de la fiche, modifiable |
| Repas | photo (aperçu ; **jamais gardée**, envoyée seulement pour l'estimation, avec l'accord photo), libellé (120 caractères), kcal (0 à 5 000), aujourd'hui ou hier ; supprimable |
| Kcal depuis la photo | **D84** : après un second accord (« envoyée à Anthropic, États-Unis »), retirable ; la photo, réduite à 1 024 px et ré-encodée en JPEG dans le téléphone (sans position), part une fois vers l'IA ; libellé et kcal préremplis, corrigeables ; marge ± 30 % affichée ; 8 par jour et par personne, 400 pour toute la base ; jamais dans la maquette en production ; sans clé, saisie à la main et l'écran le dit |
| Total du jour | la somme des kcal des repas du jour (Paris) |
| Historique | un jour par carte, le plus récent en haut (14 jours), total et repas |
| Poids | un par jour (30 à 200 kg), saisi pour aujourd'hui ; une nouvelle saisie le même jour remplace la première ; dernière pesée |
| IMC | poids ÷ taille² à un chiffre, en kg/m², sans catégorie ni couleur de jugement ; absent sans taille |
| Courbe | les 10 dernières pesées, l'IMC écrit au-dessus de chaque point |
| Pas | le bouton porte le nombre du jour (ou « — ») ; un toucher ouvre la saisie du jour (0 à 100 000) ; saisis à la main, une page web ne lit pas le podomètre |
| Effacer | « Effacer toutes mes données santé » : profil, accords, repas, pesées, pas |
| Conservation | **D84** : effacé après 12 mois (tâche de nuit), et tout le suivi au départ du club |
| Mise en service | **la 0015 attend l'avis sur l'hébergement** (question 27, A.2 : règle D70) ; la clé `ANTHROPIC_API_KEY` pour l'estimation |

Base (`0015_sante.sql`, les fenêtres de la base — poids 30 jours, pas 7 jours — laissent
la place à une correction a posteriori que l'écran ne propose pas encore) : `sante_profils` (accord daté, taille), `sante_repas`,
`sante_poids`, `sante_pas`, chacune liée au profil (effacer le profil efface tout), et
`sante_estimations` (le compteur du jour par personne, sans droit direct, **pas** lié au
profil pour qu'effacer puis réactiver ne le remette pas à zéro). Lecture et suppression : soi-même ;
création et correction : joueur actif du club, de 15 ans ou plus (`sante_age_autorise`),
dans les fenêtres ci-dessus. `sante_reserver_estimation` compte une estimation avant
l'appel à l'IA ; `sante_menage` (nuit) et le déclencheur sur `adhesions` effacent (D84). Code : `src/lib/sante/`, `src/components/sante/` ; tests :
`tests/unit/sante.test.ts`, `tests/rls/sante.test.ts`, `tests/e2e/sante.spec.ts`.

## Ce qui n'est pas fait, exprès

- Pas de douleur ni d'écart droite/gauche enregistrés (dossier médical, question 24) ;
  l'onglet Santé (D83) se limite aux repas, au poids et aux pas.
- Pas de radar, pas de note sur 100, rien dans l'Effectif ni dans XI Évolution (le
  classement vit dans XI Quête seulement).
- Pas de notification de rappel (question 25).

## Base de données (migration `0013_quete.sql`, à jouer)

`quete_profils` (palier de départ), `quete_tests` (six valeurs bornées), `quete_journees`
(une par jour : validée ou repos, palier, exercices 1 à 100 sans doublon, défis d'une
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
- Étant donné la maquette, alors chaque onglet a du contenu, aucune note sur 100, aucun
  radar, jamais « séance ».
