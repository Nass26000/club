# CLUB XI — Décisions

Une décision prise ne se rediscute pas sans une nouvelle décision écrite qui la remplace.
Format pour les suivantes : `D13 · date · décision · pourquoi`.

## Comment on change une décision

**Toutes se changent, et c'est Nassim qui tranche.** Elles sont là pour qu'on ne défasse
pas par distraction ce qu'on a décidé exprès — pas pour lui lier les mains.

La marche à suivre, pour Claude :

1. Nassim le dit, en une phrase, dans la conversation. C'est tout ce qu'il a à faire.
2. Si la nouvelle règle en contredit une ancienne, **dis-le en deux phrases** : laquelle,
   et ce que ça coûte (un écran ? une migration ? un recalcul de données déjà saisies ?).
   Puis **fais ce qu'il décide**. Signaler n'est pas refuser.
3. Écris une **nouvelle décision** qui nomme celle qu'elle remplace (« remplace D22 »), et
   garde l'ancienne dans ce fichier — barrée, pas supprimée. On doit pouvoir lire
   pourquoi on avait décidé l'inverse, sinon on y revient dans six mois.
4. Mets à jour `CLAUDE.md` et la spec concernée dans le même commit.

**« Non négociable » veut dire « non négociable sans Nassim »** : Claude ne la laisse
jamais tomber de lui-même, ni en silence, ni parce qu'elle complique le travail. Il ne
s'en sert pas non plus pour refuser une demande de Nassim.

Deux seules choses ne se décident pas comme ça, parce qu'elles ne dépendent pas de nous :
le **droit** (RGPD, consentements, données des mineurs) et ce qui met les données d'un
club dans les mains d'un autre. Là, Claude explique le problème et propose une autre
route plutôt que d'exécuter.

## Décisions prises (cadrage V2, 24 nov. 2026)

| N° | Décision |
|---|---|
| D1 | Le projet repart de zéro sous le nom CLUB XI. |
| D2 | Périmètre V1 : socle, M02, EVAL, M05, une partie de M01, exigences XI-01 à XI-08. |
| D3 | Caméras et capteurs mis de côté jusqu'à la décision du porteur du projet. |
| D4 | ~~Charte figée : fond #050A09, accent vert citron #5AF502.~~ Remplacée par D113 (l'accent #5AF502 reste). |
| D5 | Aucune note globale sans test validé ; mesures brutes et « non évalué ». |
| D6 | Application web responsive d'abord ; application installée après le pilote. |
| D7 | Règle L1 : V1 uniquement en français. L'arabe seulement après décision écrite du porteur. |
| D8 | Sprint et détente mesurés par vidéo au ralenti ; chrono à la main exclu de la preuve. |
| D9 | Pilote : seniors R3 et réserve, trois éducateurs ou plus le jour des évaluations. |
| D10 | Semaine 0 le 3 mars 2027, puis retests toutes les 6 semaines. |
| D11 | Vidéo et IA = axe de différenciation, en trois phases (A : V1 mesure des tests ; B : printemps 2027 vidéos de match ; C : Lot 4 détection automatique). |
| D12 | Algérie : académies privées, puis ligues et DJS, puis clubs professionnels. |

## Décisions techniques à prendre (voir TRD)
- Base de test : tranchée par D14 (projet Supabase « dev » hébergé, région UE).
- Stratégie hors ligne (IndexedDB/Dexie, UUID, dernière écriture gagne) — Palier 5.
- Fournisseur d'e-mail — Palier 4.

## Points ouverts (cadrage)
- Nom, ville et nombre de joueurs du club pilote R3.
- Liste définitive des tests, signée par les trois éducateurs.
- Seuil de la règle de sélection (ex. 70 % sur 4 semaines).
- Téléphones des éducateurs : filment-ils à 240 images/s ? Un trépied par atelier ?
  D16 : iPhone récent en référence ; modèles Android exacts à confirmer avant le Palier 5.
- Matériel (caméras, capteurs) après le rendez-vous avec la personne qui l'a proposé.
- Hébergement Algérie : loi 18-07 modifiée par la loi 25-11 (24 juillet 2025) ; transfert
  hors du pays soumis à autorisation de l'ANPDP. Hébergement local ou autorisation.
- Carte partageable en Algérie : la publication sur un réseau étranger peut être un transfert.
- Modèle économique France / Algérie, offre académies.
- Droits vidéo et licences avant tout développement de P01.

## Décisions suivantes

**D13 · 25 nov. 2026 · On développe et on valide d'abord en local (`localhost`) ; la mise
en ligne vient ensuite.** Pourquoi : le porteur du projet ne code pas ; voir l'écran tout
de suite sur son ordinateur et faire corriger dans la minute est plus simple et plus
rapide qu'attendre un déploiement à chaque essai.

Ce que cela veut dire concrètement :
- Palier 0-1 : Next.js tourne en local (`npm run dev`) sur une base Supabase « dev ».
  Ni Vercel ni base « prod » pour l'instant.
- Ce qui ne peut pas être vérifié en local : l'ajout à l'écran d'accueil de l'iPhone et
  les notifications web exigent une adresse en HTTPS. Pour ouvrir l'application depuis un
  téléphone en local, il faut le même Wi-Fi et l'adresse IP de l'ordinateur.
- Limite de calendrier : la mise en ligne devient obligatoire au plus tard au Palier 4
  (notifications iPhone et Android, mise en service au club le 24 janvier). Elle n'est
  donc pas supprimée, seulement repoussée.

**D14 · 25 nov. 2026 · La base de développement est un projet Supabase « dev » hébergé en
région UE (offre gratuite), appelé depuis l'ordinateur en local.** Pourquoi : rien à
installer (pas de Docker), et c'est déjà la même base que celle que l'application
utilisera en ligne, donc aucune surprise au moment de la mise en ligne. Cette décision
remplace la question « Supabase local (Docker) ou projet test ? ».

- Les clés de ce projet vivent dans `.env.local`, jamais dans le code ni dans git.
- Les tests de permissions (RLS) tournent contre ce projet, sur les données fictives de
  `seed.sql` (2 clubs). Un projet « test » séparé sera créé à la mise en ligne (D13).
- Aucune donnée réelle de joueur dans ce projet avant la mise en service au club.
- Conséquence acceptée : il faut du réseau pour développer ; la base ne marche pas
  hors ligne (la file d'attente hors ligne du Palier 5 reste prévue, TRD §5).

**D15 · 25 nov. 2026 · Au Palier 0-1, toute adresse e-mail peut créer un compte, et la
confirmation d'adresse reste désactivée tant qu'on travaille en local.** Pourquoi : être
connecté tout de suite rend chaque essai immédiat, et le risque est nul puisque
l'application ne tourne que sur l'ordinateur de Nassim (D13).

- À rallumer avant la mise en ligne, donc avant qu'un vrai joueur s'inscrive. C'est une
  case à cocher de la recette du Palier 4.
- Le choix du fournisseur d'e-mail reste au Palier 4.
- Les invitations par lien et les rôles arrivent au Palier 2 : à ce palier, un compte ne
  donne accès à rien d'autre qu'à son propre nom.

**D16 · 25 nov. 2026 · Le prototype vidéo du Palier 0-1 mesure la détente verticale, pas
le sprint.** Pourquoi : la détente se filme seul, sans terrain ni deuxième personne, et on
connaît d'avance le résultat attendu (0,50 s de vol = 30,7 cm) ; c'est donc la meilleure
preuve que la mesure est juste. Le sprint 30 m est ajouté au Palier 5.

- Téléphone de référence : iPhone récent en ralenti 240 images/s.
- L'équipe mélange iPhone et Android : le prototype est vérifié sur les deux, mais un
  écart de cadence sur Android n'empêche pas de valider le Palier 0-1 ; il devient un
  risque à traiter avant le Palier 5.

**D17 · 25 nov. 2026 · La palette Tailwind remplace celle livrée par défaut, au lieu de
s'y ajouter.** Pourquoi : la charte est figée (D4). En remplaçant la palette, les classes
hors charte (`bg-purple-500`, `text-pink-400`, `bg-gray-800`…) n'existent tout simplement
plus dans le projet : écrire du violet devient impossible, pas seulement interdit.

- Les huit codes vivent dans `src/lib/charte.ts`, lu par `tailwind.config.ts` et par le
  manifeste de l'application : une seule source de vérité.
- Un test (`tests/unit/charte.test.ts`) refuse tout code couleur et toute classe de
  couleur hors charte dans `src/`.

**D18 · 25 nov. 2026 · Les tests qui ont besoin de la base « dev » se mettent en attente
tant que `.env.local` est absent ; ils ne font pas échouer `npm run verify`.** Pourquoi :
le projet Supabase « dev » doit être créé à la main par Nassim (D14), et tout le reste du
travail doit pouvoir avancer avant ça.

- Concernés : `tests/rls/` (permissions) et les parcours de compte de `tests/e2e/`.
- Ils s'exécutent dès que les deux clés sont dans `.env.local`, sans rien changer d'autre.
- **Ils doivent être verts avant de valider la recette du Palier 0-1.**

**D19 · 26 nov. 2026 · La maquette vivante (effectif et fiche joueur avec des données de
démonstration) est construite MAINTENANT, hors de l'ordre des paliers.** Pourquoi : le
porteur du projet l'a demandé explicitement pour voir l'application vivre avant de
spécifier les paliers 2 à 5.

Ce que cela implique, et qui doit être su :
- E06 (liste de l'effectif) et E07 (fiche joueur) appartiennent au **Palier 3** ; la
  présence au Palier 4 ; la feuille de match au Palier 4b ; les évaluations au Palier 5.
  Tout cela est bien dans le périmètre du `PRD.md`, mais pas dans celui du palier en cours.
- Ces écrans sont donc une **maquette alimentée par des données fictives**, pas la
  fonction finale : ni club réel, ni rôles, ni permissions, ni base de données.
- Quand les paliers 2 à 5 seront spécifiés puis codés, ces écrans seront repris sur la
  vraie base. La maquette sert à décider à quoi ils doivent ressembler, pas à être livrée.
- Aucune ligne de cette maquette n'entre dans la recette du Palier 0-1.

**D20 · 26 nov. 2026 · Les données de démonstration vivent dans `src/lib/donnees/` en
TypeScript, pas dans `supabase/seed.sql`.** Pourquoi : les tables métier n'existent pas
encore (seule `profiles` est créée, Palier 0-1), et les créer demanderait soit le mot de
passe de la base, soit une validation que personne ne peut donner cette nuit.

- Tout passe par une **couche d'accès unique** (`src/lib/donnees/depot.ts`), dont les
  fonctions sont asynchrones : brancher Supabase plus tard ne changera que ce fichier.
- Aucun écran ne lit les données directement : ils appellent le dépôt.
- Le schéma SQL réel sera écrit avec la spec de chaque palier, relu par `revue-securite`,
  et pas improvisé à partir de cette maquette.

**D21 · 26 nov. 2026 · Les modifications faites dans la maquette vivent en mémoire et
disparaissent au redémarrage du serveur.** Pourquoi : c'est l'option la plus simple et la
plus réversible. Écrire dans un fichier du dépôt mélangerait des données de démonstration
au code versionné ; écrire en base demanderait les tables qui n'existent pas.

- L'écran le dit clairement, pour que personne ne croie avoir perdu un vrai travail.
- `npm run dev` relancé = données de démonstration remises à neuf.

**D22 · 26 nov. 2026 · Le rang d'un joueur est « 1 + le nombre de joueurs qui font mieux
de plus d'une erreur type ».** Pourquoi : la règle du PRD « écart entre deux joueurs
inférieur à la marge d'erreur → ex aequo » ne peut pas être appliquée à la lettre.

« Être proche » ne se transmet pas : A peut être trop proche de B pour être départagé,
B trop proche de C, sans que A et C soient proches. Aucun classement en rangs uniques ne
peut donc respecter la règle sur toutes les paires — ce n'est pas un défaut de code, c'est
une impossibilité.

La règle retenue est la plus simple à expliquer à un éducateur : **on n'est devancé que
par ceux dont on est sûr qu'ils font mieux**. Elle a trois bonnes propriétés :
- deux mesures identiques ont toujours le même rang, même si l'erreur type vaut zéro ;
- le résultat ne dépend pas de l'ordre dans lequel on lit les mesures ;
- la mention « ex aequo » signale qu'au moins un autre joueur est trop proche pour être
  départagé.

**À confirmer dans la spec du Palier 5** (XI-01). Autres possibilités à peser : afficher
un intervalle (« entre 4e et 9e ») plutôt qu'un rang, ou ne pas classer du tout quand
l'erreur type dépasse l'écart entre la plupart des joueurs. Question ouverte n° 10.

**D23 · 26 nov. 2026 · Le taux de présence ne compte que les séances, pas les matchs.**
Pourquoi : être retenu pour un match est une sélection décidée par l'entraîneur, pas une
présence du joueur. Les mélanger rendrait le taux illisible et pénaliserait un joueur
assidu rarement sélectionné.

- Le temps de jeu, lui, ne compte que les matchs : les deux chiffres ne parlent pas de
  la même chose et restent séparés sur la fiche.
- À confirmer au Palier 4, où le taux sert à la règle de sélection (XI-07).

**D24 · 26 nov. 2026 · Le club et le rôle actifs sont gardés dans un cookie, pas en base.**
Pourquoi : c'est une préférence d'affichage, pas un droit. C'est l'option la plus simple
et la plus réversible — aucune table, aucune migration, et on peut la remplacer plus tard
par une colonne de `profiles` sans rien casser.

- Un cookie trafiqué ne donne accès à rien : la base refait la vérification
  d'appartenance à chaque requête (RLS). Le cookie dit seulement « montre-moi ce club ».
- Un cookie qui désigne un club dont on n'est plus membre est ignoré, et le contexte
  retombe sur la première adhésion active. Testé.

**D25 · 26 nov. 2026 · Le dernier responsable d'un club reste responsable, et sans date
de fin, jusqu'à ce qu'un autre soit nommé.** Pourquoi : un club sans responsable actif
n'est plus administrable par personne — ni invitation, ni changement de rôle, ni
suppression. Il est perdu.

La règle est tenue par un déclencheur, pas par l'écran. Elle refuse les quatre formes du
même geste : supprimer son adhésion, se rétrograder, et se donner une date de fin
(aujourd'hui **ou** plus tard). Les deux dernières ont été trouvées par la relecture de
sécurité : le garde-fou se comptait lui-même et laissait passer.

**D26 · 26 nov. 2026 · On n'entre dans un club que par un lien d'invitation.** Un
responsable peut ajouter un rôle à quelqu'un qui est **déjà** membre, mais il ne peut pas
faire entrer un compte qui n'a rien demandé, même s'il connaît son identifiant.

Pourquoi : sans cette règle, connaître l'identifiant d'un compte (ils circulent) suffisait
à l'ajouter à son club, puis à lire son nom — une porte dérobée au mécanisme d'invitation
et un moyen d'énumérer des noms. Trouvé par la relecture de sécurité. C'est aussi ce que
demande le RGPD : on ne rattache pas quelqu'un à un club sans son geste.

**D27 · 26 nov. 2026 · Supprimer son compte peut laisser un club orphelin. Accepté pour
l'instant, à traiter avant la mise en service.** Pourquoi : le droit à l'effacement
(TRD §9) passe avant. Si la suppression du compte était refusée parce que la personne est
le dernier responsable de son club, on ferait passer la commodité avant un droit.

- Conséquence : le club existe toujours, sans responsable, et plus personne ne peut
  l'administrer.
- Ce qu'il faudra : soit le transfert de club, soit une fonction de reprise réservée au
  support, soit demander à la personne de nommer un successeur avant d'effacer son
  compte. Hors périmètre du palier 2. **Question ouverte n° 14.**

**D28 · 26 nov. 2026 · Le journal d'audit garde la ligne complète, avant et après, mais
jamais le jeton d'invitation.** Pourquoi : un journal qui recopie un secret devient une
réserve de secrets. Le jeton est donc retiré des détails (vérifié : aucune ligne de
journal ne le contient).

- En revanche le journal garde l'identifiant de la personne et, pour une invitation, son
  adresse e-mail — y compris après l'effacement du compte. Durée de conservation à
  trancher avant la mise en service. **Question ouverte n° 15.**

**D29 · 26 nov. 2026 · Un entraîneur ne voit que les membres rattachés à ses équipes.**
Pourquoi : c'est la traduction la plus stricte de la matrice du PRD §2 (« ses équipes »).
L'élargir plus tard ne casse rien ; l'inverse si.

Conséquence à connaître : une adhésion au périmètre « tout le club » n'est visible
d'aucun entraîneur. Dans le parcours du palier 2, les joueurs invités arrivent au
périmètre club, donc un entraîneur ne voit personne tant qu'on ne rattache pas les joueurs
à une équipe. Ce n'est pas une fuite, c'est l'inverse — mais c'est à régler au Palier 3,
où les joueurs seront rattachés à leurs équipes par la table `joueurs_equipes`.

**D30 · 26 nov. 2026 · Le rôle actif choisi dans E02 décide de ce qu'on voit, pas « un
rôle quelconque dans ce club ».** Quelqu'un qui est à la fois responsable et joueur du
même club, et qui choisit explicitement sa ligne « Joueur », voit l'application comme un
joueur : pas de lien vers les paramètres du club, et l'adresse forcée le renvoie à
l'accueil. Il redevient responsable en changeant de ligne dans E02.

Pourquoi : c'est ce qu'annoncent le PRD §3 (S-03, « changement explicite de club **et de
rôle actif** ») et `docs/DESIGN.md` (E02, « Choix du club et du rôle actif »). La première
version calculait le droit sur le club et rendait le choix du rôle décoratif. Trouvé par
le `verificateur`.

Ce n'est qu'un confort d'affichage : la RLS, elle, voit toutes les adhésions de la
personne et l'autoriserait à écrire. Le jour où ça devra être une vraie séparation
(mode « voir comme un joueur »), il faudra que la base connaisse le rôle actif.

**D31 · 26 nov. 2026 · Une personne ne peut pas être responsable de plus de 20 clubs.**
Garde-fou contre une boucle de création, dans `creer_club()`. Ce n'est pas une fonction du
PRD : c'est une limite technique, au même titre que la longueur d'un nom. Notée ici parce
que la règle de `CLAUDE.md` veut que rien n'apparaisse hors du périmètre sans trace.

**D32 · 26 nov. 2026 · Rejoindre un club demande un clic, même après inscription par le
lien.** Le PRD §3 (S-01) dit « quand une personne crée son compte **avec** [le lien],
alors elle rejoint le club ». Dans l'application, l'inscription ramène sur la page
d'invitation et il faut appuyer sur « Rejoindre ce club ».

Pourquoi : rattacher quelqu'un à un club sans un geste de sa part, c'est un consentement
qu'on lui prête. Un clic de plus, et c'est le sien. Cohérent avec D26 (on n'entre dans un
club que par un lien, et par son propre geste).

**D33 · 26 nov. 2026 · Trois écarts assumés avec le modèle de `docs/TRD.md` §3.**
`clubs.logo_url` n'est pas créé (aucun écran n'affiche de logo, et la charte interdit les
logos tiers) ; `created_at` / `updated_at` s'appellent `cree_le` / `modifie_le`, comme
tout le reste du projet ; `audit_log.club_id` accepte `null` alors que le TRD impose
`not null` — la politique de lecture exige `club_id is not null` et le déclencheur
n'écrit jamais sans club, donc le trou est fermé en pratique. À reporter dans le TRD à la
prochaine passe sur ce document.

**D34 · 26 nov. 2026 · Le lien entre une fiche joueur et un COMPTE ne s'écrit jamais
directement : il passe par `rattacher_compte_au_joueur()`.** Pourquoi : c'est ce lien qui
donne le droit de lire la fiche. Tant qu'il était une colonne modifiable comme une autre,
la relecture de sécurité a montré deux abus, reproduits en quatre ordres SQL :

- un entraîneur s'inscrivait comme titulaire d'une fiche et la lisait ensuite **à vie**,
  y compris après la fin de son adhésion — en expulsant au passage le vrai joueur de sa
  propre fiche ;
- un responsable ouvrait une fiche à un compte **étranger au club**, sans invitation ni
  consentement.

La fonction exige que le compte soit membre du club (même règle que D26) et refuse de
remplacer un titulaire déjà en place. En plus, `voit_le_joueur` ne reconnaît le titulaire
que tant qu'il est **membre actif** : une adhésion terminée ferme l'accès. Vérifié.

> **Assouplie par D135 (18 déc. 2026)** : un joueur peut aussi relier lui-même son compte à
> une fiche libre de son club, une seule fois, par `choisir_ma_fiche()` (« Qui es-tu ? »).
> `rattacher_compte_au_joueur()` ne change pas.

**D35 · 26 nov. 2026 · Une fiche joueur se crée par `creer_joueur()`, pas par une
insertion directe.** Pourquoi : au moment de la création, une politique RLS ne peut juger
que du club et du rôle — la fiche n'existe pas encore. Un entraîneur créait donc des
fiches qu'il ne pouvait ensuite ni voir, ni rattacher, ni supprimer, et `insert …
returning` lui rendait une erreur **alors que la ligne était écrite** : un clic de plus,
une fiche orpheline de plus.

La fonction oblige un entraîneur à désigner une de ses équipes : il voit donc toujours ce
qu'il vient de créer. Un responsable, qui voit tout son club, garde la création directe.

**D36 · 26 nov. 2026 · Le consentement au partage de la carte de résultats n'est écrit
que par le joueur lui-même.** Le club ne peut pas le cocher à sa place : la colonne est
retirée de ses droits d'écriture, et seule `enregistrer_consentement()` la pose, pour le
titulaire de la fiche. Pourquoi : le PRD §2 dit « La sienne, s'il y consent ». Un
consentement donné par quelqu'un d'autre ne prouve rien, et XI-02 ne pourrait pas s'y
appuyer. Le consentement au **traitement des données**, lui, reste saisi par le club :
c'est celui qu'on recueille sur papier à l'inscription.

**D37 · 26 nov. 2026 · Le journal des accès enregistre les consultations d'un client
honnête, il n'est pas une preuve contre un client malveillant.** Pourquoi : la table
`joueurs` est lisible directement par PostgREST avec la clé publique. Quelqu'un qui
appelle l'API sans passer par l'application lit les fiches de son club sans laisser de
trace, et la liste de l'effectif n'est pas journalisée non plus.

Fermer cette porte demanderait d'exposer les fiches par une fonction `security definer` et
de retirer le droit de lecture direct — ce qui casserait les filtres de E06. Décision
retenue : on l'écrit ici plutôt que de laisser croire que le journal est une preuve.
**À rouvrir au Palier 5**, quand les vidéos arriveront : là, la trace compte vraiment.

**D38 · 26 nov. 2026 · Un entraîneur au périmètre « tout le club » voit et modifie toutes
les fiches du club.** Ce n'est pas un défaut : c'est la conséquence de `entraine_equipe()`
(palier 2), qui traite le périmètre club comme « toutes les équipes ». La matrice du PRD
dit « ses équipes », et pour un entraîneur rattaché à tout le club, ses équipes sont
toutes les équipes. À savoir au moment d'inviter : un entraîneur invité **sans équipe**
reçoit, de fait, les droits de lecture d'un coordinateur. Question ouverte n° 17.

**D39 · 26 nov. 2026 · L'effectif fictif est une aide au développement, pas une fonction
du produit.** Un effectif vide propose au responsable de le remplir avec les 40 joueurs
inventés de la maquette. Pourquoi : l'effectif réel du club pilote est encore
« À COMPLÉTER » dans le PRD, et sans joueurs il n'y a rien à regarder ni à essayer.

- Le bouton ne s'affiche **que** si le club n'a aucun joueur, et seulement au responsable.
- Un bandeau orange dit ce que c'est et qu'il faut les remplacer.
- **Ce qui reste à faire avant la mise en ligne** : limiter ce bouton à l'environnement de
  développement. En l'état, le responsable du club pilote pourrait écrire 40 joueurs
  inventés dans la base réelle. Ce n'est pas grave en dev, ça le serait après le
  24 janvier. À traiter au Palier 6 (durcissement).

**D40 · 26 nov. 2026 · Le journal d'audit recopie les fiches joueurs en entier, y compris
le nom et le contact du représentant légal.** Le déclencheur du palier 2 écrit la ligne
avant et après dans `audit_log.details` ; depuis le palier 3, cela vaut aussi pour les
fiches joueurs.

Conséquence à connaître : une fiche supprimée à la demande de la personne survit dans le
journal, avec sa date de naissance. Le TRD §9 demande « données minimales » et
« suppression sur demande ».

Deux issues possibles, à trancher avec la question 15 (durée de conservation) : filtrer
les colonnes sensibles pour les fiches joueurs, ou purger le journal au-delà d'une durée
décidée. **À régler avant la mise en service du 24 janvier.**

**D41 · 26 nov. 2026 · Une politique de lecture juge sur les colonnes de la ligne, jamais
en relisant la table.** `joueur_lecture` appelait `voit_le_joueur(id)`, qui va rechercher
la ligne dans `public.joueurs` pour décider. Pendant un `insert … returning` — ce que fait
`supabase-js` dès qu'on demande la ligne créée — la ligne tout juste écrite n'est pas
encore visible à une requête de la même commande : la fonction ne trouvait rien,
répondait « non », et PostgreSQL refusait.

La fiche était pourtant écrite. L'écran annonçait une erreur, la personne recommençait, et
chaque clic laissait une fiche de plus derrière lui.

Comment c'est passé entre les mailles : la migration avait bien été jouée sur un
PostgreSQL jetable, mais avec un `insert` **sans** `returning`. Le défaut n'est apparu
qu'au premier vrai appel depuis l'application. Corrigé par `0004_lecture_fiche.sql`.

**La leçon pour les paliers suivants** : toute politique de lecture doit être essayée avec
un `insert … returning`, pas seulement avec un `select`. C'est le chemin normal de
l'application, pas un cas tordu.

**D42 · 26 nov. 2026 · Les écrans gardent de l'air sous leur dernier élément
(`pb-28`, 112 px).** Pourquoi : sur un écran d'iPhone, un bouton principal collé au bas
d'un formulaire long se retrouvait **entièrement sous le pli**, et la page refusait de
descendre jusqu'à lui. « Créer le club » était inatteignable au doigt.

Mesuré sur le vrai gabarit iPhone 13 (390 × 664) : avant, le bas du bouton tombait à
708 px pour une fenêtre de 664 ; après, à 636. Les parcours Playwright le vérifient à
chaque exécution, puisqu'ils cliquent vraiment dessus.

C'est aussi un confort : le pouce atteint mal le tout dernier pixel d'un écran.

**D43 · 26 nov. 2026 · Nassim dit quoi faire, dans l'ordre qu'il veut ; les paliers
deviennent une liste de contrôle à solder à la fin, plus un calendrier à suivre.**
Pourquoi : il voit l'application vivre et sait mieux que le plan ce qu'il a besoin de
regarder ensuite. Le plan a été écrit avant d'avoir rien sous les yeux.

Ce qui ne change pas, et qui n'est pas négociable :

1. **Rien hors du périmètre de `docs/PRD.md`.** Une idée qui en sort est notée dans
   `docs/IDEES-HORS-PERIMETRE.md` et n'est pas codée. C'est la règle de `CLAUDE.md`, et
   elle protège les 150 heures du projet.
2. **Chaque table métier garde son `club_id`, sa RLS et ses tests** — dans la même
   migration. Travailler hors ordre ne veut pas dire travailler sans filet.
3. **`docs/PLAN.md` reste le registre** : chaque chose faite y est cochée, même faite
   hors de son palier. À la fin, on relit la liste et on solde ce qui manque.

Ce que je dirai à chaque demande, en une ligne : si c'est **dans le PRD et faisable tout
de suite**, si c'est **dans le PRD mais bloqué par autre chose** (et par quoi), ou si
c'est **hors périmètre** (et je le note au lieu de le coder).

**Trois choses ne peuvent pas glisser**, quel que soit l'ordre :
- la **mesure d'une vraie vidéo iPhone à 240 images/s** — risque n° 1, toujours pas levé ;
- la **mise en service au club le 24 janvier**, qui demande présence et notifications ;
- l'**essai à blanc du 24 février**, qui donne l'erreur type de chaque test — sans elle,
  aucun « progrès » ne peut être affirmé le 3 mars.

**D44 · 26 nov. 2026 · Un joueur déclare, l'entraîneur constate — et c'est le constat qui
compte.** La convocation porte deux motifs : celui que le joueur annonce (`motif`) et
celui que l'entraîneur constate le jour venu (`motif_constate`). C'est le second qui
décide du calcul des séries.

Pourquoi : sans cela, un joueur pointé absent se déclarait « blessé » après coup — une
absence blessée ne cassant pas la série (XI-06), il neutralisait son absence lui-même.
Et personne ne pouvait le corriger, puisque le motif appartenait au joueur. Trouvé par la
relecture de sécurité, reproduit en trois ordres SQL.

Deux verrous désormais : la réponse d'un joueur est refusée une fois la séance pointée, et
l'entraîneur peut poser son propre constat.

**D45 · 26 nov. 2026 · On ne convoque qu'un joueur rattaché à l'équipe de l'événement.**
Un entraîneur convoquait à sa séance un joueur dont il n'a pas le droit de lire la fiche,
et récupérait ainsi son motif d'absence tout en dégradant son taux de présence. Même
classe de faille que celle fermée au Palier 3 pour les rattachements d'équipe : on ne
rattache à quelque chose que ce qu'on a déjà le droit de voir.

**D46 · 26 nov. 2026 · Le taux de présence ne compte que les séances POINTÉES, et la
« saison » est bornée par la saison de l'équipe.** Trois erreurs de calcul corrigées d'un
coup, toutes trouvées par la relecture :

- une séance à venir comptait déjà comme une absence. Un joueur présent 5 fois sur 6
  affichait 71 % au lieu de 83 %, et passait sous un seuil de 70 % à cause d'une séance
  qui n'avait pas eu lieu ;
- un joueur convoqué mais jamais pointé affichait **0 %**, alors que la règle est
  claire : un zéro accuse à tort. Il n'apparaît plus, et l'écran affiche « — » ;
- un joueur dont la dernière séance est une absence **disparaissait** du tableau des
  séries, au lieu d'afficher « série : 0 » — la lecture inverse de la vérité.

Conséquence à connaître : une séance datée hors de la saison de l'équipe ne compte pas
dans le taux « saison ». C'est le sens de la phrase, mais il faut le savoir quand on
saisit de l'historique.

**D47 · 26 nov. 2026 · Le tableau de présence de l'équipe (E16) est réservé au staff.**
XI-06 dit que les séries sont « visibles par le joueur et l'équipe ». La base, elle, ne
montre à un joueur que ses propres lignes — ouvrir celles des coéquipiers exposerait leurs
motifs d'absence, que le TRD §9 traite avec prudence.

Retenu : le joueur voit SA série et SON taux sur sa fiche ; le tableau d'équipe reste au
staff. À rouvrir si tu veux un classement de présence visible de tous — ce serait alors
sans les motifs.

**D48 · 27 nov. 2026 · L'évaluateur d'un atelier est un entraîneur du club, et seul le
responsable le nomme.** Le lien « évaluateur » donne le droit de saisir ET de lire les
résultats de l'atelier : il ne s'écrit donc pas comme une colonne ordinaire, exactement
comme le lien entre une fiche et un compte (D34).

Deux abus fermés, reproduits par la relecture : un entraîneur s'inscrivait comme
évaluateur de l'atelier d'un collègue et lisait les résultats d'équipes qu'il n'encadre
pas, journée encore en brouillon ; et le responsable pouvait nommer n'importe qui — un
joueur, ou lui-même — ce qui contournait les deux « Non » de la matrice (« Saisir
résultats : Responsable = Non, Joueur = Non »).

**D49 · 27 nov. 2026 · Une journée publiée est figée, et un garde-fou qui ne sait pas
refuse.** Trois trous dans le gel, tous reproduits :

- les **vidéos** n'étaient pas gelées : on pouvait déplacer les images de départ et
  d'arrivée d'une mesure publiée, et la mesure affichée ne correspondait plus à sa preuve ;
- **supprimer l'atelier ou la journée** effaçait des résultats publiés **sans un mot** :
  la cascade supprimait le parent avant que le déclencheur ne cherche son statut, qui
  valait alors NULL — et le test laissait passer. Un garde-fou qui s'ouvre quand il ne
  sait pas ne garde rien : il refuse désormais sur NULL, et les mesures retiennent leur
  atelier (`on delete restrict`) ;
- le **protocole d'un atelier** était remplaçable : des secondes « plus bas = meilleur »
  déjà publiées se relisaient en mètres « plus haut = meilleur », sans toucher au
  protocole. Un atelier change d'évaluateur ou de groupe, jamais de protocole.

**D50 · 27 nov. 2026 · L'erreur type peut passer d'estimée à mesurée, une fois, et
seulement en changeant de valeur.** Le verrou d'EVAL-F02 gelait tout, erreur type
comprise. Or l'erreur type **se mesure entre l'essai à blanc du 24 février et la semaine 0
du 3 mars** — donc forcément après que des tentatives existent. Le protocole de preuve
était impossible : la seule issue aurait été une version 2, et deux versions ne se
comparent jamais.

La transition est étroite : d'estimée à mesurée, et la valeur doit changer en même temps.
Cocher « mesurée » sans rien mesurer est refusé — ce serait présenter une estimation
comme un étalonnage, ce qu'EVAL-F06 interdit.

**D51 · 27 nov. 2026 · L'évaluateur d'un atelier mesure tous les joueurs de son atelier,
même hors de ses équipes.** C'est une entorse assumée au « ses équipes » de la matrice, et
elle vient d'EVAL-F01 : les trois ateliers se découpent **par poste** — gardiens et
défenseurs, milieux, attaquants — à travers tout le club, pas par équipe. L'entraîneur des
milieux mesure donc les milieux des seniors et de la réserve.

Ce n'est tenable que parce que D48 ferme le robinet : on ne devient pas évaluateur tout
seul. Sans lui, ce serait un libre-service.

**D52 · 27 nov. 2026 · Les protocoles portent un `catalogue_code`, dès maintenant.** La
bibliothèque de tests appartient au club — l'erreur type du sprint 30 m, c'est la
variation mesurée **avec ce chronomètre, ce terrain, ces éducateurs** — donc `protocoles`
garde son `club_id`.

Mais sans référence partagée, deux clubs auront deux identifiants pour « le même » sprint
30 m, et plus rien ne dira que c'est le même test : le rapprochement se ferait sur un nom
saisi à la main, où « Sprint 30 m » et « sprint 30m » ne se rencontrent jamais. La colonne
`catalogue_code` s'ajoute donc pendant que la base est vide. La table de catalogue, elle,
viendra avec la liste signée par les trois éducateurs.

**D53 · 27 nov. 2026 · La tentative qui compte est la MEILLEURE des tentatives valides.**
Un protocole à trois essais se lit sur le meilleur : c'est l'usage du terrain, et c'est
aussi ce qu'on compare d'une journée à l'autre.

Le piège n'est pas le choix, c'est qu'il soit fait **deux fois**. `rang_du_joueur()` dans
la base et `mesureRetenue()` dans `src/lib/evaluation/rapport.ts` appliquent la même
règle, mot pour mot : le joueur lit son rang calculé par la base, son éducateur lit le
classement calculé à l'écran. S'ils divergeaient, personne ne s'en apercevrait avant des
mois — et le jour où quelqu'un s'en apercevrait, il n'aurait plus confiance en aucun des
deux. La règle est vérifiée des deux côtés avec les mêmes chiffres.

Une tentative écartée ne compte pas, même si c'est la meilleure : un chronomètre mal
déclenché donne souvent le meilleur temps du jour. Si elle comptait, écarter une
tentative n'aurait aucun effet.

**D54 · 27 nov. 2026 · L'atelier gèle avec sa journée, et une journée se supprime en
deux temps.** Le gel ne couvrait pas les ateliers : on pouvait en ajouter ou en retirer
un sur une journée publiée, donc changer le rapport que les joueurs avaient déjà lu.

Le déclencheur refuse aussi quand il ne trouve pas le statut (D49). Conséquence assumée :
supprimer une journée ne peut plus emporter ses ateliers par cascade, puisque la journée
serait déjà partie quand le déclencheur cherche son statut. `supprimerJournee()` retire
donc les ateliers **d'abord**, pendant que la journée est encore là pour se faire lire.
C'est un geste explicite plutôt qu'une cascade silencieuse, et c'est mieux ainsi.

**D55 · 27 nov. 2026 · Une mesure et sa vidéo s'écrivent en un seul appel, et un renvoi
n'écrit rien.** `enregistrer_mesure()` existe pour deux raisons, et aucune n'est du
confort :

- XI-03 exige qu'un test mesuré en vidéo porte sa vidéo, et le garde-fou qui le vérifie
  regarde **à la fin de la transaction**. Deux appels depuis le téléphone, ce sont deux
  transactions : la première n'aurait pas encore sa vidéo et serait refusée. Sans cette
  fonction, aucun test vidéo n'était saisissable ;
- hors réseau (TRD §5), le téléphone génère l'identifiant et peut renvoyer la même mesure
  plusieurs fois. Un identifiant déjà écrit rend la main sans rien faire. Le renvoi tardif
  d'une mesure déjà enregistrée ne se heurte donc pas au gel de la journée — il n'écrit
  rien, il n'y a rien à refuser.

Elle est `security invoker` : les politiques décident, exactement comme pour une écriture
ordinaire. Seul l'évaluateur de l'atelier passe.

**D56 · 27 nov. 2026 · Un test relit les colonnes demandées à Supabase.** Deux vrais
défauts écrits le même jour : `profiles.nom_affiche` (la colonne s'appelle `nom`) et
`joueurs_equipes.fin` (elle s'appelle `jusqu`).

Ni TypeScript ni ESLint ne peuvent les voir : un nom de colonne est une **chaîne**, et le
type de retour est celui qu'on déclare soi-même — il mentait sans broncher. À l'exécution,
PostgREST aurait répondu « column does not exist », et comme plusieurs de ces lectures
ignorent volontairement l'erreur pour ne pas casser un écran, le résultat aurait été une
liste vide, un nom manquant, un rang absent. **Un affichage faux, jamais un plantage** —
le genre de défaut qu'on découvre six mois plus tard, sur le terrain.

`tests/unit/colonnes.test.ts` lit les migrations, lit les requêtes du code, et compare.
Il a été vérifié en réintroduisant le défaut d'origine : il le rattrape.

**D57 · 27 nov. 2026 · L'évaluateur est entraîneur à chaque lecture, pas seulement le
jour où on l'a nommé.** `tient_l_atelier()` ne demandait que « membre du club ». Le
contrôle du rôle était fait par le déclencheur, c'est-à-dire **au moment de l'écriture**
de `evaluateur_id`, une fois pour toutes.

Reproduit : l'adhésion d'entraîneur se termine, la personne reste membre comme joueur —
ce que le PRD permet explicitement — et elle garde le droit de lire ET d'écrire toutes
les mesures de son atelier, y compris celles d'équipes qu'elle n'a jamais encadrées. Deux
lignes de la matrice tombaient d'un coup (« Saisir : Joueur = Non », « Voir résultats :
Joueur = les siens »), et T03 avec elles.

Un rôle n'est pas un acquis : il se revérifie à chaque fois qu'on s'en sert.

Dans la même famille, `evaluateur_id` était resté dans le `grant insert` des ateliers
alors qu'il avait été retiré du `grant update` : un entraîneur créait un atelier en s'y
inscrivant lui-même. D51 — l'évaluateur mesure hors de ses équipes — **n'est tenable que
parce que D48 ferme ce robinet**. Il était ouvert d'un côté.

**D58 · 27 nov. 2026 · Le rang est dans SON équipe. L'atelier, lui, traverse les
équipes.** Le PRD est net : « rang du joueur dans son équipe pour chaque test — 3e sur 22
au sprint 30 m ». Le calcul classait sur tout l'atelier, et comme EVAL-F01 découpe les
ateliers par POSTE à travers tout le club (D51), un joueur de la réserve se retrouvait
classé parmi les seniors, avec un effectif qui mélangeait les deux équipes.

Trois documents et deux implémentations disaient trois choses différentes — le
commentaire de la migration affirmait même « même équipe » pendant que le code ne filtrait
rien. La base et l'écran filtrent maintenant tous les deux sur l'équipe active du joueur.

Sans équipe active, **pas de rang** : on ne sait pas parmi qui le situer, et un rang
inventé serait pire que pas de rang. Même chose en dessous de deux joueurs mesurés —
« 1er sur 1 » n'est pas un classement, et la base le refuse désormais comme l'écran.

**D59 · 27 nov. 2026 · Le chevauchement de deux ateliers se juge sur les POSTES, pas sur
l'étiquette du groupe.** Comparer « tout l'effectif » à « milieux » ne fermait que la
moitié du trou : un joueur porte plusieurs postes, donc un défenseur-milieu entrait à la
fois dans l'atelier « gardiens et défenseurs » et dans l'atelier « milieux ». Il était
mesuré deux fois sur le même test et la même journée, et XI-01 trouvait deux valeurs pour
lui sans savoir laquelle compte.

Au passage, trois règles qui n'étaient tenues que par l'écran le sont maintenant par la
base : le **poste** du joueur doit entrer dans le groupe de l'atelier, le **nombre de
tentatives** du protocole est une limite, et l'**horodatage** ne s'écrit plus à la main.
Aucune des trois n'est une fuite. Toutes les trois abîment les chiffres du 3 mars — et
c'est pire qu'une fuite : une fuite se voit, un chiffre faux se publie.

**D60 · 27 nov. 2026 · Une écriture qui ne touche aucune ligne est un refus, pas un
succès.** C'est le piège central de PostgreSQL avec la RLS : quand une politique filtre en
`using`, la ligne devient invisible, l'`update` porte sur zéro ligne, et **aucune erreur
n'est levée**. Les écrans enchaînaient sur « Enregistré ».

Un éducateur voyait donc sa correction acceptée alors que rien n'avait bougé — et rien
n'entrait dans le journal d'audit non plus. Toutes les écritures du dépôt demandent
maintenant leur ligne en retour et lèvent `ACCES_REFUSE` si elle ne vient pas.

**D61 · 27 nov. 2026 · La vidéo retient sa mesure, comme la mesure retient son atelier.**
En cascade, supprimer une mesure emportait sa vidéo ; le déclencheur de gel cherchait
alors la journée via une tentative déjà partie, ne trouvait pas son statut, et refusait
(D49, fail-closed) — **même sur une journée en brouillon**. Le bouton « Retirer » ne
pouvait donc jamais retirer une mesure vidéo, c'est-à-dire exactement les tests sprint et
détente de XI-03, et le message affiché était faux par-dessus le marché.

Le dépôt retire la vidéo d'abord, puis la mesure : un geste explicite plutôt qu'une
cascade silencieuse, comme pour les ateliers d'une journée (D54).

**D62 · 27 nov. 2026 · Sur un test mesuré en vidéo, rien ne se tape à la main.** Le
formulaire de saisie avait trois champs libres : images par seconde, image de départ,
image d'arrivée. Un éducateur pressé y aurait tapé « 240 », parce que c'est ce que son
téléphone annonce.

Or **un ralenti exporté ne se lit pas à la cadence où il a été filmé**. La mesure aurait
été fausse — et fausse en silence, ce qui est le pire des deux. C'est précisément ce que
XI-03 et le TRD §6 interdisent, et le champ libre les contournait pendant que la base,
elle, faisait son travail.

L'écran de saisie ouvre maintenant le fichier, lit sa cadence dedans, refuse sous
120 images par seconde, et laisse avancer image par image. La mesure est
`(arrivée − départ) / cadence`, calculée, et le champ libre n'existe plus. Le numéro
d'image suivi est celui que le navigateur **affiche**, pas celui qu'on lui demande — ils
diffèrent parfois, et l'écran le dit.

**D63 · 27 nov. 2026 · Le joueur verra le classement de son équipe, pas seulement son
rang.** Réponse de Nassim à la question 21. Le PRD le disait déjà — « Voir classement
interne · Joueur = son rang **et la liste** » — et l'ambiguïté portait sur « la liste ».
Elle est levée : le joueur voit qui est 1er, 2e, 3e dans son équipe.

**Pas encore fait, et ce n'est pas un oubli.** Ce qui est en service aujourd'hui reste la
version discrète : le joueur lit « 3e sur 22 » et rien d'autre. Le desserrage n'est pas
un changement d'écran, c'est un changement de la règle de lecture dans la base — la
politique des tentatives ne laisse aujourd'hui passer au joueur que SES lignes, et T03
s'appuie dessus. Il faudra une fonction qui rende le classement **sans les mesures** :
des noms et des rangs, pas des chiffres. Un joueur n'a pas à connaître le temps au sprint
de son coéquipier pour savoir qu'il est devant lui.

C'est le bon sens de l'ordre : on a livré le plus fermé, on ouvre ensuite. L'inverse ne
se rattrape pas — une mesure vue une fois est vue.

**D64 · 29 nov. 2026 · ~~Un menu ☰ en haut de chaque écran,~~ et l'application dans un écran de
téléphone.** Demande de Nassim. **Le ☰ est remplacé par D90** (le cercle XI porte tout le
menu) ; l'écran de téléphone sur ordinateur reste. **Remplace la règle de navigation de `docs/DESIGN.md`**
(« barre latérale sur ordinateur et tablette ; 4 onglets en bas sur téléphone pour le
joueur : Accueil, Calendrier, Progression, Profil »), qui n'avait jamais été construite.

Fermé, le menu ne laisse qu'une barre fine : toute la place revient à l'écran. Il se ferme
en choisissant une ligne, en touchant à côté ou avec la touche Échap. Ses lignes dépendent
du **rôle actif** (S-03). En conséquence, **les tuiles de navigation et le bloc « Compte »
quittent l'accueil** : garder les deux aurait fait deux chemins à tenir à jour.

Le cadre de téléphone n'existe que **sur un ordinateur** (souris et grande fenêtre). Un
vrai téléphone, même tenu en largeur, et une tablette gardent le plein écran.

Ce que ça coûte : un module est à **deux touchers** (☰ puis la ligne) au lieu d'un onglet
toujours visible ; le joueur n'a pas de raccourci « Progression » ni « Profil » (sa fiche
reste ouverte depuis son accueil) ; et il n'y a pas de disposition large pour ordinateur ni
tablette — la tablette affiche la colonne du téléphone.

Le menu ne protège rien : il choisit ce qu'on montre. Les droits restent à la base (RLS).

**D65 · 29 nov. 2026 · La photo et la nationalité du joueur entrent dans l'application.**
Demande de Nassim, pour la fenêtre joueur de l'onglet « Gestion d'équipe » (capture 2 :
photo, nom, drapeau). **Remplace l'exclusion « photos, nationalité »** que Claude avait
posée dans `docs/specs/mise-en-page.md` et listée dans `docs/PLAN.md` §6.

- **Nationalité** : un code pays à deux lettres (`FR`, `DZ`, `MA`…). Le nom français et
  le drapeau se calculent à l'affichage : aucune liste de noms écrite à la main.
- **Photo** : compartiment de stockage **privé** `photos-joueurs`, toujours au même
  endroit `{club}/{joueur}.webp`. Lue seulement par qui voit déjà la fiche (titulaire,
  responsable, entraîneur de ses équipes), déposée ou retirée seulement par qui peut la
  modifier. Aucune photo ne passe d'un club à l'autre. Réduite à 512 px sur le
  téléphone avant l'envoi. Retirée du stockage avant la suppression d'une fiche (RGPD).
- Les adresses des photos sont signées pour **une heure** : une photo retirée, ou un droit
  retiré, peut rester visible jusqu'à une heure sur un téléphone qui l'avait déjà.

Ce que ça coûte : une migration (`0009`, à jouer par Nassim), et une donnée personnelle de
plus à protéger. La photo d'un mineur relève du consentement du représentant légal, déjà
demandé sur la fiche.

**D66 · 29 nov. 2026 · Titulaires, remplaçants et réservistes se lisent sur la feuille du
prochain match.** Choix de Nassim pour l'onglet « Gestion d'équipe » de l'Effectif.

Le match retenu est le prochain match non annulé de l'équipe, sinon le dernier joué.
Titulaire = coché titulaire sur sa feuille ; remplaçant = sur la feuille sans être
titulaire, ou convoqué sans avoir répondu « non » ; réserviste = le reste de l'équipe.
Rien n'est stocké à part : on ne peut pas avoir une composition dans l'Effectif et une
autre sur la feuille de match.

Ce que ça coûte : tant que la feuille du prochain match n'a aucun titulaire coché, le
terrain reste vide et l'écran le dit, avec un lien vers la feuille. La fenêtre joueur
affiche les **mesures réelles** (valeur, unité, marge ; « non évalué » en gris), pas de
note : la règle non négociable de `CLAUDE.md` tient.

**D67 · 29 nov. 2026 · Une note sur 99 par qualité, et une note générale, saisies par
l'éducateur.** Demande de Nassim (refonte du module Effectif, sur le modèle d'EA FC).
**Remplace, pour le module Effectif seulement, la règle « aucune note globale, aucun score
sur 100 »** de `CLAUDE.md`. Les mesures du centre d'évaluation, elles, gardent leur règle :
valeur brute, unité, marge, et jamais de comparaison entre deux versions d'un protocole.

Ce que ça coûte : une note mélange ce qu'on a mesuré et ce qu'on ignore, et deux
éducateurs ne noteront pas pareil. D'où trois garde-fous :

- **Aucune note n'est calculée.** Pas de conversion d'un sprint de 4,21 s en « 86 » : il
  faudrait inventer une échelle. Chaque note (générale comprise) est **saisie** par un
  membre du staff, avec sa date et son auteur, et l'historique est gardé (on ajoute une
  ligne, on n'écrase pas). Une qualité jamais notée s'affiche « non évaluée », en gris.
- **Les mesures brutes restent affichées à côté**, dans la pop-up et sur la fiche.
- **Pas de note générale dans la liste administrative ni dans la fenêtre de
  modification** (demande de Nassim) : elle se lit sur les cartes de la gestion d'équipe
  et dans la pop-up sportive, et se saisit dans la pop-up (« Rôle et note »). Les notes
  des qualités (rapidité, tirs…) se saisissent dans la section Évaluations de la fenêtre
  de modification, avec leur historique, comme Nassim l'a demandé pour cette section.

**D68 · 29 nov. 2026 · Formation tactique et composition enregistrée par équipe,
indépendante du calendrier.** Demande de Nassim. **Remplace en partie D66** (titulaires lus
sur la feuille du prochain match) et lève, pour ce seul point, « tactique hors périmètre »
(PRD §5) : une formation et une composition par équipe, rien de plus. Pas de consignes,
pas de style de jeu collectif.

Une composition enregistrée prime. Sans elle, l'écran propose celle de la feuille du
prochain match, puis une proposition par poste, **marquée « non enregistrée »**. Elle
s'enregistre d'un seul tenant par une fonction de la base, qui refuse les doublons, plus de
onze titulaires, un capitaine absent du onze, un joueur archivé ou d'une autre équipe.

**D69 · 29 nov. 2026 · État du joueur saisi par le staff : disponibilité, forme, moral,
condition, rôle, objectif, accélération, styles de jeu.** Demande de Nassim. Les jauges
d'EA FC (énergie, tranchant…) n'ont pas de capteur au club : elles deviennent des
**observations du staff**, datées, « non renseignées » tant que personne ne les a
remplies. Rien n'est déduit ni inventé.

**D70 · 29 nov. 2026 · Santé : seulement la disponibilité sportive, pas le dossier
médical.** Demandé par Nassim : blessures, antécédents médicaux, historique. **Pas fait,
et c'est la règle « le droit ne se décide pas comme ça »** (en tête de ce fichier). Des
données de santé relèvent de l'article 9 du RGPD : il faut un consentement explicite et
écrit du joueur (et du représentant légal d'un mineur), une durée de conservation, et la
question de l'hébergement certifié (HDS) doit être tranchée par quelqu'un qui en a la
compétence. Ce qui est fait : **disponibilité** (disponible, blessé, malade, suspendu,
absent, en reprise) **et date de reprise prévue**, sans diagnostic, visible du joueur
lui-même et de son staff seulement. Question 24 posée à Nassim.

**D71 · 29 nov. 2026 · Archiver plutôt que supprimer.** Un joueur archivé sort des
compositions et de la gestion d'équipe, reste dans l'historique (feuilles de match,
mesures) et se restaure. La suppression définitive reste au seul responsable, après
confirmation.

**D72 · 29 nov. 2026 · Onglets Tactique et Consignes dans l'Effectif ; « Gestion
d'équipe » devient « Composition ».** Demande de Nassim, d'après les captures d'EA FC
(« OM DÉFAUT », « Modifier la tactique », « Rôles »). **Remplace la limite de D68**
(« une formation et une composition, rien de plus ») et retire du hors-périmètre la
« préparation tactique, plans de jeu, zones d'influence » (`docs/IDEES-HORS-PERIMETRE.md`).

- **Tactique** : des tactiques nommées par équipe, une seule « active ». Chacune a une
  présélection (Pressing haut, Possession, Contre-attaque, Bloc équilibré), un dispositif
  (les 9 de la composition), un style de construction (passes courtes, équilibré, jeu
  direct) et une approche défensive (haute, moyenne, basse), choisis dans des menus
  déroulants obligatoires. L'aperçu du terrain suit chaque réglage. Le dispositif de la
  tactique active **devient la formation de la composition**.
- **Consignes** : des consignes d'équipe à cocher, proposées selon le style choisi, qui
  **déplacent réellement** les joueurs sur le terrain ; et, par case, un rôle et un
  objectif. Toucher un joueur le sélectionne (cyan de la charte) et peint en vert sa
  zone d'activité, calculée à partir de sa case, de son rôle, de son objectif, de
  l'approche défensive et des consignes. Aucune pop-up : un panneau à côté du terrain.
- **Écarté des captures** : le radar (règle de `CLAUDE.md`), le rose des boutons
  (charte : violet et magenta interdits, boutons verts), les logos de club.

Rien n'est calculé sur la valeur des joueurs : ce sont des intentions de jeu, posées par
l'entraîneur. Écriture par une fonction de la base qui contrôle chaque valeur ; lecture
par qui encadre l'équipe (comme les compositions, D68).

**D73 · 29 nov. 2026 · Dans le faux téléphone, toujours la mise en page de téléphone.**
Constat de Nassim sur ordinateur : dans la liste de l'effectif, le texte passait sur les
icônes et les noms disparaissaient ; dans l'onglet Tactique, terrain et réglages étaient
serrés côte à côte. Cause : les classes « grand écran » (`md:`) suivaient la **largeur de
la fenêtre**, alors que l'application s'affiche dans un écran de 390 px (D64).

- Les composants écrivent **`large:`** au lieu de `md:` : une mise en page large ne
  s'applique qu'à un grand écran **sans** cadre (une tablette, ou une fenêtre trop basse
  pour le cadre). `sm:`, `md:`, `lg:`, `xl:` sont refusés par un test
  (`tests/unit/mise-en-page.test.ts`).
- Les onglets du module sont de vrais boutons, bordés et lisibles même non choisis ; les
  flèches ◀ ▶ sont des boutons ronds.
- **Tactique** : une seule colonne (nom, présélection, réglages, puis le terrain en
  pleine largeur, en descendant). Sur une tablette seulement, réglages et terrain se
  mettent côte à côte : la place y suffit.
- **La fiche** (ouverte par-dessus toute la page) se pose exactement sur l'écran du
  faux téléphone, en mise en page de téléphone ; sur tablette, grande fenêtre centrée.
- Les titres d'écran ne grossissent plus sur ordinateur (`large:` au lieu de `sm:`).
- **Tactique et Consignes (Rôles) : toujours un joueur sélectionné**, comme sur la
  capture d'EA FC. À l'ouverture, le plus proche du rond central ; toucher un autre
  joueur change la sélection. Le joueur choisi est **en bleu, carte pleine** (cyan de la
  charte), sa zone d'activité est en vert, et **son rôle est expliqué sous le terrain**
  (rôle, objectif, points forts, points d'attention ; réglable en modification) au lieu
  du message « Touchez un joueur ».
- Liste, sous 380 px : les boutons d'action passent sous le nom ; rien n'est retiré.

**D74 · 29 nov. 2026 · Le menu perd Présence, Bibliothèque de tests et « Changer de club
ou de rôle » ; il gagne Entraînement.** Demande de Nassim (capture du menu ☰), qui a
choisi de **supprimer ces fonctions** après qu'on lui en a dit le coût, puis tranché les
trois points ci-dessous. **Remplace** ce que disaient de la présence, de E02 et de E08
les décisions antérieures (notamment D23, D24, D66 pour les convocations) ; elles restent
écrites ici telles quelles, ce journal étant daté.

- **Présence supprimée** de l'application : convocations, réponses et motifs, pointage,
  taux et séries, seuil de sélection, message WhatsApp, écran E16, blocs « présence » des
  accueils, de la pop-up et de la maquette. **Les données restent en base**, non lues
  (aucune migration : règle « migrations non destructives ») ; leurs tests de droits
  restent. Ce qui n'était pas de la présence est gardé : événements, calendrier, bilan,
  annulation, feuille de match (proposée désormais à partir des joueurs de l'équipe),
  temps de jeu. Le code passe de `src/lib/presence/` à `src/lib/evenements/`.
- **Entraînement** (`/entrainement`, staff et joueur) : les entraînements d'une équipe,
  à venir puis passés (lieu, objectif, bilan, annulé), et « Programmer un entraînement »
  pour le staff. Dans l'interface, « Séance » devient « Entraînement » (en base, le type
  reste `seance`). Aucune table nouvelle.
- **Bibliothèque de tests** : n'est plus une entrée du menu ni un écran à part ; elle
  devient l'onglet **« Tests » de l'écran Évaluations** (`/evaluations/tests`), sans quoi
  le centre d'évaluation ne pourrait plus créer de test.
- **« Changer de club ou de rôle »** (E02, `/contexte`) supprimé : le rôle actif est
  **toujours le plus élevé** (responsable, entraîneur, joueur), dans le club rejoint le
  plus récemment. Une personne joueur et entraîneur voit l'application en entraîneur.

**D75 · 30 nov. 2026 · Le module Entraînement contient de vrais exercices.** Demande de
Nassim : des exercices filtrables par catégorie, une durée fixe par exercice, le nombre de
joueurs et l'intensité indiqués au début, des exercices créés par le coach, et un écran
sans latence. **Fait entrer** dans le périmètre le « contenu des entraînements /
bibliothèque d'exercices », jusqu'ici dans `docs/IDEES-HORS-PERIMETRE.md` (comme D68 et
D72 l'ont fait pour la tactique). Sa taille est compensée par la présence retirée en D74
(règle « aucun ajout sans retrait de même taille », PRD §5).

- `/entrainement` a deux onglets pour le staff : **Programme** (l'écran de D74,
  inchangé) et **Exercices** (`/entrainement/exercices`). Le joueur n'a que le Programme ;
  un joueur qui force l'adresse des Exercices est renvoyé.
- **Exercices** : en haut, le **groupe du jour** (nombre de joueurs de 4 à 30, intensité
  basse / moyenne / haute) ; puis l'**entraînement proposé** (échauffement, technique,
  tactique, physique — finition à basse intensité —, retour au calme), avec « Changer »,
  « Retirer », des exercices **ajoutés en plus** et la **durée totale** ; puis des
  **puces de catégorie** (Toutes, Échauffement, Technique, Tactique, Physique, Jeux
  réduits, Finition, Gardiens, Retour au calme, Mes exercices) et la liste. Un exercice
  non adapté au groupe est masqué, et l'écran dit combien (« Tout afficher »).
- **Catalogue** de 46 exercices écrits pour des seniors amateurs, chacun avec une durée
  fixe, des joueurs min et max, une intensité, l'organisation, le matériel, le
  déroulement, les points de coaching et des variantes. Ils reprennent la pratique
  reconnue (échauffement préventif du type FIFA 11+, rondos, jeux de position, jeux
  réduits réglés par l'espace par joueur, intermittent 15-15, sprints répétés, Nordic,
  finition, gardiens). De 8 à 24 joueurs, chaque catégorie a un exercice adapté à chaque
  intensité (testé) ; les ateliers gardiens et finition se jouent par groupes. Ce sont des
  textes : `src/textes/exercices.ts`, sans base ni réseau.
- **Exercices du coach** : table `exercices` (migration **0012**), **privée à son
  auteur**, tant qu'il est staff du club ; création et suppression, pas de modification
  en V1. Ils vont dans « Mes exercices », dans leur catégorie, et peuvent être proposés.
- L'entraînement proposé et le réglage sont **gardés sur le téléphone**
  (localStorage), pas en base : ils ne sont pas rattachés à un entraînement programmé.
  Ce rattachement, et le partage des exercices entre éducateurs, sont notés dans les
  idées.
- **Vitesse** : tout le filtrage se fait dans le téléphone (zéro réseau au toucher) ;
  chaque bouton s'enfonce dès le toucher (`touch-action: manipulation`, état pressé) ;
  écran d'attente instantané (`loading.tsx`) ; la personne connectée et le club actif
  sont lus **une fois par requête** (`cache` de React) au lieu de deux, pour toute
  l'application. Mesuré sur la version de production : environ 28 ms entre le toucher
  et l'écran à jour, 113 ms pour changer d'onglet (contre 1 075 ms sur le serveur de
  développement, qui compile chaque écran à sa première ouverture).


**D76 · 30 nov. 2026 · Audit du code : moins de lignes, mêmes fonctions.** Demande de
Nassim : auditer le code ligne par ligne, avec autant de sous-agents qu'il le faut, pour
réduire le nombre de lignes sans rien casser. Six auditeurs ont lu `src/` en entier, puis
cinq sous-agents ont réduit chacun leur zone, puis un sixième les textes et les styles.

- **Ce qui ne change pas** : chaque écran, chaque texte affiché, chaque droit vérifié par
  la base, le journal d'audit et les règles de mesure. Le gain vient des copies (champ de
  formulaire, message « base pas à jour » recopié 29 fois, `leverSiErreur` en 7
  exemplaires…), du code mort et de 75 textes jamais lus. Fondations communes :
  `src/lib/forme.ts`, `src/components/Champ.tsx`, `src/components/MessagesEtat.tsx`,
  `leverSiErreur` et `codeDe` dans `src/lib/club/erreurs.ts`.
- **Retiré, décidé par Nassim** :
  - la page `/joueurs/nouveau`, devenue orpheline : on crée un joueur par la fenêtre de
    fiche de l'Effectif ;
  - le second chemin pour envoyer ou retirer une photo, en double avec celui de l'Effectif
    (mêmes contrôles serveur) ;
  - les replis pour une base où manqueraient les migrations 0008 à 0011 : elles sont
    toutes jouées. Le message général « base pas à jour » reste.
- **Gardé, décidé par Nassim** : la maquette `/demo` (40 joueurs inventés). Elle reste
  joignable par son adresse, sans menu qui y mène.
- **Bug trouvé et corrigé** : une mesure de sprint ou de détente faite **en vidéo** était
  toujours refusée. La page n'envoie que `valeurVideo`, et le serveur ne lisait que
  `valeur`. Une photo dont l'identifiant arriverait en majuscules restait au stockage
  après la suppression de la fiche ; son chemin est maintenant toujours en minuscules
  (revue de sécurité).
- **Écarté** (risque moyen) :
  - renommer les colonnes dans les requêtes ;
  - réunir le marquage vidéo et le labo ;
  - réduire la feuille de match, qu'aucun parcours ne couvre ;
  - fusionner des textes synonymes.
- **Piège** : presque aucun fichier n'est formaté par Prettier. `npm run format` sur
  tout le projet **ajouterait** environ 1 400 lignes ; on ne le lance pas.

**D77 · 1er déc. 2026 · Un nouveau style pour toute l'application, d'après deux maquettes de
Nassim.** Nassim a envoyé deux images refaites : le Calendrier et l'onglet Exercices. Il
demande ce style partout, même dans les modules pas finis. **Complète D64, sans le
remplacer** (le ☰ reste), et ne change pas la charte D4 (les 8 couleurs).

- **Le style** : un fond en dégradé vert sombre, avec une lueur en haut à droite et un
  faisceau de lumière ; des panneaux « verre » au bord vert lumineux ; des boutons verts
  qui brillent (texte toujours noir) ; des boutons secondaires en verre avec un trait vert
  en bas ; un logo « CLUB » blanc et « XI » vert, entouré d'un trait de lumière ; une
  ligne verte sous la barre du haut ; un fil d'Ariane « Accueil › Module » ; des icônes
  (bibliothèque libre ~~`lucide-react`, licence ISC~~ **Phosphor**, licence MIT, depuis
  D90) dans les onglets, les boutons et les titres de panneau. Lueurs et dégradés n'utilisent que les couleurs de la charte, rendues
  transparentes.
- **La barre de raccourcis du bas** (Nassim n'avait pas de préférence, choix recommandé) :
  Accueil, Calendrier, Entraînement, Effectif, Statistiques pour le staff ; Accueil,
  Calendrier, Entraînement pour le joueur ; pas de barre sans club. Le ☰ garde la liste
  complète. « Matches » et « Analyse » de la maquette ne sont pas des modules : on a mis
  Effectif et Statistiques à leur place.
- **Calendrier** : une pastille verte pour un entraînement (au lieu de la cyan), un ballon
  pour un match (avec son score dessous s'il est joué), une légende dessinée, et le jour
  d'aujourd'hui encadré de vert lumineux. Le « D » ou le « E » quitte la case : « À
  domicile » ou « À l'extérieur » est écrit dans la liste du mois, rien ne se perd.
- **Vignettes d'exercice** : un dessin de terrain par catégorie (choix de Nassim), pas de
  photo, et pas de bouton lecture puisqu'aucune vidéo n'est derrière.
- **Image de fond** : Nassim la fournira plus tard. L'emplacement est prêt (variable
  `--image-fond` dans `src/app/globals.css`, fichier à poser dans `public/fond/`).
- **Gardé malgré la maquette** : nos libellés. « Ajouter à la séance » n'est pas repris,
  car le mot « séance » est interdit à l'écran. On écrit « Matchs », pas « Matches ». La
  page Exercices reste une seule page qui défile (choix de Nassim).
- **Piège** : pas de `backdrop-filter` sur un panneau ni sur la barre du haut. Il
  enfermerait dans son cadre les fenêtres `fixed` qu'il contient (voile du menu, fenêtre
  joueur, confirmation).

**D78 · 1er déc. 2026 · L'espace joueur « XI Évolution », d'après cinq maquettes de
Nassim.** Demande de Nassim, absent pendant le travail, qui a laissé Claude trancher (« valide
tout seul ce qui te semble le plus adéquat »). Spec : `docs/specs/espace-joueur.md` ;
maquettes : `docs/maquettes/D78-modele-*.webp`. **Complète D77 (barre du bas) et D63
(classement), sans les remplacer.**

- **Deux adresses, une mise en page.** `/evolution` : l'espace du joueur connecté, sur la
  vraie base, avec ses droits (sa fiche, ses mesures publiées, les événements de ses
  équipes, son temps de jeu) ; l'adresse ne prend aucun identifiant de joueur.
  `/demo/evolution` : la même page avec un joueur fictif (D19), bandeau « données
  fictives ». Tant qu'un joueur n'a ni fiche reliée ni mesure, la vraie page propose
  « Voir un exemple », qui mène à la maquette : c'est le seul lien de l'application vers
  `/demo` (D76 disait « sans menu qui y mène » ; ce lien n'est pas dans le menu).
- **Onglets** : Mon profil, Évaluations, Progression, Entraînement, et Statistiques (vraie
  page) ou Plus (maquette). Le joueur reçoit « XI Évolution » dans le ☰ et « Évolution »
  dans la barre du bas (Accueil, Calendrier, Entraînement, Évolution). Le staff ne l'a pas.
- **Ce que nos règles ont changé aux maquettes** (CLAUDE.md : les règles l'emportent sur
  les captures) : le « Niveau global 78/100 » devient un **bilan des tests** (combien en
  progrès, incertains, en recul, mesurés) ; les barres « Technique 82 » deviennent la
  mesure brute ± marge et le rang ; le **radar** devient les postes sur un petit terrain ;
  les courbes tracent des **mesures brutes** avec leur barre d'erreur, « meilleur en
  haut », un seul test et une seule version par courbe ; « Points forts » et « Axes
  d'amélioration » sont **calculés à la volée d'après les rangs** (premier tiers / dernier
  tiers ou recul) ; la « séance du jour » vidéo devient le prochain entraînement.
- **Hors V1, seulement dans la maquette** : défis et quêtes avec points et récompenses
  (M09), conseils « IA » et recommandations (propositions par IA, hors périmètre). Ils ne
  sont pas codés comme fonctions : données fictives, pastille « Maquette », avertissement
  « hors de la V1 ». Les conseils de la maquette sont écrits à partir des rangs, pas par
  une IA ; les recommandations sont prises dans le vrai catalogue d'exercices. Rien ne
  s'appuie sur la présence (D74), la santé (M08) ou des capteurs (D3). Les couleurs des
  défis spéciaux (orange, cyan, vert) remplacent le violet de la maquette. **Les faire
  entrer dans l'application est une décision à prendre par Nassim** (elle élargirait le
  périmètre : il faudrait retirer une fonction de même taille, PRD §5).
- **Pas encore fait** : la liste nominative du classement (D63) demande une fonction en
  base et une relecture de sécurité ; l'espace montre le rang du joueur, test par test.
- **Droits** : aucune table, migration ni politique ne change ; pas de relecture de
  sécurité nécessaire. L'accès à la fiche est journalisé comme sur la fiche.

**D79 · 2 déc. 2026 · Un nouveau module, « XI Quête » : le protocole de montée en niveau
du document de Nassim.** Demande de Nassim : « crée un nouveau module et place-y ces
tests, appelle-les comme tu veux, mets ce qu'il y a dans le PDF »
(`Le-Systeme-100-exercices-football.pdf`, 66 pages : 100 exercices sans matériel,
10 paliers, 6 rangs de E à S, quête quotidienne, XP, série de jours, zone de pénalité,
test d'entrée, annexes cardio et prévention). Nassim, parti dormir, a laissé Claude
valider seul. Spec : `docs/specs/quete.md`. **Élargit le périmètre du PRD (§5 « M09
missions/XP ») et fait une exception à « aucune note globale », sur demande expresse.**

- **Le coût, dit en deux phrases** : environ une semaine de travail et une migration à
  jouer (0013), prises sur ce qui reste avant le 3 mars (mise en ligne, notifications,
  saisie hors réseau). C'est fait parce que Nassim le demande ; la V1 n'a rien perdu
  d'autre, mais aucune fonction n'en a été retirée (PRD §5 demandait d'en retirer une de
  même taille : à trancher par Nassim).
- **Privé au joueur seul** (réponse de Nassim, 2 déc.) : ce qu'il fait (palier de départ,
  tests d'entrée, journées) n'est lu par personne d'autre, ni coach, ni responsable, ni
  autre club. Le staff a « XI Quête » dans son menu ☰, mais n'y voit que les 100
  exercices et le guide. Garanti par la base (RLS, migration 0013), testé.
- **XP, rangs E à S, titres : des COMPTES de jours faits, jamais une note.** Ils ne
  mesurent pas ce que vaut le joueur ; ils ne sont montrés qu'à lui, jamais dans
  l'Effectif ni dans XI Évolution ; aucune note sur 100. Ils sont **calculés à la volée**
  à partir des journées enregistrées (règle des rangs) : la base ne garde que les faits.
- **Ce que nos règles ont changé au document** : le **radar** des six axes devient des
  **barres** (« volume de travail fait », pas une mesure) ; le mot « séance » est
  remplacé partout (D74) ; les **douleurs signalées**, l'**écart droite/gauche** et les
  signaux d'alerte ne sont **pas enregistrés** (santé, question 24) : ils restent des
  conseils, et la checklist de trente secondes règle la quête dans le téléphone sans
  rien envoyer ; les **tests d'entrée** sont des valeurs déclarées, sans marge d'erreur
  connue : montrées brutes et datées, ils servent à placer, jamais à déclarer un
  « progrès » (règle des 2 × l'erreur type).
- **Les noms** : « Le Système », « Monarque » et « Monarque de l'Ombre » renvoient à une
  œuvre existante ; le module s'appelle **XI Quête**, le protocole « Protocole de
  montée en niveau », le rang S « Légende », le titre des 100 jours « Centenaire ».
  Le reste (Éveil, Apprenti, Confirmé, Avancé, Élite, Constant, Discipliné, Inébranlable)
  est gardé.
- **Lectures du document** (écrites dans la spec et affichées dans le guide) : l'exemple
  de quête annonce 176 XP, sa propre formule donne 171, on suit la formule ; « exercices
  par quête » compte les blocs Explosif, Force et Centre ; le vendredi, veille de match,
  ne garde que pliométrie et vivacité (trois au plus) ; les sorties de course suivent le
  tableau des rangs (footing dès le rang E) et non le rang de leur fiche, et une deuxième
  sortie intense ne tient pas dans une semaine avec match ; le Nordic passe le lundi et
  le jeudi ; une semaine sur quatre est allégée (60 %) ; le palier de reprise vaut pour
  la quête du retour, le palier acquis ne descend jamais ; les titres restent acquis.
- **Après la vérification** : le palier du jour n'est plus stocké (il se recalcule) ;
  l'XP annoncée avant validation et l'XP comptée viennent de la même fonction.
- **Joueur et maquette** : `/quete` sur la vraie base ; `/demo/quete` avec un joueur
  fictif au rang C (D19), où cocher et valider marchent en mémoire (D21). Barre du bas du
  joueur : Accueil, Calendrier, Entraînement, Évolution, Quête (complète D77).
- **Après la relecture de sécurité (aucun point bloquant)** :
  - **RGPD (TRD §9)** : chacun **lit et efface toujours ce qui est à lui**, même après
    avoir quitté le club ; créer ou modifier exige d'être joueur actif. (Une suppression
    ne touche que les lignes qu'on peut lire : la lecture ne dépend donc pas du rôle.)
    Le joueur a un bouton « Effacer toutes mes données de quête » (onglet Progression).
    Un joueur PARTI n'a plus l'écran : la base le lui permet, l'écran viendra avec
    l'export du joueur (TRD §9), qui devra inclure les trois tables de quête — et
    l'export du staff jamais.
  - **Pas de journal d'audit** pour ces tables : ce ne sont ni des fiches, ni des vidéos,
    ni des modifications sensibles, et personne d'autre que le joueur n'y accède.
  - Un exercice ou un défi ne peut pas être inscrit deux fois le même jour (contrainte).
  - La maquette est partagée par tous ses visiteurs : elle prévient de n'y saisir aucun
    vrai résultat.
  - Joueurs mineurs (compte en lecture seule, PRD §2) : non imposé par la 0013 ; sans
    effet pour le club pilote (seniors), à reprendre si des mineurs arrivent.
  - Un compte à la fois responsable et joueur du même club passe la règle « joueur » mais
    ne lit que ses propres lignes ; l'écran l'ouvre en responsable (D74), donc sans quête.

**D80 · 2 déc. 2026 · XI Quête : un classement, à côté de « Aujourd'hui ».** Demande de
Nassim : la place, le nom et le prénom, la miniature de la photo de la fiche, le rang et
les points, avec les catégories les plus pertinentes. **Complète D79** (qui disait « visible
du joueur seul ») et réalise, pour XI Quête, l'esprit de D63 (classement nominatif).
Spec : `docs/specs/quete.md`, section Classement.

- **Le coût, dit en deux phrases** : les totaux d'un joueur (points, rang, série, quêtes
  validées) deviennent visibles de son équipe, de son club et du staff, et son nom et sa
  photo s'il l'accepte. Il faut une migration de plus (0014), une relecture de sécurité,
  et l'élargissement de la lecture des photos aux membres du club pour qui a accepté.
- **Consentement (réponse de Nassim)** : chacun choisit d'apparaître avec son nom et sa
  photo (non par défaut, révocable à tout moment). Celui qui refuse **reste classé, avec
  ses points, mais anonyme** (« Joueur masqué », une silhouette) : le premier ne se fait
  jamais doubler par quelqu'un d'invisible. Aucun nom, photo ni identifiant d'un masqué
  ne quitte la base.
- **Périmètre (réponse de Nassim)** : par défaut l'équipe du joueur ; « Tout le club » en
  option. **Staff** : le coach et le responsable voient le classement, jamais les journées
  ni les tests.
- **Catégories (choix de Claude)** : Points (l'XP totale), Points de la semaine (depuis
  lundi : tout le monde repart à zéro chaque semaine), Série (jours d'affilée, la
  régularité) et Quêtes validées. Égalité : même place, la suivante saute (1, 2, 2, 4).
- **Rien n'est stocké de ce qui se calcule, et rien de plus que des totaux ne sort de la
  base** : `quete_totaux` (0014) rejoue les journées dans la base, avec la règle de
  `rejouer` écrite à l'identique (calcul en double précision, arrondi de `Math.round`) ;
  `classement_quete` ne rend que points, points de la semaine, série, quêtes validées et
  palier. Vérifié : 60 historiques tirés au hasard donnent les mêmes chiffres des deux
  côtés (`tests/unit/quete-concordance.test.ts`, à relancer sur un Postgres local avec
  `QUETE_CONCORDANCE_PSQL`), et un test de droits compare la base à l'application. L'XP des 100 exercices
  est écrite en base et vérifiée contre le catalogue (même règle à deux endroits, D53/D58).
- **Après la relecture de sécurité** (deux points bloquants, corrigés) : la première
  version envoyait l'historique jour par jour de chacun (le calcul se faisait dans
  l'application) ; elle rend désormais des totaux. Les lignes sortent dans un ordre tiré
  au hasard, et l'écran départage sans s'appuyer sur cet ordre : leur ordre ne trahit
  plus un joueur masqué. La photo n'est lisible par le club que tant que le joueur
  figure au classement (joueur actif, rattaché, fiche non archivée) ; le consentement se
  retire toujours, même après le départ du club ; les adresses de photo du classement
  durent cinq minutes ; les textes d'information disent ce qui est montré, à qui, et
  qu'en commençant la quête on entre dans le classement, anonyme.
- On ne classe que ceux qui ont commencé leur quête, dont la fiche est reliée au compte
  et rattachée aujourd'hui à une équipe.
- **L'onglet Classement ne montre que le classement** (Nassim, le même jour) : la carte de
  rang et le réglage « Apparaître avec mon nom et ma photo » n'y figurent pas ; le réglage
  est dans l'onglet Progression.
- **Une seule liste, simple** (Nassim, le même jour, remplace les catégories et le choix
  du périmètre ci-dessus) : Place · Joueur (miniature de la photo de la fiche, prénom et
  nom) · Rang · Points (l'XP totale). Le joueur voit son équipe (le club s'il n'en a
  pas) ; l'entraîneur, son équipe ; le responsable, tout le club. Un nom ouvre la fiche
  quand on a le droit de la lire : le staff ; un joueur, la sienne seulement (T03). La
  base calcule toujours les autres totaux (semaine, série, quêtes validées), sans qu'ils
  soient affichés.

**D81 · 3 déc. 2026 · Le cercle XI remplace la barre de raccourcis du bas.** Demande de
Nassim, avec un modèle (`docs/maquettes/D81-modele-cercle.webp`) : « remplace toutes les
barres, place le cercle en bas au centre, pas trop gros pour ne pas gêner l'affichage,
dispose les icônes sur l'extérieur du cercle ; les boutons gardent la même fonction ».
**Remplace la barre du bas de D77** ~~(le menu ☰ de D64 reste : il porte les autres modules
et la déconnexion)~~ — **D90** : le ☰ a disparu, le cercle porte tout le menu.

- **Au repos, seul le petit cercle XI** (3,75 rem) est visible, en bas au centre : il ne
  cache rien (choix de Nassim). Un toucher déploie les raccourcis **en arc autour du
  cercle** ; Échap, un toucher à côté ou le choix d'un raccourci le referment.
- ~~**Les mêmes raccourcis, les mêmes adresses** que la barre : joueur → Accueil,
  Calendrier, Entraînement, Évolution, Quête ; staff → Accueil, Calendrier, Entraînement,
  Effectif, Statistiques.~~ **D90** : toutes les entrées du menu. Un parcours touche chaque
  tuile et vérifie l'écran ouvert.
- **Couleurs** : la charte n'a pas de jaune ; la virgule jaune du modèle est orange
  (`incertain`). Icônes : un plot pour Entraînement, un trophée pour Quête, comme sur le
  modèle.
- L'arc est calculé pour tenir dans un écran de 320 px (test unitaire).

**D82 · 3 déc. 2026 · Le nouveau logo CLUB XI, dans l'application.** Demande de Nassim, avec
un modèle (`docs/maquettes/D82-modele-logo.webp`) : « remplace le logo de l'application par
ce logo, uniquement sur l'application ». **Remplace le logo lumineux de D77** (« CLUB »
blanc, « XI » vert, trait de lumière).

- « CLUB XI » tout en blanc, Montserrat Black Italique ; deux virgules vertes autour de
  « XI », dessinées en SVG (`LogoClubXI`, `src/components/Icones.tsx`), le texte venant
  de `fr.ts`.
- Dans la barre du haut et sur l'écran de connexion. **Pas** dans l'icône de l'écran
  d'accueil du téléphone ni dans celle de l'onglet du navigateur (« uniquement sur
  l'application »).

**D83 · 3 déc. 2026 · XI Quête a un onglet Santé : repas, poids et IMC, pas.** Demande de
Nassim : « un onglet santé avec la nutrition et la prise de photo, le nombre de kcal présent
sur la photo, additionné quand les photos sont du jour même, un historique en dessous, une
saisie du poids manuelle et une courbe avec l'IMC dessus, et un petit bouton à côté
"nombre de pas" avec le nombre de pas fait ». **Élargit le périmètre** (le PRD met « M08
santé/nutrition » hors V1) et **remplace, pour ce seul onglet, « pas de donnée de santé »**
(TRD §9, D79). Coût : une migration de plus (0015) et des données de santé à protéger
(RGPD, art. 9). L'ajout ne retire rien d'autre (règle « aucun ajout sans retrait de même
taille », PRD §5) : à trancher par Nassim, comme pour D79.

**La règle D70 tient toujours** : des données de santé ne se stockent pas avant que la
durée de conservation, l'accord des mineurs et la question de l'hébergement certifié (HDS)
soient tranchés (question 24). L'onglet est donc **construit et visible dans la
maquette**, mais **la migration 0015 ne se joue qu'après la réponse de Nassim à la
question 27** ; d'ici là, la vraie page dit « cette partie attend une migration » et
n'enregistre rien.

- **Où** : un onglet « Santé » dans XI Quête, juste après « Classement ». **Le joueur
  seul** : le staff n'a pas l'onglet, et la base ne lui rendrait rien (consigne de
  Nassim : jamais le suivi calorique au staff). Rien n'entre dans le classement. (La consigne vient des contraintes
  permanentes de Nassim : « ne jamais exposer au staff […] les données privées de suivi
  calorique ».)
- **Accord d'abord** : rien ne s'enregistre avant que le joueur coche « J'accepte… » et
  active son suivi (accord daté). Il efface tout quand il veut depuis l'onglet. Parti du
  club, la base le lui permet encore, mais l'écran ne lui est plus ouvert (question 27).
- **Nutrition** : un repas = un libellé court et ses kcal, aujourd'hui ou hier. Le total du
  jour additionne les repas du jour ; l'historique, en dessous, un jour par carte.
- **La photo** : l'appareil photo s'ouvre, l'aperçu s'affiche ; **la photo n'est ni envoyée
  ni gardée** (minimisation). **Le calcul automatique des kcal à partir de la photo n'est
  pas branché** : il faut envoyer la photo à un service d'IA (Anthropic, hors de l'UE),
  une clé, et installer son kit officiel. C'est la question 27. En attendant, le joueur
  saisit les kcal ; l'écran le dit.
- **Poids** : un par jour, saisi à la main pour aujourd'hui (une nouvelle saisie le même
  jour remplace la première). **IMC** = poids ÷ taille²,
  une mesure brute, **sans catégorie** (ni « surpoids » ni couleur) : chez un sportif il ne
  sépare pas le muscle de la graisse. La taille vient de la fiche à l'activation, le joueur
  peut la changer. La courbe montre les dix dernières pesées avec l'IMC de chacune.
- **Pas** : le petit bouton « Nombre de pas », à côté du poids, porte le nombre du jour ; un
  toucher ouvre la saisie du jour. **Saisie à la main** : une page web ne peut pas lire le
  podomètre du téléphone (il faudrait une application installée, hors V1).
- **Pas de journal d'audit**, exprès : écrire « a activé son suivi » dans un journal que
  le responsable lit révélerait au staff que le joueur s'en sert.
- **Limites connues** (relecture de sécurité) : le joueur parti du club, ou qui a aussi
  un rôle de staff (rôle le plus élevé, D74), n'a pas l'onglet, donc pas de bouton pour
  effacer (la base le lui permet) ; l'administrateur du projet Supabase peut
  techniquement tout lire ; l'écran ne dit encore ni la durée de conservation ni le lieu
  d'hébergement. Tout cela se règle avec la question 27.
- Rien de calculable n'est stocké (total du jour, IMC, courbe). Un repas porte un
  identifiant créé à l'affichage du formulaire : un double envoi ne le compte pas deux fois.

**D84 · 3 déc. 2026 · Onglet Santé : les réponses de Nassim à la question 27.** Complète
D83 (et en remplace trois points, signalés ci-dessous). Nassim a choisi :

- **Conservation : 12 mois.** Ce qui a plus de 12 mois (repas, pesées, pas) est effacé
  chaque nuit par la base (`sante_menage`, planifiée par pg_cron à 3 h 17). **Tout le
  suivi d'un joueur est effacé dès qu'il n'est plus joueur du club** (adhésion supprimée,
  terminée, ou rôle changé : déclencheur sur `adhesions` ; un départ daté à l'avance est
  rattrapé par le ménage de la nuit). *Remplace* « parti du club, la base lui permet
  encore de relire et d'effacer » (D83) : il n'y a plus rien à relire.
- **Mineurs : l'onglet est fermé aux moins de 15 ans.** L'âge se lit sur la date de
  naissance de la fiche joueur reliée au compte (saisie par le club). Sans fiche reliée,
  l'onglet reste fermé, avec un message qui dit quoi faire. La base le vérifie à chaque
  création (`sante_age_autorise`), l'écran le dit.
- **Kcal par photo : branché.** Avec un **second accord**, daté et retirable à tout
  moment (« J'accepte que mes photos de repas soient envoyées à Anthropic (États-Unis)
  pour estimer les kcal »), la photo, **réduite à 1 024 px et ré-encodée dans le
  téléphone (donc sans sa position GPS)**, part chez Anthropic (modèle Claude Opus 5.5,
  effort faible). L'IA rend un libellé et un total ; **le joueur corrige avant
  d'enregistrer**. L'écran montre la marge : « entre 460 et 850 (± 30 %), ce n'est pas une
  mesure ». **L'application ne garde jamais la photo** : ni base, ni stockage, ni journal
  (Anthropic la traite selon ses propres conditions, à vérifier et citer dans la notice).
  **8 estimations par jour et par personne** au plus, tous clubs confondus, et **400 par
  jour pour toute la base** (coupe-circuit de coût), comptées par la base
  (`sante_reserver_estimation`) avant tout appel ; le compteur ne dépend pas du profil,
  donc effacer puis réactiver son suivi ne le remet pas à zéro. **Exception à « chaque
  table porte club_id »** : ce compteur (`sante_estimations`) n'en a pas, exprès, pour
  compter tous clubs confondus ; il ne contient qu'un nombre par personne et par jour, RLS
  active, aucun droit direct. *Remplace* « la photo n'est ni envoyée
  ni gardée » (D83) : elle est envoyée, seulement avec cet accord, et jamais gardée.
  Sans clé `ANTHROPIC_API_KEY` dans `.env.local`, rien ne part et la saisie à la main
  reste (l'écran le dit). Le kit officiel `@anthropic-ai/sdk` est installé.
- **Hébergement certifié santé (HDS) : Nassim demande d'abord l'avis** de quelqu'un de
  compétent (ligue, juriste, CNIL). **La migration 0015 reste donc à ne pas jouer** tant
  que cet avis n'est pas arrivé (règle D70).

Pourquoi ces choix tiennent : 12 mois suffisent pour voir une saison et la suivante ;
effacer au départ règle le joueur parti qui n'avait plus de bouton (question 27, C) ; 15
ans, c'est l'âge où un mineur peut consentir seul en France pour ce type de service (sinon
il faudrait l'accord d'un parent, plus lourd) ; un second accord pour la photo, parce
qu'elle part hors de l'UE, ce que le premier accord ne disait pas.

**Limites connues** : la date de naissance est celle que le club a saisie, l'application
ne la vérifie pas ; l'estimation peut se tromper (d'où la marge affichée et la
correction) ; Anthropic traite la photo selon ses propres conditions, à citer dans la
notice de confidentialité avant l'ouverture aux joueurs ; un responsable peut se donner
un rôle de joueur et une fiche à la date de naissance qu'il veut (l'âge est déclaratif) :
le coupe-circuit de 400 par jour borne le coût (environ 4 à 8 € par jour au pire) ; un
changement de rôle par erreur (joueur → entraîneur) efface tout le suivi, sans retour ;
un profil reste en base quand la fiche est archivée ou sa date de naissance corrigée sous
15 ans (il ne peut plus rien écrire ni estimer). Dans la **maquette** (ouverte sans
connexion, état partagé entre visiteurs), l'estimation ne marche **qu'en local**, jamais
en production.


**D85 · 3 déc. 2026 · Les informations du FCM, le calendrier de l'année et un module
« Classement ».** Demande de Nassim : « mets les informations du FCM que tu peux mettre
dans la fiche du club, remplis le calendrier de l'année dans le module calendrier et crée
un nouveau module classement ». Hors du périmètre du PRD : décidé ici. Le club pilote est
le **Football Club Montélimar** (FCM, affiliation 528941) : Seniors 1 en Régional 3 poule
G, réserve (Senior 2) en District 3 poule C. Cela répond à la question 12.

- **La FFF refuse les programmes.** Son site répond « accès refusé » (403, protection
  anti-robots) à toute demande qui ne vient pas d'un navigateur, et la contourner est
  exclu. Le bouton « Mettre à jour depuis la FFF » choisi d'abord par Nassim est donc
  **abandonné**. Nassim a tranché : **Claude relève les pages à la main** (captures et
  texte de la page dans le navigateur intégré), remplit, puis **supprime les captures**.
  Ensuite, **le responsable met le classement à jour dans l'application** après chaque
  journée (environ 2 minutes), et ajoute les scores dans la page du match comme avant.
- **Fiche du club** (Paramètres, responsable) : numéro d'affiliation, ligue, district,
  siège, couleurs, **e-mail officiel du club seulement**, nombre d'équipes ; les
  **stades** (nom, adresse) ; le **bureau : nom et rôle seulement**. Aucune colonne pour
  un téléphone ou un e-mail personnel : la FFF les publie, l'application ne les reprend
  pas (choix de Nassim). Lecture : membres du club ; écriture : responsable. Journalisé.
- **Calendrier** : les 50 matchs de la saison 2026-2027 (26 des Seniors 1 dont 4 de
  coupe, 24 de la réserve dont 2 de coupe), avec heure, domicile ou extérieur, score des
  22 matchs déjà joués, et une nouvelle colonne facultative **« compétition »**
  (« Régional 3 · Journée 9 »), aussi proposée quand on crée un match.
- **Module Classement** (`/classement`, menu ☰, **tout le club** : joueurs et staff) :
  une puce par équipe, le tableau de la poule (place, points, J, G, N, P, Bp, Bc,
  différence), la ligne du club en vert, « après la 8e journée, relevé le … », la source
  (« recopié à la main, le classement officiel de la FFF fait foi »), et les 3 prochains
  matchs de l'équipe. Le responsable seul a « Mettre à jour le classement » : une carte
  par équipe (place, nom, sept chiffres), contrôlée par l'écran et par la base. Pas dans
  le cercle XI des raccourcis (D81) : il reste à 5.
- **La règle « rangs calculés à la volée, jamais stockés » n'est pas touchée** : elle vise
  les rangs des joueurs. La place d'une équipe dans sa poule est **recopiée de la FFF**
  (document officiel, départagé aux confrontations directes, que l'application ne peut
  pas recalculer : Chaponnay est 11e devant Eybens, à points égaux et avec une moins
  bonne différence). C'est une donnée saisie, comme un score. Le différentiel, lui, est calculé
  à l'affichage, jamais stocké.
- **Construit** : migration `0016_club_fff.sql` (non destructive : des colonnes, quatre
  tables, une fonction `enregistrer_classement` qui tourne avec les droits de l'appelant)
  et fichier de données `supabase/donnees/fcm-2026-2027.sql`, rejouable sans doublon, qui
  vise le club par son numéro d'affiliation 528941 (à taper d'abord dans Paramètres,
  un seul club doit le porter), s'arrête avec un message clair sinon, et n'écrase rien
  de ce qui a été saisi (relecture de sécurité : le nom seul ne suffisait pas). Le
  3 décembre, le fichier exigeait aussi « Montélimar » dans le nom et a refusé le club
  de Nassim, qui porte 528941 sous un autre nom : ce contrôle est retiré, le numéro
  saisi par le responsable suffit, et le bilan affiche le nom du club visé.

Ce que ça coûte : un écran et une migration de plus, et une saisie à la main après chaque
journée tant que la FFF ne donne pas d'accès officiel aux données (une demande à la Ligue
AURA reste possible, c'est à Nassim de la faire). Les données relevées le 3 décembre ont
été recoupées : les bilans du FCM (6-0-2, 24 buts pour, 9 contre) et du FCM 2 (5-2-1,
24/10) sortent exactement des scores de leurs matchs ; dans chaque poule, buts marqués =
buts encaissés et victoires = défaites.

**Limites connues** : un nom d'équipe tronqué par la FFF (« Union Sportive Beauf ») est
repris tel quel ; les noms des dirigeants sont écrits comme la FFF les publie (NOM Prénom,
sans savoir où finit le nom) ; le lieu des matchs à domicile n'est pas renseigné (la FFF
ne le donne pas match par match) ; un joueur ne voit les prochains matchs que de son
équipe (les droits du calendrier ne changent pas).

**D86 · 3 déc. 2026 · Un « Espace supporter », ~~lisible sans compte~~ (l'accès est remplacé par D87 : compte obligatoire).** Demande de Nassim,
avec une maquette : « crée-moi l'espace supporter en te rappelant bien sûr de ce que nous
avions défini au départ ». **Élargit le périmètre du PRD** (§5 : « P01 Shorts et espace
supporter » et le rôle « visiteur » étaient hors V1). Spec : `docs/specs/espace-supporter.md`.

- **Le coût, dit en deux phrases** : un module et une migration de plus (0017, à jouer
  après la 0016), et les **premières pages lisibles sans compte**, donc un soin
  particulier sur ce qui devient public. Aucune fonction n'a été retirée en échange (PRD §5) :
  à trancher par Nassim, comme pour D79.
- **Les choix de Nassim (3 décembre)** :
  - contenu : les **matchs** (calendrier, scores, buteurs) et le **classement** du club,
    avec sa fiche publique. Ni actualités ni Shorts ;
  - accès : ~~**sans compte**~~, si le club publie (le responsable, dans Paramètres) ; le
    supporter choisit son club, ~~retenu dans un cookie sur son téléphone~~ (remplacé
    par D87 : compte obligatoire, club suivi gardé en base) ;
  - noms des joueurs : **avec l'accord de chaque joueur**, donné par lui seul, jamais
    avant 15 ans.
- **Ce que la maquette montre et qu'on ne fait pas** :
  - résumés, « édits », vidéos tactiques et vidéos de placement des grands championnats et
    des grands joueurs : ces images appartiennent aux diffuseurs ;
  - logos Ligue 1, Premier League, LaLiga, Serie A, Bundesliga, Ligue des champions :
    logos tiers, interdits par la charte (CLAUDE.md) ;
  - résultats « en temps réel » des grands championnats : il faudrait un fournisseur de
    données payant ;
  - ~~Shorts, actualités, notifications : non choisis.~~ (D87 : Nassim les ajoute.)
- **Sécurité** :
  - aucune table n'est ouverte sans compte. Six fonctions de lecture ne rendent que des
    colonnes listées une à une, d'un club publié. Un club non publié répond comme un club
    inexistant (page introuvable) ;
  - ne sortent jamais : fiches des joueurs, évaluations, XI Quête, santé, vidéos, notes,
    bureau, e-mail, siège, bilan des matchs, photos, dates de naissance ;
  - un nom ne paraît que si le joueur a accepté lui-même, sur cette fiche, et qu'il est
    membre actif du club, non archivé, âgé de 15 ans révolus aujourd'hui et, pour un but,
    le jour du match. L'accord tombe si la fiche change de compte ou de date de naissance
    (la relecture de sécurité a montré que le staff pouvait sinon accepter à la place
    d'un enfant) ;
  - les buteurs sans accord sont regroupés en « N autres buts », sans dire qui ;
  - publier demande le numéro d'affiliation du club, contre les faux clubs (n'importe
    quel compte peut créer un club). **À trancher par Nassim** : faut-il aussi une
    validation par CLUB XI avant qu'un club apparaisse dans la liste publique ?
  - les champs libres (adversaire, lieu, compétition) deviennent publics : le staff ne
    doit pas y écrire de nom de joueur (à dire dans les conditions d'utilisation) ;
  - limite connue : l'âge vient de la date de naissance saisie par le staff. Changer
    cette date (ou le nom, ou le compte de la fiche) fait tomber l'accord, mais une
    fiche CRÉÉE avec une fausse date adulte laisserait un enfant accepter lui-même. Les
    fiches sont journalisées ;
  - publier, retirer et l'accord du joueur sont journalisés (`clubs`, `joueurs`).
- ~~**Le « rôle visiteur » reste hors V1** : un supporter n'a pas de compte, il lit
  seulement ce que le club publie.~~ (Remplacé par D87 : le supporter a un compte, mais
  il n'est toujours pas membre du club.)
- **Construit** :
  - migration `0017_espace_supporter.sql` ;
  - pages `/supporter` (choisir son club) et `/supporter/[club]` (Accueil, Résultats,
    Calendrier, Classement, Club) ;
  - section « Espace supporter » dans Paramètres ;
  - case d'accord dans XI Évolution, onglet Profil ;
  - lien sur la page de connexion.

**D87 · 3 déc. 2026 · L'espace supporter avec son compte et sa propre interface.**
Remplace l'accès « sans compte » de D86 et ajoute des contenus ; le reste de D86 tient.
Demande de Nassim : « j'aimerais que le module supporter ait sa propre interface comme pour
les joueurs et le staff ; je veux une connexion par mail et mot de passe pour accéder à
l'espace supporter », en renvoyant à la maquette et à ce qui avait été fixé au départ.
Spec : `docs/specs/espace-supporter.md`.

- **Le coût, dit en deux phrases** : on garde l'e-mail de personnes qui ne sont pas
  membres du club, donc il faut une suppression de compte et une ligne au registre RGPD.
  Les vidéos du club engagent le droit à l'image des joueurs filmés et coûtent du
  stockage, et les notifications sur téléphone demandent deux clés et un envoi programmé.
- **Les choix de Nassim (3 décembre)** :
  - **compte obligatoire** : plus rien ne se lit sans compte ;
  - le supporter **choisit librement** son club parmi les clubs publiés, et en change ;
  - contenus ajoutés : **actualités du club**, **notifications de match**, **vidéos du
    club (Shorts)** ;
  - compte à partir de **15 ans** (case « J'ai 15 ans ou plus », datée).
- **Principe de sécurité** : un supporter **n'est pas membre** du club. Il n'a aucune
  adhésion (sinon toutes les tables du club lui seraient ouvertes) ; il a sa ligne dans
  `supporters`, qu'il ne lit que pour lui et n'écrit que par trois fonctions
  (`devenir_supporter`, `suivre_club`, `supprimer_mon_compte_supporter`). Les fonctions
  de lecture de D86 sont retirées aux visiteurs sans compte et exigent **cette ligne**
  (donc la case 15 ans) : un compte quelconque ne lit rien, le jeton d'un compte effacé
  non plus. Une session « anonyme » de Supabase est refusée ; si le compte est relié à
  une fiche joueur de moins de 15 ans, la base refuse malgré la case cochée.
- ~~**Les actus** : écrites, publiées et archivées par le responsable et les entraîneurs
  (module « Actus du club », `/club/actus`) ; la base refuse les adresses e-mail et les
  numéros de téléphone écrits de façon courante (une forme déguisée, « prenom [at]
  club.fr », passerait : le rappel à l'écran compte autant) ; un nom de joueur seulement
  avec son accord, jamais avant 15 ans (rappelé à l'écran) ; journalisées ; les joueurs
  du club ne voient que les actus publiées, le staff voit aussi brouillons et archives ;
  lues par les supporters seulement si le club est publié. **À confirmer par Nassim** :
  un entraîneur, même limité à une équipe, peut modifier ou supprimer toutes les actus
  du club (celles du responsable aussi).~~ (remplacé par D88 : personne n'écrit d'actu, elles se font toutes seules.)
- **Supprimer son compte** : depuis « Mon compte », pour un compte qui n'est que
  supporter. Un membre d'un club (adhésion, même terminée, fiche joueur, ou exercices
  créés pour un club) ne peut pas l'effacer par là. La suppression est journalisée (une
  ligne sans club : l'identifiant du compte et la date, à inscrire au registre RGPD avec
  sa durée de conservation). Elle passe par la base (`delete from auth.users`), pas par
  le service d'authentification de Supabase : à vérifier sur la base « dev » après la
  0018, par le test de droits.
- **Ce qui reste exclu** (fixé au départ, charte et droits) : vidéos, résumés et édits
  des grands championnats et des grands joueurs ; logos des ligues et compétitions ;
  résultats en temps réel.
- **En trois étapes, un commit chacune** :
  1. comptes, interface supporter, actus : migration `0018_supporter_compte.sql` ;
  2. vidéos du club : migration 0020 (la 0019 est prise par D88), stockage privé, case d'accord au droit à l'image ;
  3. notifications : d'abord une cloche dans l'application, calculée à la volée ; le
     push sur téléphone seulement après l'accord de Nassim sur les clés VAPID.
- **Construit à l'étape 1** :
  - pages `/supporter/connexion` (connexion et inscription, avec la case 15 ans),
    `/supporter/choisir`, `/supporter/compte` ; onglet **Actus** et carte « Mon club »
    dans `/supporter/[club]` ;
  - mode « supporter » de la barre : ~~menu ☰ du supporter et cercle XI à 5 raccourcis
    (Accueil, Actus, Matchs, Classement, Club)~~ (D90 : tout le menu dans le cercle XI) ;
  - le cookie du club favori est supprimé : le club suivi est gardé en base ;
  - module staff « Actus du club » ; le lien « Espace supporter » de `/connexion` mène à
    `/supporter/connexion`.
- **Écarts au plan, assumés** :
  - pas de `layout.tsx` commun : chaque page de l'espace appelle la même garde
    (`exigerCompteSupporter`), qui renvoie vers la connexion sans compte ; un lien
    partagé vers l'espace d'un club revient à ce club après la connexion ;
  - ~~le menu ☰ garde un onglet par ligne (Mon club, Actus, Résultats, Matchs,
    Classement, Le club), plus Changer de club et Mon compte~~ (D90 : dans le cercle XI,
    sans « Changer de club ») ;
  - ~~le staff peut aussi **supprimer** une actu (une erreur, un doublon), en plus de
    l'archiver ; la suppression est journalisée.~~ (D88 : le module est retiré.)
- **Limite connue** : la case « 15 ans » est déclarative, comme sur les réseaux sociaux ;
  on ne demande pas de pièce d'identité.

**D88 · 3 déc. 2026 · Les actus du supporter se font toutes seules : Actu club, Actu
football.** Remplace « les actus écrites par le staff » de D87 ; le reste de D87 tient
(compte, 15 ans, interface supporter). Demande de Nassim, après avoir vu le module
« Actus du club » : « je ne veux pas une interface où on crée une actu ; mets plutôt
qu'il ait accès aux actus comme onglet : actu club, actu football et les shorts », puis
« l'accès aux informations du club se fera tout seul ».

- **Le coût, dit en deux phrases** : on retire un module tout juste construit, et une
  petite migration (0019) ferme l'écriture des actus dans la base, sans rien détruire.
  ~~« Actu football » ne montre que des liens, pas les titres eux-mêmes, tant que la FFF
  ne donne pas d'accès officiel.~~ (remplacé par D93.)
- **Actu club** : ~~personne ne l'écrit.~~ (D96 : le staff peut de nouveau y ajouter
  une actu écrite.) Elle est calculée à la volée (rien n'est stocké) à
  partir des données que l'espace supporter lit déjà :
  - les matchs des 14 prochains jours ;
  - les 10 derniers résultats (« Victoire 3-0 contre X »), avec les buteurs nommés
    seulement s'ils l'ont accepté (D86) ;
  - les matchs annulés du dernier mois ;
  - la place de chaque équipe dans sa poule, recopiée de la FFF (D85), jamais un rang
    calculé.
- **Actu football** : Nassim a choisi les sources officielles (FFF, Ligue, District). Le
  3 décembre, les trois sites répondent « accès interdit » (403) à toute lecture
  automatique ; on ne contourne pas ce blocage. ~~On affiche donc des **liens** vers leurs
  sites, sans texte recopié ni logo~~ (D93 : les liens restent, en bas de l'Actu football,
  sous les actus de L'Équipe, les classements et les journées des grands championnats) :
  la FFF toujours, la Ligue et le District seulement
  quand la fiche du club en nomme un que l'on connaît (Auvergne-Rhône-Alpes,
  Drôme-Ardèche). Les adresses sont écrites dans le code, jamais tirées d'une saisie. Si
  la Ligue ouvre un jour un accès officiel, on pourra afficher les titres.
- **Shorts** : à l'étape 2 de D87 (vidéos du club). ~~La réponse de Nassim sur qui envoie
  les vidéos est « autre chose » : à préciser avec lui avant de commencer.~~ (Précisé : D89.)
- **Base** : migration `0019_actus_automatiques.sql`. Elle retire l'écriture dans
  `actualites` à tout le monde, la lecture `supporter_actualites` et les trois règles
  d'écriture devenues sans usage (pour qu'un droit rendu par erreur ne rouvre rien). La
  table, ses lignes (des actus d'essai), sa règle de lecture et la fonction restent.
  Retour en arrière écrit en tête. Relue par `revue-securite` : un nom de ligue piégé
  (« constructor ») faisait planter l'onglet, corrigé et testé.
- **Retiré** : le module staff `/club/actus` (page, code, textes, ligne du menu).

**D89 · 3 déc. 2026 · Les Shorts du club : le responsable seul les envoie ; sur la vidéo,
J'aime et Partager seulement.** Précise l'étape 2 de D87 (vidéos du club), ne remplace
rien. Nassim : « pour le moment seulement le responsable ; sur la vidéo il ne doit y
avoir qu'un bouton partager renvoyant sur l'application et le short, et le bouton
j'aime ».

- **Le coût, dit en deux phrases** : les vidéos sont gardées chez Supabase et chaque
  lecture consomme de la bande passante ; l'offre gratuite a des quotas modestes (à
  surveiller sur le tableau de bord), au-delà il faudra l'offre payante ou des vidéos
  plus courtes. La durée de 60 s est vérifiée par le téléphone à l'envoi ; la base ne lit
  pas les vidéos, elle contrôle seulement leur poids et leur format.
- **Qui envoie** : le responsable du club, seul (page « Shorts du club », `/club/shorts`,
  dans son menu et depuis Réglages → Espace supporter). Il peut retirer un Short.
- **Droit à l'image** (prévu par D87, choix recommandé, Nassim n'a pas tranché autrement) :
  une case obligatoire, « J'ai l'accord des personnes filmées (et de leurs parents pour
  les mineurs) », datée par la base et journalisée. Elle engage celui qui publie.
- **Format** (choix recommandé) : 60 secondes au plus, 50 Mo au plus, MP4, MOV ou WebM,
  vertical de préférence. Stockage privé `shorts-club`, adresses signées d'une heure.
- ~~**Ce que voit le supporter** : Actus → **Shorts**, une vidéo par écran.~~ (Remplacé par
  D92 : les Shorts ont leur page, ouverte par une icône en haut à droite.) Une vidéo par écran. Sur la vidéo,
  deux boutons seulement : **J'aime** (avec le nombre, jamais qui a aimé ; un second
  appui retire le « j'aime ») et **Partager** (le partage du téléphone, sinon le lien
  copié). Le lien ramène dans l'application, sur ce Short ; sans compte, on passe par la
  connexion supporter et on revient sur le Short. Ni titre, ni commentaire, ni vues.
  (D92 : le lien mène à `/shorts`.)
- **Façon TikTok** (Nassim, 4 déc. : « il faudrait que ça fasse comme TikTok ») : plein
  écran sur fond noir, une vidéo par écran, on glisse vers le haut, lecture automatique de
  la vidéo visible. Son « comme TikTok » (son choix) : avec le son si le téléphone
  l'accepte, sinon muet avec « Touchez pour le son » ; ensuite, toucher = pause et
  lecture. Toujours deux boutons seulement ; une flèche Retour sort du plein écran.
- **Base** : migration `0020_shorts_du_club.sql`, non destructive (retour en arrière en
  tête, qui efface les Shorts). Tables `shorts` (lue par le responsable, écrite par
  trois fonctions journalisées) et `shorts_jaime` (aucun accès direct : seul le nombre
  sort) ; un « j'aime » part avec le Short et avec le compte du supporter. ~~Les supporters
  lisent par `supporter_shorts` (club publié, Short en ligne) et aiment par
  `aimer_short`.~~ (D92 : on lit par `shorts_de_mon_club` et `shorts_de_tous`, et
  `aimer_short` s'ouvre à qui voit le Short.) Le fichier est déposé du téléphone directement dans le stockage, puis
  la base vérifie qu'il est là avant de mettre le Short en ligne ; pour retirer, le
  fichier part d'abord, sinon la base refuse.
- **La vidéo vue est celle de l'accord** : à la mise en ligne, la base retient la version
  du fichier vérifié (type et poids enregistrés au dépôt). Un fichier remplacé ensuite
  n'est plus lisible par les supporters. (Relecture `revue-securite`.)
- **Pas de journal des visionnages** : la règle « accès aux vidéos journalisés » vise les
  vidéos privées (fiches, validation des exercices). Un Short est fait pour être vu ;
  noter chaque lecture garderait une trace de chaque supporter. L'envoi, la mise en ligne
  et le retrait sont journalisés. **Confirmé par Nassim le 4 décembre** (question 28 de
  `docs/QUESTIONS-POUR-NASSIM.md`) : « si ça allège l'application et qu'elle rame
  moins, faisons-le ». Exception écrite dans `CLAUDE.md`.
- **Limites connues** :
  - une vidéo de téléphone peut garder le lieu de la prise de vue : la page d'envoi le
    dit au responsable (couper la localisation de l'appareil photo) ; nettoyer ces
    données automatiquement demanderait de retraiter les vidéos, hors périmètre ;
  - si un club est supprimé, ses lignes partent mais ses fichiers restent dans le
    stockage (illisibles) : à nettoyer à la main, à inscrire au registre RGPD ;
  - un entraîneur ou un joueur qui devient aussi supporter voit les Shorts publiés, comme
    tout supporter.
- **Reste pour plus tard** : laisser aussi les entraîneurs envoyer (« pour le moment »).
  (D92, 4 déc. : Nassim garde le responsable seul.)

**D90 · 4 déc. 2026 · Le cercle XI devient le seul menu, et les icônes passent au style
Apple.** Demandes de Nassim : « dans l'espace supporter, supprime l'onglet Changer de club,
il existe déjà dans Mon club » ; « tout ce qui apparaît dans les 3 petits traits doit se
trouver quand on clique sur ce cercle » ; « garder les icônes en arc ; s'il manque de
place, se déplacer pour former un cercle, et donc augmenter proportionnellement la taille
du cercle, de la manière la plus ergonomique et la plus proche du design d'Apple » ; « dans
toute l'application, pour les icônes, utilise un design Apple ». Nassim absent, il a écrit
« valide tout à ma place » : les choix ci-dessous sont les recommandés. **Remplace** le ☰
de D64, l'arc de 5 raccourcis de D81 et `lucide-react` de D77. Coût : 53 fichiers d'écran
changent d'import, les parcours qui ouvraient le ☰ sont réécrits ; aucune donnée, aucun
droit ne change (pas de relecture `revue-securite`).

- **Un seul menu** : le ☰ disparaît (en haut, le logo seul). Le cercle XI porte toutes les
  entrées du rôle actif et « Déconnexion » ; l'e-mail est écrit sous le disque.
- **Arc ou cercle** : 6 tuiles au plus en arc au-dessus du XI (sans club : 4) ; au-delà,
  cercle complet autour d'un grand XI au milieu de l'écran (joueur 7, supporter 8,
  entraîneur 10, responsable 12). Le rayon est le plus petit où aucune tuile (icône **et**
  nom) n'en touche une autre ; on part du haut, ou d'un demi-pas à droite si le cercle y
  gagne. S'il ne tient pas dans l'écran, tout se réduit d'une même échelle : 87 % sur un
  iPhone de 390 px, 96 % sur un iPhone 12 Pro Max (428 px), pour 12 tuiles.
- **Façon iPhone** : disque de verre flou, tuiles aux coins à 22 %, dessins blancs pleins,
  l'écran en cours en tuile verte à dessin noir ; ouverture en ressort sans rebond depuis
  le XI, fermeture par le même chemin ; « Réduire les animations » et « Réduire la
  transparence » respectés.
- **Noms courts sous les tuiles** (14 signes au plus) : Statistiques, Évolution, Quête,
  Labo vidéo, Réglages, Shorts. Les titres des écrans gardent leur nom complet.
- **Supporter** : « Changer de club » sort du menu ; le bouton Changer de « Mon club »
  reste, ainsi que `/supporter/choisir`. « Résultats » prend un ballon (il avait la même
  icône que Classement).
- **Icônes** : Phosphor (`@phosphor-icons/react` 2.1.10, MIT), la plus proche des SF
  Symbols, qu'on n'a pas le droit d'utiliser hors des apps Apple. Seul
  `src/components/Pictos.tsx` l'importe (garde-fou en test) ; `lucide-react` est retiré.
  Poids selon la taille (`bold` sous 20 px), `fill` pour ce qui est choisi (tuile, onglet,
  « J'aime »), titres de panneau dans une petite tuile teintée.
- **Trouvé en route** : sur « Réglages du club » (et trois autres formulaires), deux
  champs de date côte à côte débordaient d'un téléphone, qui dézoomait toute la page.
  Corrigé (`min-w-0`).

**D91 · 4 déc. 2026 · Images nettes, et l'affichage taillé pour l'iPhone 12 Pro Max.**
Demande de Nassim : « optimise la résolution et la qualité de l'image dans l'application
entière, et son affichage doit se faire sur le navigateur optimisé pour un iPhone 12 Pro
Max ». Nassim absent (« approuve ce qui semble le plus cohérent ») : choix recommandés.
iPhone 12 Pro Max : 428 × 926 points, densité 3 (1284 × 2778 pixels). Aucune donnée ni
aucun droit ne change.

- **Sur ordinateur, le faux téléphone (D64) a la taille d'un iPhone 12 Pro Max** :
  428 × 926 au lieu de 390 × 844 (cadre de 452 px avec les bords) ; moins haut si la
  fenêtre l'est. La fenêtre joueur de l'Effectif suit. Le menu du cercle XI à 12 tuiles
  y est à 96 % de sa taille (87 % à 390 px).
- **Icône de l'écran d'accueil de l'iPhone** : vérifiée, déjà à sa taille exacte
  (`src/app/apple-icon.png`, 180 × 180, annoncée par Next) ; rien à changer.
- **Photos des joueurs** : affichées au plus sur 112 points, soit 336 pixels sur un écran
  ×3 ; le carré envoyé reste à 512 px (assez), la qualité passe de 0,85 à 0,9 (visages
  plus nets, quelques Ko de plus, loin de la limite de 1 Mo). Taille réservée d'avance
  (`width`, `height`) : la page ne saute plus à l'arrivée de la photo ; miniatures du
  classement de XI Quête chargées seulement près de l'écran. La photo du repas n'est pas
  touchée (déjà l'image d'origine à l'écran ; 1 024 px pour l'estimation des kcal).
- **Pas de zoom forcé** : l'iPhone zoome toute la page sur un champ écrit sous 16 px.
  Trois listes déroulantes (formation de la Composition, choix de la tactique, nombre de
  joueurs par page de la Liste) passent à 16 px. Une sonde a vérifié les 21 écrans du
  responsable à 428 px : aucun ne déborde. Le parcours de l'Effectif teste désormais
  aussi 428 px.
- Les logos, le cercle XI et toutes les icônes sont dessinés en vectoriel (SVG) : nets à
  toutes les densités, rien à faire.

**D92 · 4 déc. 2026 · Les Shorts ont leur page, ouverte par une icône en haut à droite :
onglet « Club » et onglet « Shorts » (tous les clubs publiés), et le « + » du
responsable.** Remplace une partie de D89 (les Shorts dans Actus, vus des seuls
supporters). Nassim, capture de TikTok à l'appui : « les short soit représentés par une
petite icône comme dans Snap, Insta ou YouTube… en haut à droite, là où avant il y avait
les 3 petits traits », « deux boutons transparents arrondis, Club et Short », et pour le
compte qui publie « le petit plus en blanc, remastérisé pour ne pas plagier », qui ouvre
« Importer depuis l'appareil ».

- **Ses réponses** : « Club » = les Shorts de **mon club** ; « Shorts » = ceux de
  **tous les clubs qui ont publié leur espace supporter** ; **tout le club** (joueurs,
  staff, responsable) voit les Shorts de son club, en plus de ses supporters ; le « + »
  est **en bas au centre** de la page Shorts ; **le responsable seul** publie, la case
  d'accord des personnes filmées reste obligatoire.
- **Le coût, dit en deux phrases avant de faire** : les vidéos d'un club publié
  deviennent visibles des membres et des supporters des autres clubs, et plus seulement
  des siens ; il faut une migration (0021) avec deux fonctions de lecture et un « j'aime »
  plus large, sans ouvrir aucune table ni rien à `anon`.
- **Exception écrite à « aucune donnée ne passe d'un club à l'autre »** : seuls passent,
  pour un Short **en ligne** d'un club **publié**, l'identifiant, la vidéo (adresse signée
  d'une heure, dans sa version vérifiée), le type, la date, le nombre de « j'aime », si
  la personne a elle-même aimé, l'identifiant et le nom du club. Ce sont des vidéos que
  le responsable a choisi de publier pour l'extérieur : un supporter de n'importe où les
  voyait déjà. Rien d'autre du club ne passe ; on ne sait jamais qui a aimé.
- **Mineurs (confirmé par Nassim le 4 déc. 2026 : « Garder 15 ans », question 29)** : l'onglet « Shorts »
  (les autres clubs) est fermé aux joueurs de moins de 15 ans, comme l'espace supporter
  (D87) et l'onglet Santé (D84). L'âge se lit sur la fiche joueur reliée au compte ; sans
  fiche reliée, fermé. Le staff et les supporters (15 ans et plus) y ont accès. L'onglet
  « Club » reste ouvert à **tous** les membres du club, quel que soit leur âge. La page
  le dit au joueur concerné. Pour l'ouvrir à tous, il suffit d'enlever cette condition
  de `peut_voir_les_shorts`.
- **L'icône** : un clap de cinéma blanc et plein (le dessin des Shorts dans
  l'application, Phosphor), dans un rond de verre au bord vert, à la place de l'ancien ☰,
  sur **tous les écrans** pour qui a un club ou suit un club ; vert plein quand on est
  sur la page. Pas d'icône pour un compte sans club.
- **La page `/shorts`** : plein écran façon TikTok (D89 inchangé : glisser, lecture
  automatique, son, J'aime et Partager seulement). En haut : la flèche Retour (l'écran
  d'avant ; sinon l'accueil ou l'espace du club suivi) et deux pilules transparentes aux
  bords arrondis, « Club » et « Shorts » ; la pilule choisie est blanche et pleine, avec
  un liseré vert. Le nom du club est écrit sur chaque vidéo. 50 vidéos au plus, les plus
  récentes d'abord.
- **Le « + »** (responsable seul) : en bas au centre, un rectangle blanc aux coins
  arrondis avec un « + » noir, et deux ombres décalées, verte (la charte) et blanche :
  l'esprit TikTok, sans son cyan ni son rouge. Il ouvre un panneau qui monte du bas :
  « Importer depuis l'appareil » (photothèque ou fichiers sur iPhone, explorateur sur
  ordinateur), la durée lue, la case d'accord, « Publier le Short ». Le même envoi que
  D89. La vidéo publiée arrive en tête de l'onglet Club.
- **Ce qui bouge ailleurs** : Actus de l'espace supporter perd sa partie Shorts (restent
  Actu club et Actu football) ; un ancien lien (`?onglet=actus&fil=shorts&short=…`) mène
  à `/shorts?fil=tous&short=…`. Le lien de Partager devient `/shorts?fil=…&short=…` ;
  sans compte, il passe par la connexion supporter et y revient. `/club/shorts` (tuile
  « Shorts du club » du responsable) garde la liste, les « j'aime » et Retirer ; on y
  publie par le « + » de la page Shorts.
- **Pas de journal des visionnages** (D89, question 28) : l'exception vaut désormais pour
  tout compte qui regarde un Short (membre du club, supporter, membre d'un autre club),
  pas seulement les supporters. L'envoi, la mise en ligne et le retrait restent
  journalisés.
- **Base** : migration `0021_shorts_pour_tous.sql`, non destructive (aucune table
  touchée ; retour en arrière en tête). Nouvelles : `peut_voir_les_shorts()`,
  `shorts_de_mon_club(club)`, `shorts_de_tous()` ; élargies : `peut_lire_short` (la
  vidéo) et `aimer_short`, qui exige aussi le fichier vérifié. `supporter_shorts` reste,
  plus appelée. Relue par `revue-securite` (rien de bloquant ; ses demandes : tests
  d'adhésion finie et pas commencée, de Short pas en ligne, de suivi retiré, et la
  question des moins de 15 ans, tranchée ci-dessus). **Jouée le 4 déc.** : droits 13 sur
  13 et parcours 2 sur 2 sur la base, avec une vraie vidéo publiée par le « + ».
- **Limites connues** : les « j'aime » d'un membre qui quitte son club restent (un
  nombre, sans nom ; ils partent avec le compte) ; une adresse de vidéo reste valable au
  plus une heure après la dépublication du club ou la fin d'une adhésion (déjà le cas
  avec D89).

**D93 · 5 déc. 2026 · Actu football : 3 actus de L'Équipe, les classements et les journées
des grands championnats.** Remplace la partie « Actu football = des liens seulement,
rien de recopié » de D88 ; les liens officiels (FFF, Ligue, District) restent, en bas.
Demande de Nassim : « dans actu football met des miniatures d'articles extraits du site
de L'Équipe […] 3 actualités en miniature, plus le classement des championnats anglais,
français, espagnol, italien et allemand, ainsi que celui de la Ligue des champions et de
l'Europa League ; affiche les 3 premières places, le reste en menu déroulant ; fais un
rectangle dédié au résultat du dernier match et à la prochaine rencontre des 5 plus
grands championnats européens ».

- **Le coût, dit en deux phrases** : l'Actu football montre désormais des titres et des
  photos de L'Équipe et des données d'un service tiers, au lieu de simples liens. Les
  photos appartiennent à L'Équipe ou à des agences : si L'Équipe s'y oppose un jour, on
  repasse aux titres seuls en une ligne.
- **Le site de L'Équipe** refuse toute lecture automatique (403, vérifié le 4 déc.) : on
  ne le lit pas et on ne contourne rien. On lit son **flux officiel d'actus** (RSS,
  `dwh.lequipe.fr`, fait pour être repris) : titre, lien et photo des 3 derniers articles
  football. **Choix de Nassim : titre + photo.** La photo est affichée depuis le serveur
  de L'Équipe (jamais copiée chez nous), un toucher ouvre l'article sur leur site, la
  source est écrite. Quand L'Équipe met son logo faute de photo, on ne le montre pas.
  Liens acceptés seulement en `https://www.lequipe.fr/Football/Actualites/` (les
  vidéos de L'Équipe sont écartées : ni vidéos des grands championnats), photos en
  `https://medias.lequipe.fr/`. **Vie privée** : la photo étant chargée chez L'Équipe,
  l'adresse IP du supporter leur parvient ; à inscrire au registre RGPD (TRD §9).
- **Classements et matchs** : service **football-data.org**, offre gratuite. Nassim a
  créé le compte et rangé la clé dans `.env.local` (`FOOTBALL_DATA_API_KEY`, lue côté
  serveur seulement, jamais envoyée au navigateur). Ligue 1, Premier League, Liga,
  Serie A, Bundesliga et Ligue des champions : les 3 premiers, le reste dans un menu
  déroulant (place, équipe, matchs joués, points). **L'Europa League n'est pas dans
  l'offre gratuite** (403) : elle est un **lien** vers la page officielle de l'UEFA.
  Données gardées 10 minutes en cache (8 appels au plus : sous la limite de 10 par
  minute) ; après une erreur ou une limite atteinte, plus aucun appel pendant une
  minute (Next ne garde pas les erreurs en cache).
- **Le rectangle de chaque grand championnat** (choix par défaut de Claude ; question 30,
  répondue : D94 garde ces rectangles et ajoute « Mon équipe » au-dessus) : la dernière journée jouée (scores) et la prochaine (jour et heure de
  Paris), 3 matchs visibles et le reste en menu déroulant. Une journée commencée reste
  « en cours » tout le week-end ; un match en retard ne remplace jamais une journée.
- **Aucun logo** d'équipe ni de compétition (charte), même si le service en donne. Si
  une source ne répond pas, seule sa partie dit « momentanément indisponible » ; si une
  des deux demandes de matchs manque, toute la partie le dit (jamais un faux « pas de
  match »).
- **Ni base ni droits touchés** : aucune migration. Code : `src/lib/football/`,
  `src/components/supporter/ActuFootball.tsx`. Tests : `tests/unit/football.test.ts`
  (26, sans réseau, dont l'affichage « indisponible ») et le parcours `supporter.spec.ts` (sur les vraies données le
  5 déc.). Planche : `docs/maquettes/D93-actu-football.png`. Relu par `verificateur` :
  panne partielle, pause après erreur, vidéos écartées et tests ajoutés à sa demande.

**D94 · 5 déc. 2026 · Actu football : « Mon équipe », le dernier match et le prochain de
l'équipe choisie, sur un tableau d'affichage.** Répond à la question 30 et complète D93
(rien n'est remplacé). Nassim : « oui, ça serait bien de le mettre dans un rectangle sur
une figure géométrique applicable aux informations à afficher dedans ». Ses choix :

- **On garde les deux** : en haut du panneau « Résultats et prochains matchs », la carte
  de l'équipe choisie ; en dessous, les 5 rectangles des championnats, inchangés.
- **Forme « tableau d'affichage »** : un rectangle de verre au bord vert, coupé en deux
  par une diagonale verte. À gauche le **dernier match** : les deux équipes (la sienne en
  vert), le score dans un **hexagone plein** (vert, texte noir), « Victoire / Nul /
  Défaite » et la date. À droite le **prochain** : l'heure de Paris dans un **hexagone
  vide** et le jour ; si le match se joue, son score dans l'hexagone plein et « En
  cours » dessous. Le championnat de chaque match est écrit ; la Ligue
  des champions compte (même demande au service, aucun appel en plus). Aucun logo.
- **L'équipe est retenue par le téléphone** (cookie `clubxi_equipe_foot`, un identifiant
  entier seul, 1 an, `httpOnly`) : **rien dans la base, aucune migration** ; sur un autre
  appareil, il la rechoisit. Le menu « Ton équipe » range les équipes des 5 championnats
  par championnat et dans l'ordre du classement ; « Aucune équipe » efface le choix ; une
  équipe absente des classements est ignorée ; si elle manque parce qu'un classement ne
  répond pas, la carte dit « indisponible » (le choix n'est pas perdu). Pas de journal :
  ni fiche ni donnée du club.
- **Pas de vidage du cache au choix** : `revalidatePath` aurait vidé aussi le cache des
  données de football, et chaque choix aurait renvoyé 8 demandes au service (limite : 10
  par minute). Poser le cookie suffit pour réafficher la page.
- Code : `src/lib/football/equipe.ts`, `actions.ts`, `matchsDeLEquipe` et `issuePour`
  dans `lecture.ts`, `src/components/supporter/MonEquipe.tsx` et `ChoixEquipe.tsx`,
  styles `.tableau-affichage`, `.hexagone`. Tests : `tests/unit/football.test.ts` (38) et
  `football-action.test.ts` (2), le parcours `supporter.spec.ts` (choisir Marseille,
  recharger, changer pour le PSG, revenir à « Aucune équipe »). Relu par `verificateur` :
  classement manquant, effacement, coupes écartées et tests ajoutés à sa demande.
  Planche : `docs/maquettes/D94-mon-equipe.png`.

~~**D95 · 5 déc. 2026 · Connexion d'essai : onglet « Auto » sur l'écran de connexion,~~
~~TEMPORAIRE, développement seulement.** Nassim : « pour faciliter l'accès aux trois types~~
~~de profil, ajoute un onglet Auto avec 3 boutons staff / joueur / supporter ; quand on~~
~~clique, pas besoin de mail ni d'id, juste un bouton qui me connecte, c'est pour les tests~~
~~temporaires ». Son choix : les boutons ouvrent **ses vrais comptes**, sans en créer.~~

- ~~**Une connexion ordinaire** : l'e-mail et le mot de passe de chaque compte sont dans~~
  ~~`.env.local` (non versionné), écrits par Nassim lui-même (`ESSAI_STAFF_EMAIL`,~~
  ~~`ESSAI_STAFF_MOT_DE_PASSE`, et de même pour `JOUEUR` et `SUPPORTER`). **Aucune clé~~
  ~~administrateur** n'est ajoutée : elle passerait au-dessus de la RLS. Les droits sont~~
  ~~ceux du compte, la RLS s'applique comme d'habitude.~~
- ~~**Le mot de passe ne quitte jamais le serveur** : le navigateur n'envoie que le nom du~~
  ~~profil, et l'écran ne reçoit que « renseigné ou non ». Un compte non renseigné laisse~~
  ~~son bouton grisé.~~
- ~~**Deux verrous** : l'onglet n'est affiché qu'avec `npm run dev`, et l'action refuse~~
  ~~ailleurs (en ligne, dans les tests unitaires). Le verrou lit `process.env.NODE_ENV`~~
  ~~écrit tel quel, que la construction fige à `"production"` ; sur Vercel, refus en plus~~
  ~~(`VERCEL=1`). **Ne jamais poser les variables `ESSAI_…` sur Vercel.** Les parcours~~
  ~~Playwright tournent sous `npm run dev` : le dernier test de `acces.spec.ts` se connecte~~
  ~~donc au vrai compte staff, s'il est renseigné. L'arrivée se fait sur `/accueil`, qui envoie~~
  ~~déjà le supporter vers son espace.~~
- ~~**Le prix** (précisé par `revue-securite`) : `npm run dev` écoute tout le réseau~~
  ~~(`-H 0.0.0.0`, pour l'iPhone ; le port 3100 des parcours aussi). Pendant qu'il tourne,~~
  ~~n'importe qui sur le même Wi-Fi (maison, club-house, café) peut cliquer « Staff » ou~~
  ~~envoyer la demande à la main, et repartir avec une session du vrai compte. Cette~~
  ~~session **reste valable après l'arrêt du serveur**, jusqu'à une déconnexion de tous~~
  ~~les appareils ou un changement de mot de passe. Le bouton « Joueur » ouvre aussi~~
  ~~l'onglet Santé de ce compte. Accepté par Nassim pour des essais chez lui ; à ne pas~~
  ~~lancer sur un Wi-Fi public. Parade possible s'il le veut : n'écouter que l'ordinateur~~
  ~~(l'iPhone ne peut plus ouvrir l'application).~~
- ~~**À retirer avant toute mise en ligne** : supprimer l'onglet, les fichiers ci-dessous~~
  ~~et les 6 lignes de `.env.local` (case au PLAN, section 4).~~
- ~~Code : `src/lib/comptes/essai.ts`, `actions-essai.ts`, `src/components/ConnexionAuto.tsx`,~~
  ~~l'onglet dans `FormulaireAuthentification.tsx`, `src/app/connexion/page.tsx`. Tests :~~
  ~~`tests/unit/connexion-auto.test.ts` (11) et le dernier parcours de `acces.spec.ts`.~~


**D95 abandonnée · 5 déc. 2026.** Nassim : « abandonnons cette idée ». L'onglet « Auto »,
ses fichiers et ses tests sont retirés le jour même ; les 6 lignes `ESSAI_…` de
`.env.local`, si elles y sont, ne servent plus et peuvent être effacées. Pour se
connecter en joueur : un lien d'invitation au rôle Joueur (Paramètres), ouvert dans une
fenêtre de navigation privée, puis la fiche liée au compte (« Compte du joueur »).

**D96 · 5 déc. 2026 · Actu club : le staff peut de nouveau écrire une actu.** Remplace
« personne n'écrit d'actu » de D88 ; le reste de D88 tient (les actus calculées restent).
Nassim : « dans FCM / Actus / Actu club, crée la possibilité de créer une actu ». Il
travaille sans être devant l'écran et m'a demandé de décider à sa place.

- **Le coût, dit en deux phrases** : on revient sur une partie de D88 (Nassim ne voulait
  plus d'interface d'écriture le 3 décembre). Une migration (0022) rouvre l'écriture
  fermée par la 0019, sans rien détruire ; la table, ses garde-fous et le journal n'ont
  jamais bougé.
- **Qui écrit** : le responsable et les entraîneurs du club, comme D87 (la base le
  vérifie, RLS). Ni un joueur, ni un supporter, ni un autre club.
- **Où** : le module « Actus du club » (`/club/actus`) revient dans le menu du staff :
  écrire (titre 120 caractères, texte 2 000), publier tout de suite ou garder en
  brouillon, publier, archiver, supprimer. Ni e-mail ni téléphone dans une actu (refus
  de la base) ; nommer un joueur seulement avec son accord, jamais avant 15 ans.
- **Ce que voit le supporter** : dans Actus → Actu club, les actus publiées et non
  archivées du club, en tête (« Le mot du club »), puis les actus calculées (D88). Lues
  par la fonction `supporter_actualites` (colonnes listées), jamais la table.
- **Avant la 0022** : l'écran du staff le dit (« la migration 0022 n'est pas encore
  jouée ») ; l'Actu club garde ses actus calculées.
- Code : `src/lib/actus/` et `src/app/club/actus/page.tsx` (repris de D87), la lecture
  dans `src/lib/supporter/depot.ts`, l'affichage dans `src/app/supporter/[club]/page.tsx`.
  Tests : `tests/rls/supporter-compte.test.ts` (3 tests en attente de la 0022),
  `tests/unit/actus.test.ts`, `menu.test.ts`, le parcours `supporter.spec.ts`.

**D97 · 5 déc. 2026 · Évaluations : l'onglet « Journées » disparaît, il ne reste que
« Tests ».** Remplace, pour l'écran, « onglets Journées et Tests » de D74 (les tests
restent rangés dans Évaluations, comme D74 l'avait décidé). Nassim : « supprime
Journées et laisse que Tests ». Il m'a demandé de décider à sa place.

- **Le coût, dit en deux phrases** : une mesure de test se saisit dans l'atelier d'une
  journée ; sans écran des journées, le staff ne peut plus saisir de nouvelle mesure, et
  l'Évolution des joueurs n'avance plus tant qu'une autre façon de saisir n'est pas
  décidée (question 31). Rien n'est effacé : les journées, ateliers et mesures déjà
  saisis restent dans la base et dans l'Évolution, et aucune migration n'est jouée.
- **Ce qui change** : le menu mène droit à `/evaluations/tests` ; `/evaluations` et
  `/evaluations/nouvelle` y renvoient ; plus d'onglets en tête de l'écran ; l'accueil
  du staff n'affiche plus les alertes « journées non publiées » et « ateliers sans
  évaluateur ». Les écrans d'une journée existante (`/evaluations/<id>`, son rapport,
  ses ateliers) restent dans le code, sans lien pour y aller.
- **Retour en arrière** : remettre les deux pages depuis le commit `6b7c340` et
  l'élément de menu `/evaluations` ; rien à faire dans la base.

**D98 · 5 déc. 2026 · Calendrier et Classement sont rangés dans « Statistiques du
club », pour le staff.** Nassim : « déplace le module Calendrier et Classement dans le
module Statistiques du club ». Il m'a demandé de décider à sa place.

- **Ce qui change** : le cercle XI du staff n'a plus d'entrées Calendrier ni Classement
  (entraîneur 8 entrées, responsable 10) ; l'entrée Statistiques monte juste après
  Effectif. En tête des trois écrans, une rangée « Statistiques · Calendrier ·
  Classement » passe de l'un à l'autre ; le cercle allume Statistiques sur ces écrans,
  comme sur un match ou un entraînement (`/evenements`).
- **Les adresses ne bougent pas** (`/calendrier`, `/classement`, `/evenements/…`) : les
  liens de l'accueil, des feuilles de match et des parcours continuent de marcher.
  Aucune migration, aucun droit changé.
- **Le joueur garde ses entrées** Calendrier et Classement, sans la rangée : son menu
  n'a pas de Statistiques du club, et je ne la lui ouvre pas sans que tu le décides.
- Code : `src/components/SectionsStatistiques.tsx`, `src/lib/navigation/menu.ts`.
  Tests : `menu.test.ts`, parcours `classement.spec.ts`, `menu.spec.ts`,
  `joueurs.spec.ts`.

**D99 · 5 déc. 2026 · Un Short va dans l'onglet « Club » OU dans l'onglet « Shorts »,
jamais les deux.** Précise D92 (qui mettait chaque Short dans les deux onglets). Nassim :
« quand le staff publie le Short, il doit avoir le choix de le mettre dans la partie Club
ou Shorts ; il ne peut pas apparaître dans les deux ». Décidé à sa place :

- **Qui choisit** : le responsable, seul à publier (D89). Le choix est obligatoire et
  rien n'est coché d'avance : faire sortir une vidéo du club est une décision (droit à
  l'image), pas un réglage par défaut. Il peut ensuite changer un Short d'onglet depuis
  `/club/shorts` (« Mettre dans Shorts » / « Mettre dans Club »).
- **Qui voit quoi** : « Club » = les membres du club et les supporters qui le suivent
  (club publié) ; « Shorts » = club publié, et supporters, staff d'un club, joueurs de
  15 ans et plus (D92). Un Short « Shorts » n'est plus dans l'onglet « Club », même pour
  les membres du club ; un joueur de moins de 15 ans ne le voit donc plus.
- **Les Shorts déjà en ligne** passent dans « Club » : le public le plus étroit, rien ne
  sort du club sans que le responsable le décide.
- **Journal** : le choix à la publication et chaque changement d'onglet (`audit_log`) ;
  les visionnages, toujours pas (D89).
- **Après la revue de sécurité** : un seul chemin de mise en ligne, celui qui fait choisir
  l'onglet (`publier_short`) ; publier dans l'autre onglet un Short déjà en ligne est
  refusé (il faut le déplacer), et on ne déplace qu'un Short en ligne. Retirer son propre
  « j'aime » reste toujours possible, même si le Short est passé dans un onglet qu'on ne
  voit plus. **À savoir** : « Club » n'est pas un cercle fermé (tout supporter peut suivre
  un club publié) ; et une adresse de vidéo déjà donnée reste valable au plus une heure
  après un changement d'onglet. Le retour en arrière de la 0023 doit d'abord mettre hors
  ligne les Shorts « Club » (écrit dans son en-tête).
- **Le coût** : une migration, `0023_shorts_destination.sql` (non destructive : une
  colonne avec une valeur par défaut, des fonctions remplacées). Avant qu'elle soit
  jouée, publier un Short affiche « migration pas jouée » et rien n'est mis en ligne.
- Code : `src/lib/shorts/`, `src/components/shorts/EnvoiShort.tsx` et `PublierShort.tsx`,
  `src/app/club/shorts/page.tsx`. Tests : `tests/rls/shorts-destination.test.ts` (10 tests,
  en attente de la 0023), `shorts.test.ts` et `shorts-pour-tous.test.ts` adaptés,
  parcours `supporter.spec.ts`.


**D100 · 5 déc. 2026 · Effectif : un onglet « Événements » (comportement du joueur) et un
score comportemental sur sa carte.** Nassim : dans Effectif, à la place de « Rôles », un
onglet « Événements » : « la description d'un comportement inadéquat, non-présence à
l'entraînement non prévenue, comportement inadapté, carton reçu » ; les événements sont
rattachés à la fiche du joueur ; sur sa carte (comme celle de Kvara), un bouton
« Événements » qui ouvre, à droite de la carte, la liste et « un score comportemental »
expliqué.

**Ce que ça coûte (deux phrases)** : le score est une exception à la règle « aucun score »
de `CLAUDE.md`, comme D67 pour les notes ; et noter le comportement d'une personne est une
donnée sensible pour elle, qui demande des droits serrés, un journal et une durée de
conservation. Il faut aussi une migration, `0024_evenements_comportement.sql`.

Décidé à sa place :
- **Quatre types** : absence à l'entraînement non prévenue, comportement inadapté, carton
  jaune reçu, carton rouge reçu. Chaque événement : un joueur, une date, une description
  (500 caractères au plus, ni e-mail ni téléphone : des faits, pas un jugement).
- **Le score** : la somme des points des 12 derniers mois, selon un barème affiché sur la
  carte (absence non prévenue 2, comportement inadapté 3, carton jaune 1, carton rouge 3).
  Plus il est bas, mieux c'est ; 0 = aucun événement. **Pas sur 100, pas une note du
  joueur, pas un classement** : il ne se compare pas entre joueurs, n'apparaît ni dans la
  liste ni ailleurs que sur la carte et dans l'onglet. **Calculé à la volée** depuis la
  liste (`src/lib/comportement/score.ts`), jamais stocké. Il est expliqué ligne par ligne
  sous le chiffre (« 2 × Absence… (2 pts) = 4 pts »), avec le barème.
- **Qui voit** : le staff du joueur seulement (le responsable du club, l'entraîneur d'une
  équipe du joueur), qui lit, ajoute et efface. **Jamais le joueur dans l'application**,
  ni un autre joueur, un supporter, un autre club. Le droit d'accès RGPD du joueur passe
  par le responsable, sur demande (le registre le dira). Pas de modification : une erreur
  s'efface et se ressaisit ; ajout et effacement sont au journal (`audit_log`), **sans
  la description** (qui, quel type, quelle date). La lecture n'est pas journalisée, comme
  les notes D67. Un entraîneur peut effacer un fait écrit par le responsable : le journal
  le garde.
- **Conservation** : 12 mois. Plus vieux, un fait ne se lit plus et s'efface au prochain
  ajout dans le club, avec ses lignes de journal ; la fiche du joueur effacée emporte ses
  événements. Inscrit au TRD §9 (RGPD).
- **Les cartons se saisissent à la main** pour l'instant (question 32 : les reprendre de la
  feuille de match ?).
- **L'écran** : onglet « Événements » d'Effectif (staff qui modifie l'équipe), sur toute la
  largeur sous les quatre autres ; sur la carte du joueur (Composition), le bouton
  « Événements (n) » sous l'en-tête, et un panneau qui glisse depuis la droite par-dessus
  la carte (« Retour à la carte » ou Échap pour revenir).
- Code : `supabase/migrations/0024_evenements_comportement.sql`, `src/lib/comportement/`,
  `src/components/effectif/OngletEvenements.tsx` et `PanneauEvenements.tsx`,
  `FenetreSportive.tsx`, `ModuleEffectif.tsx`. Tests : `tests/unit/comportement.test.ts`
  (8 tests), `tests/rls/comportement.test.ts` (5 tests, en attente de la 0024 ; relus par
  `revue-securite`, ses corrections appliquées), parcours
  « événements de comportement » de `tests/e2e/effectif.spec.ts`.


**D101 · 5 déc. 2026 · Évaluations : un bouton « Mesurer » sur chaque test (réponse à la
question 31).** Nassim : « mesurer sur chaque test ». D97 reste valable : l'onglet
« Journées » n'est pas remis. La journée existe toujours dans la base, mais l'écran ne la
montre plus : le bouton la crée tout seul.

**Ce que ça coûte** : rien dans la base, aucune migration, aucun droit changé. Les règles
d'avant tiennent : seul l'évaluateur d'un atelier saisit (PRD §2), c'est un entraîneur du
club, seul le responsable le nomme (D48), le joueur ne voit sa mesure qu'à la publication.

Décidé à sa place :
- **Qui lance** : le responsable, sur chaque test actif (pas sur un test remplacé par sa
  version suivante). Il choisit « Qui mesure ? » parmi les entraîneurs du club (lui-même
  en premier s'il l'est aussi), puis appuie sur **Mesurer**. Sans entraîneur dans le
  club, l'écran le dit et mène aux Paramètres pour en inviter un.
- **Ce que crée le bouton, sans le montrer** : une journée « Mesure · <test> » à la date
  du jour à Paris (« référence » la première fois que le test est mesuré dans le club,
  « re-test » ensuite), en cours, avec un seul atelier « tous les joueurs » tenu par
  l'entraîneur choisi. Si une étape échoue, la journée vide est retirée : pas de
  demi-mesure. Un second appui (même test, même entraîneur, même jour) rouvre la mesure
  au lieu d'en créer une seconde.
- **« Mesures en cours »**, en haut de l'écran Tests, pour le staff : test, date, qui
  mesure, nombre de joueurs mesurés. **Saisir** (l'évaluateur seul) ouvre l'écran de
  saisie qui existait déjà (`/ateliers/[id]`) ; **Publier les résultats** (le staff, dès
  qu'un joueur est mesuré) rend chaque mesure visible à son joueur ; **Annuler** (le
  responsable, tant que personne n'est mesuré). Les anciennes journées pas encore
  publiées, créées avant D97, y apparaissent aussi : elles redeviennent saisissables.
- Si le responsable se choisit lui-même, il arrive directement sur la saisie.
- Un entraîneur ne lance plus de mesure depuis l'écran (la matrice du PRD lui ouvre la
  création d'une journée) : sans pouvoir se nommer évaluateur (D48), elle ne servirait à rien.
- Limites connues : sur une ancienne journée à plusieurs ateliers, Publier et Annuler
  valent pour toute la journée ; un atelier ancien sans évaluateur ne se saisit pas d'ici.
- Code : `src/lib/evaluation/mesurer.ts` (règles pures), `listerMesuresEnCours` dans
  `depot.ts`, `lancerUneMesure`, `publierUneMesure`, `annulerUneMesure` dans
  `actions.ts`, `src/app/evaluations/tests/page.tsx`. Tests : `tests/unit/mesurer.test.ts`
  (5 tests), parcours « Mesurer » de `tests/e2e/evaluation.spec.ts`.

---

**D102 · 10 déc. 2026 · Une seule page de connexion pour tous (remplace la « porte à part »
des supporters de D87).** Nassim : « une seule page d'entrée pour tous les rôles ».
`/connexion` sert au staff, aux joueurs et aux supporters ; `/supporter/connexion` n'existe
plus, son adresse renvoie vers `/connexion?espace=supporter` (`next.config.ts`, la suite
`?suite=` est gardée, les liens déjà partagés marchent). À l'inscription, un choix « Je
rejoins un club » / « Je suis supporter » ; supporter fait apparaître la case « 15 ans ou
plus » comme avant (D86 inchangée : le supporter n'est jamais membre). La déconnexion mène
partout à `/connexion`. **Ce que ça coûte** : la spec supporter et trois parcours réécrits ;
aucune migration. Spec : `docs/specs/acces-autorisations-indicateurs.md`.

**D103 · 10 déc. 2026 · Un registre central des modules.** `src/lib/modules/registre.ts`
est la seule liste des modules (adresses, entrées de menu, icône, plafond par rôle, cases
verrouillées). Le menu du cercle XI, la barre latérale, les raccourcis de l'accueil, la
rangée de Statistiques (D98), les onglets de l'espace supporter et la grille des
Autorisations en sont tous calculés ; les sept listes en double sont retirées.
`src/components/IconeModule.tsx` est la seule table module → icône. **Ce que ça coûte** :
rien pour l'utilisateur, les mêmes entrées et les mêmes repères de parcours.

**D104 · 10 déc. 2026 · Module « Autorisations » : le responsable peut fermer un module,
jamais l'ouvrir au-delà des règles.** Nassim : une ligne par module, une colonne par rôle
(Staff = les entraîneurs, Joueur, Supporter), des cases à cocher ; l'Admin (le
responsable) voit toujours tous les modules. Écran `/club/autorisations`, relié depuis
Réglages. Une case décochée retire le module du menu de ce rôle, son adresse donne « page
introuvable » (garde `exigerModule` en tête de chaque page, `exigerModuleAction` en tête
de chaque action) et la base le bloque aussi (migration 0025 : table `modules_fermes`,
`module_ouvert`, `mes_modules_fermes`, fonctions `supporter_*` avec le contrôle de
l'onglet, règles « restrictive » sur `exercices`, `actualites`, `tactiques`, et en
écriture sur les tables de la Quête). **Ce que ça coûte** : une migration et un contrôle
dans environ 30 écrans et 18 fichiers d'actions. **Limites, écrites exprès** : la grille
ne peut que fermer — la Santé reste au joueur seul (D83, D84, jamais au staff, même au
responsable), le staff ne voit de XI Quête que les exercices et le guide (D79), le
supporter n'est jamais membre (D86), Shorts du club, Réglages et Autorisations restent au
responsable seul ; ces cases sont grisées, avec leur raison. Pour un membre, les tables
partagées par plusieurs modules (joueurs, événements, mesures) restent gouvernées par les
droits de son rôle : rien n'est ouvert de plus, mais seules les tables propres à un module
sont fermées dans la base. Chaque fermeture et réouverture est journalisée.

**D105 · 10 déc. 2026 · Accès rapide de démonstration (D95 avait été abandonnée le 5 déc. ;
ceci est un autre besoin : des comptes fictifs, jamais les vrais).** Sous le formulaire de
connexion, « Accès rapide (démo) » : Admin · Coach · Joueur · Supporter ouvrent d'un clic la
session d'un compte fictif d'un club fictif à part, « XI Démo FC » (numéro d'affiliation
fictif 999000001, base de développement seulement, jamais le club FCM). Joueur = Karim
Amrani, qui arrive sur son espace (`/evolution`, onglet Profil). Les comptes se créent par
`npm run demo:preparer`. Tout dépend de `DEMO_LOGIN_ENABLED` (seul `"true"` l'allume ;
refus en production quoi qu'il arrive) et du mot de passe commun `DEMO_MOT_DE_PASSE`,
rangé dans `.env.local` par Nassim lui-même. Les pages d'exemple `/demo/*` sont fermées
quand l'interrupteur est éteint (choix de Nassim) : plus aucune donnée fictive en
production. **Ce que ça coûte** : tant que `npm run dev` tourne avec l'interrupteur allumé,
n'importe qui sur le même Wi-Fi peut ouvrir une session de démo ; ces comptes ne voient
que le club fictif. Le club fictif porte un faux numéro d'affiliation, ce qui va contre le
but de D86 : il n'existe que sur la base de développement. Choix de Nassim : effectif et
quelques matchs dans le club de démo.

**D106 · 10 déc. 2026 · Un bouton ⓘ à côté de chaque indicateur.** Un seul composant
`<KpiInfo id="…"/>` (`src/components/KpiInfo.tsx`, mécanique dans `BulleInfo.tsx`), un
seul fichier de textes `src/textes/indicateurs.ts` (1 à 3 phrases en français simple, vrais
au regard du code qui calcule chaque indicateur). Bulle non modale : clavier, Échap, clic
à côté. Un ⓘ par notion et par écran (pas sur chaque carte d'une liste). Aucun changement
de règle : jamais « sur 100 », « incertain » sous 2 × la marge d'erreur du test.

Simplification décidée avec Nassim le même jour : dans l'espace supporter, les onglets
Résultats et Calendrier deviennent un seul onglet « Matchs » (les anciennes adresses y
mènent). Refusées : retirer « Mot de passe oublié », fermer le Labo vidéo aux visiteurs,
regrouper Calendrier et Classement du joueur.

**D107 · 10 déc. 2026 · Aperçu iPhone 15 Pro (`/apercu-iphone`), outil de développement.**
Demandé par Nassim : voir CLUB XI dans la face avant d'un iPhone 15 Pro, comme dans Safari.
La page dessine le téléphone (titane blanc, Dynamic Island, boutons) et les barres de
Safari, et montre l'application dans un cadre de la même adresse (même session, mêmes
règles) : écran 393 × 852, partie visible 393 × 662. `?page=/effectif` ouvre une autre
page de l'application, jamais un autre site. **404 en production.** **Ce que ça coûte** :
ses couleurs (titane, verre, bleu de Safari) sortent de la charte D4 ; c'est le seul
fichier exempté du test de la charte, parce qu'il dessine l'appareil, pas l'application.

**D107 (suite) · 10 déc. 2026 · L'aperçu iPhone devient l'affichage par défaut sur ordinateur.**
Demandé par Nassim : « je veux toujours que mon appli s'ouvre comme ça ». En développement,
une page ouverte dans le navigateur d'un ordinateur est renvoyée vers
`/apercu-iphone?page=…` (`src/lib/apercu/iphone.ts`, appelé par `src/proxy.ts`). Jamais en
production, jamais sur un vrai téléphone ou une tablette, jamais dans l'écran de l'aperçu,
jamais pour les tests automatiques (`APERCU_IPHONE=non` dans `playwright.config.ts`).
« Voir sans l'iPhone », sous le téléphone, rend le plein écran (témoin `apercu_iphone=non`) ;
rouvrir `/apercu-iphone` remet l'iPhone. `APERCU_IPHONE=non` dans `.env.local` le coupe tout
à fait. **Ce que ça coûte** : sur ordinateur, on ne voit plus la mise en page « ordinateur »
sans passer par « Voir sans l'iPhone ».

**D107 (révision) · 10 déc. 2026 · Un seul affichage : l'écran d'un iPhone, point.** Décidé
par Nassim : « dorénavant mon application est développée sur l'écran de l'iPhone, je ne veux
plus voir d'autre affichage possible ». Remplace la suite ci-dessus : « Voir sans l'iPhone »
et son témoin sont retirés ; l'iPhone s'applique aussi en ligne et sur tablette. Sur un vrai
téléphone, l'application s'affiche telle quelle ; partout ailleurs, dans l'écran d'un
iPhone 15 Pro (393 × 852), sans moyen d'en sortir. Seuls les tests automatiques voient
l'application sans cadre. **Ce que ça coûte** : les mises en page « ordinateur » (barre
latérale, Tactique en deux colonnes) ne sont plus jamais visibles, et un entraîneur sur
ordinateur travaille dans un écran de téléphone ; la mise en ligne reste soumise à l'accord
de Nassim. On développe et on vérifie désormais à 393 × 852 seulement.

**D107 (plein écran) · 10 déc. 2026 · L'application sur tout l'écran de l'iPhone.** Demandé
par Nassim. Les barres de Safari sont retirées : l'application occupe les 393 × 852 points,
comme une app installée sur l'écran d'accueil, avec l'heure et la barre d'accueil par-dessus.
Elle se range dans les zones libres de l'iPhone 15 Pro (59 points en haut, 34 en bas) par
`--zone-haut` et `--zone-bas` (`globals.css`), qui valent celles du téléphone sur un vrai
iPhone et que l'écran dessiné pose lui-même. Plus de boutons précédent, suivant, recharger :
on navigue par le menu de l'application, comme sur le téléphone.

**D108 · 10 déc. 2026 · Le cercle XI seul, en bas au centre : barre latérale et barre de
raccourcis retirées.** Demandé par Nassim : « enlève la side bar et laisse les modules quand
on appuie sur le rond XI, que tu disposeras au centre ». La refonte du 7 décembre avait
ajouté une barre en bas (Accueil, Effectif, Statistiques, avec le XI rangé à droite) et une
barre latérale sur ordinateur ; les deux sont retirées, avec leurs styles et leurs textes.
Retour à D81 et D90 : le XI (5 rem), en bas au centre au-dessus de la barre d'accueil, est
le seul menu ; un toucher ouvre tous les modules autour de lui. Le logo en haut ramène
toujours à l'accueil. **Ce que ça coûte** : un toucher de plus pour aller d'un module à un
autre (XI, puis le module).

**D109 · 10 déc. 2026 · Accueil : la date et la météo sur 3 jours à la place du « Bonjour ».**
Demandé par Nassim : « enlève le Bonjour Yahiaoui Nassim, mets plutôt la date et le temps sur
3 jours avec les degrés en dessous, comme une météo sur téléphone ». L'accueil (staff et
joueurs) ouvre sur la date du jour, puis une carte façon widget Météo de l'iPhone : la ville
du club, la température du moment et le temps qu'il fait, puis aujourd'hui et les deux jours
suivants (dessin, maximale, minimale). Source : Open-Meteo, interrogé par le serveur avec la
seule ville du club (`clubs.ville`, modifiable dans les Réglages) ; sans ville, l'accueil
invite à la renseigner. Le club de démo a pour ville Montélimar. **Ce que ça coûte** : une
fonction hors du PRD et un service extérieur de plus ; l'offre gratuite d'Open-Meteo est
réservée à un usage non commercial : si CLUB XI devient payant, il faudra leur offre payante
ou une autre source (Météo-France). Le nom de la personne n'est plus sur l'accueil (il reste
sous le menu du cercle XI, par son adresse).

*D109, suite (10 déc. 2026)* : à la demande de Nassim (« fais-le plus petit, comme un bandeau de
tchat, rectangulaire arrondi sur les bords ; tout doit s'afficher à la suite »), la carte météo
devient un bandeau en pilule de 38 px de haut, sur une seule ligne : ville, dessin et
température du moment, puis Auj, Ven, Sam (dessin, maximale, minimale en gris), séparés par un
fin trait. Il tient dans la largeur de l'iPhone (343 points) pour une ville comme Montélimar ;
un nom plus long glisse d'un doigt, sans casser la page.

**D110 · 10 déc. 2026 · Le logo du club : sous la météo de l'accueil et dans la fiche du club.**
Demandé par Nassim : « enlève Club actif, mets FCM et Responsable en dessous de la météo ;
intègre le logo du FCM, vectorise-le, mets-le là où tu écris FCM et dans la fiche du club comme
si je l'avais moi-même mis ». L'accueil ne dit plus « Club actif » : sous la météo, le logo
rond, le nom du club et le rôle ; dans le héros, le logo remplace le point vert devant le nom.
Le responsable dépose le logo dans Réglages › Fiche du club, comme la photo d'un joueur
(recadré en carré, réduit à 512 px dans le navigateur, WebP). Migration 0026 : compartiment
privé `logos-clubs`, chemin imposé, lecture aux membres du club seuls, écriture au responsable
seul, date du dépôt journalisée. Ce n'est pas un « logo de club tiers » : c'est le club de la
personne connectée ; il n'est montré ni aux supporters ni aux autres clubs (ni dans les Shorts
entre clubs). Le logo du FCM a été redessiné en vectoriel (lettres en tracés, 4 couleurs du
logo d'origine) : `docs/club/logo-fcm.svg`, et l'image à déposer `docs/club/logo-fcm.png`.
**Ce que ça coûte** : une fonction hors du PRD, un compartiment de stockage de plus ; les
couleurs du logo (bleu, jaune) ne suivent pas la charte, et ne sont montrées que dans l'image.
Le logo est déposé depuis le compte du responsable : l'application n'a pas de clé capable
d'écrire à sa place (et n'en aura pas).

**D111 · 12 déc. 2026 · L'audit de qualité : plus rapide, plus sûr, mieux tenu sur le téléphone.**
Demandé par Nassim, absent pendant le travail : « fais un audit de qualité du code, plus
responsive, plus rapide, et répare là où ça crée des bugs ». Quatre relectures (rapidité,
affichage, sécurité, justesse), puis une visite de toutes les pages avec les quatre comptes de
démo. Aucune migration, rien en ligne, aucun style redessiné. Ce qui change de comportement :
- **Mesure par vidéo (question 26, la réponse recommandée)** : la valeur est recalculée par le
  serveur depuis les deux images marquées et la cadence du fichier. Une détente (unité « cm »)
  est convertie : 0,50 s de vol donnent 30,7 cm, et non plus « 0,50 cm ». Un test vidéo n'accepte
  que « s » ou « cm ».
- **Feuille de match** : un titulaire sans minute d'entrée est compté entré à la minute 0 ;
  avant, ses buts étaient effacés en silence. Un but ou un carton noté pour un joueur jamais
  entré est toujours refusé par la base, mais l'écran nomme le joueur.
  Avant le coup d'envoi (heure de Paris), une composition préparée ne compte aucune minute :
  il faut enregistrer la feuille après le match. Un titulaire décoché ne garde pas sa minute 0.
- **Membre « jusqu'au »** : il garde son accès jusqu'à cette date, comme la base l'accepte déjà ;
  avant, une date future lui coupait l'accès le jour même.
- **Retirer un accord** (nom public, partage) reste possible quand XI Évolution est fermé, comme
  l'effacement des données (D104) ; le donner, non.
- **Se déconnecter** ne ferme que l'appareil utilisé, et marche même si le serveur ne répond pas.
- **Double appui** : les boutons de création se bloquent pendant l'envoi ; une mesure ou un
  événement de comportement renvoyé n'est compté qu'une fois.
- **Pages d'erreur** en français, avec un retour ; en-têtes de protection du navigateur ; le
  fichier CSV ne peut plus être lu comme une formule par Excel.
- **Serveur de développement** : son cache sur disque est coupé (arrivé à 2 Go, il faisait
  recharger les pages en boucle). **Tests de droits** : un fichier à la fois, pour ne plus buter
  sur la limite d'inscriptions de Supabase.
**Ce que ça coûte** : les autres appareils restent connectés après une déconnexion ; le premier
affichage d'un écran en développement est un peu plus long.

**D112 · 12 déc. 2026 · Les quatre corrections de la question 34 : effacer un joueur, valider un club, un journal de 12 mois, vérifier les e-mails.**
Nassim : « Oui, prépare-les », selon les recommandations. Migration 0027.
- **Effacer un joueur** efface tout d'un coup, ou rien : fiche, photo, mesures (publiées
  comprises), vidéos, notes, feuilles de match, événements. La même fenêtre, depuis la liste et
  depuis la fiche, dit ce qui part et fait taper SUPPRIMER. Responsable seul. Le résultat d'un
  adversaire mesuré contre lui reste ; son compte, sa XI Quête et sa Santé aussi : ils sont à lui.
  Le journal dit qui a effacé et quand, mais ne garde aucun contenu de la fiche. C'est le seul chemin : la base refuse
  l'effacement direct de la ligne, qui en laissait une copie.
- **Un club est validé par CLUB XI avant de publier** son espace supporter (et donc de montrer ses
  Shorts aux autres clubs). Le responsable demande, un validateur décide dans Réglages. On ne
  devient validateur que par l'éditeur SQL. Le validateur valide le nom et le numéro qu'il a lus ;
  changer l'un des deux retire la validation et la publication. Les clubs déjà publiés le restent.
- **Le journal se garde 12 mois** : au-delà, il ne se lit plus, et une tâche de nuit l'efface.
- **Vérifier les adresses e-mail** : les écrans sont prêts ; à allumer sur la base du club, jamais
  sur « dev » (`docs/VERIFIER-LES-EMAILS.md`). Remplacera D15 ce jour-là.
**Ce que ça coûte** : un joueur effacé ne se récupère pas, même ses mesures publiées ; un nouveau
club attend Nassim avant de publier, et corriger une faute dans son nom oblige à redemander ; au-delà
de 12 mois, on ne saura plus qui a consulté une fiche ; il faudra un service d'envoi d'e-mails.
Corrigé au passage, dans Effectif : après un changement d'onglet, l'écran remontait en haut avec un
temps de retard, et un toucher sur une carte pouvait se perdre.

**D113 · 13 déc. 2026 · Refonte graphique de toute l'application, d'après les maquettes de Nassim.**
Remplace la palette de D4, l'interdiction du violet et du magenta, et le style de D77 et D102.
Modèles : `docs/maquettes/D113-modele-*`. Référence : `docs/DESIGN.md`, section Style.
- **Direction** : le verre d'Apple, la lumière d'EA Sports FC 26. Noir bleuté, lumière turquoise
  et violette, vert CLUB XI pour ce qui compte, titres blancs.
- **Un design system central** (`src/app/design/`, onze couleurs dans `src/lib/charte.ts`) :
  `apple.css` disparaît, `globals.css` ne fait plus qu'assembler.
- **Terrains** : un seul tracé réglementaire sur une seule pelouse. La grille des zones passe de
  5 × 6 à **4 colonnes × 5 lignes, 20 zones**, comme demandé. Sans colonne au milieu, un joueur
  dans l'axe occupe les deux colonnes centrales. C'est un affichage : rien ne change dans la base.
- **Les images sont des références graphiques, pas des fonctions** : ni cloche de notifications,
  ni barre du bas, ni paiements, ni onglets inventés.
- **Inchangé** : le logo, l'icône de l'application, les droits, les adresses, les données, et
  l'écran d'iPhone sur ordinateur (D107). Les pages s'adaptent pourtant jusqu'à 1440 px.
**Ce que ça coûte** : la sobriété de la charte d'origine, et plus de soin pour garder un texte
lisible sur la lumière ; les cartes du terrain abrègent les noms de rôle trop longs (le nom entier
est dans le panneau du rôle).
**Validé par Nassim le 13 décembre 2026** : « l'application doit être comme ça, c'est très bien ».
C'est la référence : on part de ce design, on ne le change pas sans lui. L'écran d'iPhone sur
ordinateur (D107) reste.

**D114 · 13 déc. 2026 · Une seule équipe au club pilote : les Seniors R3.**
Nassim : « tous ces joueurs dorénavant seront le vivier de l'équipe R3, l'équipe première […]
supprime de l'application la deuxième équipe ».
- Les 30 joueurs du FCM vont tous en Seniors R3 ; la deuxième équipe (« D1 », la réserve) est
  supprimée avec ses 24 matchs, son classement, sa composition et ses invitations :
  `supabase/donnees/fcm-une-seule-equipe.sql`, joué le 13 décembre. Tout ou rien ; il s'arrête si
  cette équipe a un entraîneur ou une feuille de match remplie.
- Avec une seule équipe, les choix d'équipe inutiles disparaissent (Calendrier, filtres de la
  liste) ; l'Effectif écrit simplement le nom de l'équipe.
- L'application sait toujours gérer plusieurs équipes : les droits par équipe ne changent pas.
**Ce que ça coûte** : les matchs de la réserve ne se suivent plus ici. Son calendrier relevé à la
FFF reste dans `supabase/donnees/fcm-2026-2027.sql` : on peut recréer l'équipe, pas les saisies.

**D115 · 13 déc. 2026 · Composition : une icône de remplacement par joueur, sa carte en restant appuyé.**
Nassim, maquette à l'appui : « qu'à côté de l'icône du joueur il y ait un petit icône remplacement,
et si l'on reste sur l'icône du joueur on y verra un pop-up s'ouvrir ».
- Deux flèches vertes à côté de chaque joueur (terrain, Remplaçants, Réservistes) : elles lancent
  son remplacement sans ouvrir sa carte. Un second toucher l'annule.
- Rester appuyé un peu moins d'une demi-seconde ouvre la carte ; le simple toucher l'ouvre encore.
- La carte suit la maquette : elle flotte au milieu de l'écran, bord allumé, grande photo, note,
  nom en capitales, deux colonnes séparées d'un trait, une icône par partie et par action.
- **Ce que la maquette montre et que l'application n'invente pas** : « Tranchant » n'existe pas
  chez nous ; les styles de jeu restent écrits en mots (5 déc.) ; pas de barre du bas (D81).
**Ce que ça coûte** : au doigt, on ne glisse plus un joueur sur un autre (l'appui long ouvre sa
carte) ; à la souris, rien ne change.

**D116 · 13 déc. 2026 · La photo de la fiche se voit sur tous les terrains.**
Nassim : « quand la photo du joueur est renseignée dans la fiche, qu'elle apparaisse dans la fiche
du joueur avec les notes mais également sur tous les terrains de l'application ».
- Une seule photo, déposée dans la fiche : elle se voit dans la carte avec les notes et sur les cinq
  terrains (Composition, Tactique, Consignes, feuille de match, « Mes postes » d'Évolution).
- Sans photo : les initiales en Composition et sur la feuille de match, la carte seule ailleurs.
- Les droits ne changent pas (D65) : adresse privée valable une heure, rendue seulement à qui peut
  voir la photo. Jamais dans l'espace supporter.
**Ce que ça coûte** : sur un téléphone, la photo est petite en Tactique (elle dépasse du haut de la
carte pour ne cacher aucun mot).

**D117 · 14 déc. 2026 · Des données fictives mais cohérentes dans le club pilote, en attendant les vraies.**
Nassim : « mets des données fictives mais cohérentes pour un club de R3 […] outrepasse les règles ».
**Exception à D39 et à la règle « aucune donnée fictive en production »**, pour le club FCM seulement.
- `supabase/donnees/fcm-donnees-fictives.sql` remplit ce qui est vide, jamais ce qui est saisi :
  fiche et état du moment, notes (environ 50 à 80, échelle d'un R3), séances du mardi et du jeudi
  depuis le 21 juillet, feuilles des matchs joués (les buts retombent sur le **vrai** score), deux
  journées de tests publiées (8 septembre, 8 décembre).
- **Jamais inventés** : blessure, maladie, carton rouge, comportement, retard, absence non prévenue,
  accord d'un joueur, numéro de licence, photo, score d'un match. Buteurs, passeurs et cartons
  jaunes, eux, le sont. L'espace supporter ne nomme qu'un buteur qui l'a accepté : un joueur qui a
  accepté ne reçoit donc aucun faux but (ne pas faire accepter de joueur avant l'effacement). XI Quête et Santé appartiennent au joueur : rien n'y est mis.
- Les tests fictifs sont déclarés « saisis » (pas de vidéo inventée) et leur consigne dit qu'ils
  sont fictifs. Chaque ligne fictive se reconnaît (identifiant `f1c71f00…`, ou journal).
- `supabase/donnees/fcm-donnees-fictives-effacer.sql` enlève tout ça et garde ce que le staff a saisi
  ou corrigé. **À jouer avant la semaine 0 (3 mars 2027)** : sinon les vrais progrès se liraient à
  côté de faux.
**Ce que ça coûte** : jusqu'à l'effacement, un joueur ou un entraîneur du club voit de faux chiffres
à côté de vrais noms, sans étiquette à l'écran ; il faut les prévenir. La taille fictive préremplit aussi l'onglet Santé d'un joueur qui l'ouvre : à lui
de la corriger. Le début de saison passe au 1er juillet 2026 (la vraie date), et y reste.

**D118 · 14 déc. 2026 · La démo est la copie conforme de l'application connectée.**
Nassim : « ce qui apparaît dans le mode démo doit être la copie conforme de lorsque l'on se connecte ».
Remplace D19 à D21 pour les écrans de l'effectif, et complète D105.
- Plus d'écrans à part : `/demo`, `/demo/effectif` et `/demo/joueurs/…` ramènent à `/connexion`.
  « Découvrir l'application » ouvre la **vraie** application sur le compte Admin de « XI Démo FC ».
  Un changement dans l'application se voit donc aussitôt dans la démo.
- Le club fictif est rempli comme le club pilote par `npm run demo:preparer`
  (`outils/demo/donnees.json`) : mêmes modules, même calendrier, mêmes volumes.
- L'exemple `/demo/evolution` a les mêmes onglets que la vraie page : « Plus » (défis, conseils,
  hors V1) est retiré. `/demo/evolution` et `/demo/quete` ne servent qu'à « Voir un exemple ».
- **Joueurs, adversaires, notes, feuilles et mesures sont inventés** : la démo s'ouvre sans mot de
  passe, on n'y met jamais les vrais joueurs du FCM (D105). Les dates, les scores et les chiffres
  du classement sont ceux du club pilote, déjà publics.
- **« Karim Amrani » garde son nom, décidé par Nassim le 14 décembre** : il l'avait choisi pour D105.
  C'est un joueur inventé, comme ses notes et ses mesures ; toute ressemblance est un hasard.
**Ce que ça coûte** : dans la démo, une modification est vraiment enregistrée dans le club fictif.

**D119 · 14 déc. 2026 · La base répond vite, avec exactement les mêmes droits.**
Nassim : « réalise un audit […] de performance, de temps de réponse de la base », puis « Oui, prépare ».
- L'audit a mesuré deux causes : la vue des notes lisait les notes de **tous** les clubs avant de ne
  garder que le bon, et les règles de lecture se recalculaient à **chaque ligne**.
- Migration **0028** : la vue est découpée aussi par club ; les 30 règles de lecture demandent une
  seule fois « mes clubs », « mes équipes », « mes joueurs » (11 fonctions `mes_…`).
- **Personne ne voit une ligne de plus ni de moins** : prouvé en local, avant et après, pour 62
  personnes aux rôles tirés au hasard (adhésions finies, futures, doubles rôles). Les règles
  d'écriture ne changent pas, aucune donnée n'est touchée, retour en arrière prêt.
- **Règle pour la suite** : une nouvelle règle de **lecture** s'écrit
  `colonne in (select public.mes_…())`, jamais avec une fonction appelée ligne par ligne ; et elle ne
  dépend jamais de la ligne en cours de création (piège de la 0004 : `insert … returning`).
- Restent ligne par ligne, sans gravité (peu de lignes) : les règles « module fermé » des actus, des
  tactiques et des exercices, et les fichiers (logos, photos, Shorts).
**Ce que ça coûte** : deux façons d'écrire le même droit (une pour lire, une pour écrire), à changer
ensemble si un droit change un jour.

**D120 · 14 déc. 2026 · Un écran demande tout en même temps.**
Nassim : « Oui, accélère » (l'écran Évolution du joueur, le plus lent après la 0028).
- L'écran attendait 13 réponses de la base l'une après l'autre ; il en attend 5. Mesuré : 1 s → 0,5 s.
  Aucune migration, aucun droit changé, mêmes chiffres affichés.
- Retiré d'Évolution, parce que l'écran ne s'en servait pas : relire tout l'effectif, le droit de
  modifier la fiche, le nom des évaluateurs.
- Les données se lisent pendant que le garde du module vérifie l'accès (D104) ; si le module est
  fermé, rien de ce qui a été lu n'est affiché.
- Les adhésions, les clubs et les équipes de la personne se lisent ensemble : **tous les écrans** gagnent
  une étape.
- **Ordre des tests d'un joueur : par nom.** Avant, la base rendait les tests d'une même journée dans un
  ordre qui pouvait changer d'une lecture à l'autre.
- `tests/unit/lectures-groupees.test.ts` compte les étapes : il devient rouge si l'on en rajoute.
**Ce que ça coûte** : si le module Évolution est fermé à un joueur, sa lecture est faite pour rien.

~~**D121 · 15 déc. 2026 · L'espace supporter aura un module Santé, gardé dans le téléphone.**~~
**Remplacée le même jour par D122 : le module Santé est aux joueurs seuls, pas aux supporters.**
Nassim : « c'est le module santé qui sera présent dans l'espace supporter », « des données fictives
en attendant d'être juridiquement en règle », puis ses réponses aux questions du 15 décembre.
**Élargit le périmètre** (PRD : « M08 santé/nutrition » hors V1, déjà ouvert aux joueurs par D83).
**Rien n'est codé** : le plan attend l'accord de Nassim.
- **Contenu** : repas et kcal (total du jour, historique) ; poids et IMC (chiffre brut, sans
  catégorie) ; **eau bue en litres**, avec un objectif choisi par le supporter ; **sommeil de la
  nuit** (ajouté le 15 déc. : « ajoute le sommeil de la nuit aussi ») : heure du coucher et heure
  du lever saisies à la main, la durée calculée à l'affichage, l'historique des nuits en
  dessous (une page web ne lit ni Santé d'Apple ni la montre). **Pas de nombre de pas.**
- **Stockage : dans le téléphone seulement**, jamais dans la base ni chez Vercel. Aucune table,
  donc ni `club_id` ni RLS : rien n'appartient au club, qui ne voit rien. Ce n'est pas du
  « fictif » : ce que le supporter saisit est une vraie donnée de santé (la CNIL : le poids
  croisé avec les apports caloriques en est une). Il faut donc quand même son **accord coché**,
  ses **15 ans** (déjà l'âge du compte supporter, D86), un bouton **tout effacer** et une
  notice. En revanche, rien n'est hébergé par l'application : la question de l'hébergement
  certifié santé (HDS), qui bloque encore la migration 0015 des joueurs, ne se pose pas ici
  (à confirmer par l'avis demandé en D84).
- **Exemple au premier passage** : une semaine fictive marquée « Exemple », avec une
  explication de **quoi faire et pourquoi**. Elle disparaît à la première saisie et ne se
  mélange jamais aux vraies données.
- **Kcal par photo : oui, avec un second accord**, comme D84 : photo réduite à 1 024 px et
  ré-encodée dans le téléphone (sans position GPS), envoyée à Anthropic (États-Unis), jamais
  gardée, kcal corrigées avant d'être enregistrées, marge affichée. Elle passe par le serveur
  de l'application, qui ne la garde pas, et compte dans les 8 estimations par jour et les 400
  par jour pour toute l'application (`sante_estimations`, migration 0015 non jouée : **sans
  elle, pas d'estimation par photo**, la saisie à la main reste).
- **Place : un onglet de plus** dans l'espace supporter, « Santé », après Club (réponse de
  Nassim le 15 déc. : « Un onglet de plus »).
- **À la déconnexion : gardées, effaçables** (réponse de Nassim le 15 déc.). Rangées sous son
  compte dans ce téléphone : un autre compte sur le même téléphone ne les voit pas. Un bouton
  « Tout effacer », et ce qui a plus de 12 mois s'efface seul à l'ouverture de l'onglet.
**Ce que ça coûte** : les données sont perdues si le supporter change de téléphone ou vide son
navigateur, et Safari sur iPhone efface ce stockage après 7 jours d'utilisation sans visite du site si
l'application n'est pas ajoutée à l'écran d'accueil ; l'estimation par photo attend la 0015.

**D122 · 15 déc. 2026 · Le module Santé est aux joueurs seuls ; leurs données d'abord dans le
téléphone.** Nassim : « oui le même mais tu sais quoi seul le joueur bénéficiera du module santé
pas le supporter », puis ses réponses du 15 décembre. **Remplace D121** (aucun module Santé dans
l'espace supporter, aucun onglet de plus) et **change l'onglet Santé de XI Quête (D83, D84)** sur
quatre points. **Codé le 15 décembre** (plan validé par Nassim) : voir `docs/specs/quete.md`, section Santé ; la 0029 (le compteur des estimations par photo, et la date de l'accord photo : D123) attend d'être jouée.
- **Pour qui** : le joueur seul, comme D83 ; jamais le staff, jamais le classement, jamais un
  supporter. **Fermé aux moins de 15 ans** (D84, inchangé).
- **Contenu, le même que celui prévu pour le supporter** : repas et kcal (total du jour,
  historique), poids et IMC (chiffre brut, sans catégorie), **eau bue en litres** avec un objectif
  choisi par le joueur, **sommeil de la nuit** (coucher et lever saisis à la main, durée calculée à
  l'affichage, historique). **Le nombre de pas est retiré** (*change D83*).
- **Premier passage** : une semaine d'exemple marquée « Exemple », avec une explication de quoi
  faire et pourquoi ; elle disparaît à la première saisie et ne se mélange jamais aux vraies données.
- **Stockage : d'abord dans le téléphone du joueur, puis dans la base** (*change D83, D84*).
  Rangé sous son compte dans ce téléphone : un autre compte ne le voit pas. Rien ne va dans la base
  tant que l'avis sur l'hébergement certifié santé (HDS) n'est pas arrivé ; ensuite, passage à la
  base **avec son accord**. L'onglet sert donc dès maintenant, sans jouer la 0015, et rien n'est
  hébergé par l'application d'ici là. Il garde l'accord coché d'abord et le bouton « Tout effacer ».
- **Effacement** : ce qui a plus de 12 mois s'efface seul ; **tout s'efface dès qu'il n'est plus
  joueur du club** (D84, inchangé), à sa prochaine ouverture de l'application ; à la
  déconnexion, ses données restent sur ce téléphone, effaçables.
- **Kcal par photo** : inchangé (D84 : second accord, photo jamais gardée, 8 par jour, 400 pour
  toute l'application). Le compteur est dans la base (0015, non jouée) : **sans lui, pas
  d'estimation par photo**, la saisie à la main reste.
**Ce que ça coûte** : un joueur qui change de téléphone ou vide son navigateur avant le passage à la
base perd son suivi (et Safari sur iPhone efface ce stockage après 7 jours d'utilisation sans
visite, si l'application n'est pas sur l'écran d'accueil) ; la migration 0015 devra être reprise
(pas retirés, eau et sommeil ajoutés) avant d'être jouée.

**D123 · 15 déc. 2026 · La date de l'accord photo est gardée dans la base, comme preuve.**
Nassim : « Oui, garde la date », en réponse à la relecture sécurité de D122 (le RGPD, art. 7.1,
demande de pouvoir prouver un accord ; la photo part chez Anthropic, aux États-Unis). **Complète
D84 et D122** : l'accord photo n'est plus gardé seulement dans le téléphone.
- **Ce qui est gardé** (migration 0029, table `sante_accords_photo`) : qui, pour quel club, la
  **date où il a donné son accord**, celle où il l'a **retiré**, et l'**empreinte du texte** qu'il a
  lu (le texte lui-même est dans git). Les dates sont celles de la base, jamais du téléphone.
  **Aucune donnée de santé.**
- **Pas dans le journal du club** (`audit_log`) : le responsable le lit, et y voir un accord lui
  dirait quel joueur se sert de la Santé (D83 : jamais au staff). Personne ne lit cette table depuis
  l'application, pas même le joueur ni le responsable ; seul l'éditeur SQL la consulte.
- **Le serveur vérifie** : une estimation par photo n'est faite que si l'accord est noté, pas
  retiré, et donné pendant l'adhésion en cours (un joueur parti puis revenu recoche la case).
  Donner l'accord : joueur du club, 15 ans et plus, module Santé ouvert aux joueurs. **Le retirer :
  toujours** (RGPD art. 7.3), même module fermé, même sans club (tous ses accords) ; « Tout
  effacer » le retire aussi. Un texte d'accord changé ouvre une nouvelle ligne.
- **Durée** : un accord dure 12 mois, puis il est fermé (le joueur coche à nouveau la case, le
  texte le lui dit) ; une ligne fermée s'efface 12 mois après sa fermeture. La preuve reste ainsi
  12 mois après la dernière photo possible (relecture sécurité du 15 décembre).
**Ce que ça coûte** : une table et une fonction de plus dans la 0029 (toujours à jouer) ; cocher ou
retirer l'accord demande le réseau ; le retour en arrière garde la table si elle n'est pas vide
(ce sont des preuves).

**D124 · 15 déc. 2026 · La Santé devient un module à part entière.**
Nassim, qui ne trouvait pas la Santé dans l'espace joueur : « oui ajoute le comme module a part
entiere ». **Change l'emplacement de D83 et D122** (un onglet de XI Quête) ; leurs règles, celles
de D84 et de D123 restent toutes.
- **Sa page** : `/sante` (maquette `/demo/sante`), en-tête « Santé ». L'ancien lien
  `/quete?onglet=sante` y renvoie ; XI Quête n'a plus d'onglet Santé.
- **Comment on y arrive** : l'entrée « Santé » du menu du cercle XI du joueur, juste après
  « Quête », et le raccourci « Ma santé » de son accueil.
- **Qui** : le joueur seul. Le staff, responsable compris, n'a ni l'entrée, ni le raccourci, ni la
  page (404) ; la page le revérifie elle-même (rôle joueur dans ce club).
- **Elle ne dépend plus de la Quête** : ouverte même si la Quête est fermée aux joueurs ou pas
  commencée. Seule la fermeture de la Santé (`/club/autorisations`, D104) la retire ; le joueur
  garde alors le bouton d'effacement de son profil.
**Ce que ça coûte** : une entrée de menu et un raccourci de plus pour le joueur ; aucune
migration (même identifiant `sante`, les fermetures déjà posées restent valables).

**D125 · 15 déc. 2026 · Un bouton « Actualiser depuis la FFF » pour le classement.**
Nassim, après la victoire du week-end : « il faut un bouton actualiser a coté du classement que
l'orceque l'ont cliquera dessus grace a l'api et le prompt que tu redigera en back permettra
l'actualisation du classement ». **Complète D85** (saisie à la main), qui reste possible.
- **Le blocage du site de la FFF n'est toujours pas contourné.** Le serveur de l'application ne
  lit pas la FFF. Il demande à Claude (API d'Anthropic, `claude-opus-5-5`) d'ouvrir UNE adresse,
  la page de classement de la poule, avec l'outil de lecture web d'Anthropic limité au seul
  domaine `epreuves.fff.fr` (une lecture par tour, deux tours au plus). Si la FFF refuse, on
  s'arrête aussitôt, le bouton le dit et rien ne change : aucun autre chemin, aucun déguisement,
  aucun nouvel essai automatique (ni du SDK, ni sur un autre modèle).
- **Qui** : le responsable d'un club **validé** (D112) seul ; la base le revérifie. Il donne une fois, par équipe, l'adresse
  du classement dans « Mettre à jour le classement » ; seule une page
  `https://epreuves.fff.fr/competition/engagement/…/classement` est acceptée (base et écran).
- **Rien n'est cru sur parole** : sortie JSON imposée, puis contrôles avant d'enregistrer :
  bornes de la saisie à la main, places 1 à n, G + N + P ≤ J, points ≤ 3 × G + N, autant de
  victoires que de défaites et de buts marqués qu'encaissés dans la poule, nombre de nuls pair,
  même nombre d'équipes, journée qui ne recule pas, **exactement une** ligne au nom du club.
  Au moindre doute, rien n'est enregistré ; le message dit pourquoi.
- **Enregistrement** : par la même fonction que la saisie à la main (`enregistrer_classement`,
  journalisée), avec la date du jour ; les noms déjà écrits par le club sont gardés. L'écran
  indique alors « relevé automatiquement par l'IA d'Anthropic ».
- **Coût borné** (la clé est celle de l'application) : un essai par club toutes les 10 minutes et
  200 par jour pour toute l'application, notés par la base AVANT l'appel, dans une table que
  personne ne peut lire ni modifier (migration 0030) ; effacer puis ressaisir le classement ne
  remet pas le délai à zéro (relecture sécurité du 16 décembre).
- **Modèle** : `claude-opus-5-5`, effort faible, sans repli sur un autre modèle (il relirait la
  page).
- **Ce qui part chez Anthropic** (hors Union européenne) : l'adresse publique de la page et la
  consigne. Aucune donnée de joueur ni de personne.
**Ce que ça coûte** : la clé `ANTHROPIC_API_KEY` dans `.env.local` (la même que pour la photo des
repas) ; quelques centimes par clic ; la migration 0030 à jouer ; **ça peut ne pas marcher** si la
FFF refuse aussi le lecteur d'Anthropic : on ne le saura qu'au premier essai, et la saisie à la
main reste alors le seul chemin.

**D126 · 16 déc. 2026 · XI Quête : l'onglet « Aujourd'hui » façon Solo Leveling.**
Nassim a envoyé sept captures de l'application Solo Leveling (écran « Daily Quest », sa visite
guidée, une « Urgent Quest ») : « remplace le par les capture d'ecran que je t'ai envoyé garde
la meme charte graphique ». Modèles : `docs/maquettes/D126-modele-*`, résultat :
`docs/maquettes/D126-resultat-*`. Ses choix (16 décembre) :
- **Seulement l'onglet « Aujourd'hui »** ; les autres onglets de la Quête ne changent pas.
- **En haut, des cartes de quête qui défilent** : « Quête du jour » (exercices restants, anneau)
  et « Quêtes bonus ». Dessous, une **fenêtre du système** par quête : bouton (i), titre en
  capitales encadré, sous-titre entre crochets, « OBJECTIFS », une ligne par exercice (nom,
  volume entre crochets, case carrée) ; les six blocs restent en petits intertitres.
- **L'anneau dit « faits / total » (« 2/13 »), jamais un pourcentage** : la règle « aucun score
  sur 100 » reste entière. Le compte se fait dans le téléphone.
- **« ATTENTION ! » et le compte à rebours jusqu'à minuit, heure de Paris** (heures d'été et
  d'hiver comprises, `src/lib/quete/minuit.ts`), avec notre vraie règle : sans quête validée ni
  repos posé avant minuit, la série repart à zéro et la quête de demain est allégée.
- **Visite guidée** à la première ouverture : 6 bulles (carte de quête, tes quêtes, exercices
  requis, progression d'exercice, progression de quête, temps restant), « PASSER
  L'EXPLICATION » ; vue ou pas, **gardé dans le téléphone** (rien dans la base) ; le bouton (i)
  la relance.
- **Charte de CLUB XI** (D113) : fond nuit, lumière turquoise, violet et magenta, vert pour ce
  qui est fait, rouge d'erreur pour l'alerte ; style dans `src/app/design/quete.css`. Tout en
  français (« Quête du jour », jamais « Daily Quest ») ; aucun logo ni nom de Solo Leveling dans
  l'application.
- **Pas de compteur partiel** (« [10/30] ») : notre quête se coche exercice par exercice ; le
  volume à faire est écrit entre crochets.
- **La « quête urgente »** (une quête qui surgit à tout moment, avec une notification) serait une
  règle nouvelle : **proposée, pas codée** (question 36).
Les règles de la Quête (D79, D80) ne changent pas, aucune migration.

**D127 · 16 déc. 2026 · XI Quête : quatre onglets, Quête, Statistiques, Profil, Classement.**
Demande de Nassim, avec deux captures d'un écran « Statistiques » (modèles :
`docs/maquettes/D127-modele-*`, résultat : `docs/maquettes/D127-resultat-*`) : « met l'onglet
quete [...], puis un onglet statistique [...] puis un onglet profils du joueur [...] puis un
module classement comme pour le reste respecte la charte graphique d'XI ».
- **Ordre des onglets du joueur** : Quête (l'écran de D126, sans changement), Statistiques,
  Profil, Classement ; Exercices et Guide restent après. L'adresse garde ses anciens noms
  (`?onglet=aujourdhui`, `?onglet=progression`) : les liens existants marchent toujours. Le
  staff garde Classement, Exercices, Guide.
- **Statistiques** (nouveau, `src/lib/quete/statistiques.ts`, testé) : Jour / Semaine (du lundi
  au dimanche) / Mois ; « Progression de l'XP » avec le total et une barre par jour (les jours à
  venir en pointillé, le repos en violet) ; quatre tuiles colorées comme le modèle : XP gagnée,
  quêtes validées, exercices faits, quêtes bonus ; les six axes travaillés sur la période, **en
  barres**. Des comptes bruts, recalculés à la volée depuis les journées du joueur, visibles de
  lui seul (comme le reste de sa quête, D80).
- **Ce qui n'a pas été repris du modèle** : « Temps passé », « Distance », « Calories », la carte
  « BPM / Fréquence cardiaque » et « Mesurer maintenant ». Rien ne les mesure dans la Quête, et
  calories et fréquence cardiaque sont des données de santé, qui vivent dans le module Santé
  (D122 à D124), jamais ailleurs. Remplacés par les comptes de la quête ci-dessus. « Succès » et
  « Analyses avancées » : les titres et les axes sont déjà dans Profil et Statistiques.
- **Profil du joueur** : l'ancien onglet « Progression », renommé ; la carte du rang (lettre,
  palier, série, XP) y passe, et n'est plus au-dessus de l'écran de la quête ; ses quatre
  compteurs prennent les tuiles colorées des Statistiques.
- **Titres encadrés** façon fenêtre du système : « STATISTIQUES », « PROFIL DU JOUEUR »,
  « CLASSEMENT ». Le classement lui-même ne change pas (D80).
Aucune règle, aucune donnée ni migration changée ; aucune note, aucun pourcentage.

**D128 · 16 déc. 2026 · Le staff ne touche pas à SA propre fiche (migration 0031).**
Trouvé par l'audit de sécurité du 16 décembre (`docs/AUDIT-2026-12-16.md`), corrigé sans attendre
parce que D100 et D67 le disent déjà. Un même compte peut être joueur ET entraîneur ou
responsable (PRD §2). Les règles ne regardaient que « j'encadre ce joueur » : l'entraîneur-joueur
lisait ses propres cartons et « comportements inadaptés », pouvait les effacer, et se mettre 99
dans chaque qualité. Avec la 0031 :
- comportement : ni lu, ni ajouté, ni effacé sur sa propre fiche, même au journal (`audit_log`) ;
- notes : ni saisies sur soi, ni effacées par le responsable sur sa propre fiche ;
- ses droits sur les autres joueurs ne changent pas ;
- à l'écran, sur sa propre fiche, le bouton du comportement et la saisie des notes ne
  s'affichent plus (un « 0 » serait faux : les faits sont cachés, pas absents), et sa fiche
  n'est pas proposée dans le formulaire d'ajout d'un fait.
Non destructive, réversible (`supabase/retours/0031_…`, à jouer AVANT un retour de la 0028).
Relue par `revue-securite` : « bonne à jouer ». Test : `tests/rls/staff-sa-fiche.test.ts`
(en attente tant que la 0031 n'est pas jouée). Restent à trancher (question 37) : modifier sa
propre fiche (identité, poste), et l'effacer par `effacer_joueur`.

**D129 · 16 déc. 2026 · Audit de vitesse : la connexion vérifiée sur place.**
Mesuré sur une version de production, compte Joueur, 5 essais par écran : chaque écran
enchaînait des allers-retours de ~80 ms vers Supabase, le premier pour redemander « qui est
connecté » (`getUser`). Il est remplacé par `getClaims` (`src/lib/supabase/serveur.ts`) : la
signature du jeton est vérifiée sur place avec la clé publique du projet, comme le faisait déjà
`src/proxy.ts`. La base continue de vérifier le même jeton (RLS) : la sécurité ne change pas ;
seule différence, un compte déconnecté ailleurs reste reconnu jusqu'à la fin de son jeton
(une heure au plus), ce qui était déjà le cas pour la base. Gain : 25 à 140 ms par écran, 75 ms et plus sur la plupart
(Quête 406 → 265 ms, Accueil 535 → 412 ms). Les onglets du menu Supporter mènent tout droit à
l'espace du club suivi, sans passer par `/supporter` (une page de moins à chaque appui).

**D130 · 17 déc. 2026 · XI Quête : trois exercices au plus par jour, tous à la maison (migration 0032).**
Demande de Nassim : « la quête de chaque jour doit être composée de 3 quêtes maximum, ça ne doit
pas épuiser le joueur ; enlève les exercices sur pelouse ; seulement des exercices à la maison ;
pas de centres ni de coups francs ; des exercices avec ballon dans un petit espace ; du
renforcement au poids du corps ; des footings plus ou moins intenses selon en combien de temps il
faut faire tant de km ». La quête du jour passe de 13 exercices (six blocs) à **trois au plus**
(Renforcement, Footing, Ballon à la maison), séries plafonnées à trois :
- semaine type : lundi jambes + Nordic + ballon ; mardi footing + ballon ; mercredi haut du
  corps + gainage + ballon ; jeudi mobilité + footing de récupération + ballon ; vendredi
  vivacité + ballon ; samedi Copenhague ; dimanche repos (footing de récupération facultatif) ;
- retirés (terrain) : n° 81, 82, 95 à 99 — gardés au catalogue, marqués `retire`, pour que les
  journées déjà validées gardent leur XP et leurs axes ;
- footings en « X km en Y minutes » : récupération (n° 100), endurance (n° 93), tempo (n° 94,
  ancien « footing + lignes droites », même XP et mêmes axes) ;
- section XII « Ballon à la maison », n° 101 à 110 (jongles, semelles, tic-tac, passes contre un
  mur, conduite en huit, semelle-retrait) ; il n'y a pas d'axe « technique » : ils nourrissent
  l'agilité et la vitesse ;
- le bonus « Pied faible » devient « ta quête ballon du jour, uniquement du mauvais pied » ;
- le serveur ne compte plus, à la validation, que les exercices de la quête du jour (relevé par
  `revue-securite`) ;
- le rythme de montée ne change pas (il se compte en quêtes validées) ; l'XP d'une journée
  baisse (trois exercices au lieu de treize), pour tous les joueurs pareil.
Migration **0032** (à jouer) : la base accepte les numéros 1 à 120 et connaît l'XP des n° 101 à
110 ; relue « bonne à jouer ». Sans elle, une quête avec un exercice de ballon ne s'enregistre pas.

**D131 · 17 déc. 2026 · XI Quête : la course à pied suivie au GPS, gardée dans le téléphone.**
Demande de Nassim, avec deux captures : un écran avant de commencer qui tourne pendant la course,
puis, la course arrêtée, un écran de bilan avec « Enregistrer » ; le GPS actif du début à la fin
pour des données précises ; la course qui continue téléphone verrouillé et s'affiche sur l'écran
verrouillé. Ses choix (questions du 17 décembre) :
- **version web d'abord** : un site ne peut, sur iPhone, ni garder le GPS téléphone verrouillé ni
  s'afficher sur l'écran verrouillé (seule une vraie appli iPhone le peut, ce qui reviendrait sur
  D107). L'écran reste allumé pendant la course (Wake Lock) ; une coupure est repérée (silence du
  GPS de plus de 20 s, ou retour sur la page), comptée en ligne droite, dite « estimée », et au-delà
  d'un quart de la distance l'objectif n'est pas validé ;
- **ni calories ni fréquence cardiaque** (D127 tient), ni montre (une liaison Garmin demande un
  partenariat), ni records : distance, allure, durée de déplacement, dénivelé positif, tracé ;
- **le tracé reste dans le téléphone** (comme la Santé, D122) : une clé par compte et par club,
  12 mois, effaçable ; rien de nouveau dans la base, aucune migration ; une course réussie coche
  d'elle-même la case du footing du jour, le joueur valide sa quête comme avant ;
- **vraie carte** sombre : Leaflet et les morceaux de carte de MapTiler (Suisse, données
  OpenStreetMap), avec une clé gratuite que Nassim crée (`NEXT_PUBLIC_MAPTILER_CLE`, publique par
  nature, à limiter au domaine de CLUB XI). L'hébergeur voit le quartier demandé, jamais le nom du
  joueur. Sans clé, le tracé s'affiche seul.
- la position reste fermée partout (`geolocation=()`), sauf sur les deux pages de la course et
  l'aperçu iPhone qui les contient (D107) : `geolocation=(self)`, CLUB XI seul ; les liens vers la
  course et depuis elle chargent une page entière, pour que la règle de la page s'applique ; le
  navigateur demande l'accord du joueur ;
- comme la Santé : le téléphone efface de lui-même, à chaque ouverture, les courses de plus de
  12 mois et celles d'un club que le joueur a quitté ; « Effacer ma quête » efface aussi ses
  courses ; XI Quête fermé par le responsable, le profil d'Évolution garde un bouton pour les
  effacer (RGPD) ;
- MapTiler reçoit l'adresse IP du téléphone et le quartier affiché : destinataire à citer dans le
  registre et l'information RGPD (relecture sécurité du 17 décembre).
Règles de précision : point moins précis que 25 m écarté, saut de plus de 12 m/s écarté, tremblement
à l'arrêt ignoré ; l'objectif du footing est atteint si la distance l'est et si la durée de
déplacement ne dépasse pas le temps (le footing de récupération, n° 100 : la distance seule).

**D132 · 17 déc. 2026 · Shorts : des extraits de matchs pros acceptés, dans l'onglet « Club » seulement.**
Nassim a demandé de publier dix vidéos dans les Shorts, comme s'il l'avait fait lui-même. Huit
viennent de la télé (matchs de Ligue 1, de Serie A, de Bundesliga, avec les logos des ligues et
des sponsors). Elles contredisent D89 (« vidéos du club ») et la règle « ni vidéos ni logos des
grands championnats » (D93). Coût dit à Nassim : ces images appartiennent aux télés, ce qui expose
le club à une demande de retrait, voire à des poursuites. Il a choisi de les publier quand même,
dans l'onglet « Club » seulement (membres et supporters du FCM, jamais les autres clubs).
- Remplace D89 et D93 sur ce seul point : les Shorts de l'onglet « Club » peuvent montrer un
  extrait de match pro ; l'onglet « Shorts » (tous les clubs, D92) n'en reçoit jamais ; l'Actu
  football (D93) reste sans vidéo ni logo.
- Le responsable coche toujours la case d'accord en publiant ; Nassim l'a cochée pour ces envois.
- Les vidéos de plus de 60 s ont été coupées à 59,5 s avant l'envoi, sans toucher aux originaux.
- Un Short se retire à tout moment depuis `/club/shorts` (journalisé), par exemple sur demande
  d'un ayant droit.

**D133 · 17 déc. 2026 · Shorts : le logo SOCIAL XI à la place des pastilles « Club » et « Shorts ».**
Demande de Nassim, avec le logo en pièce jointe (`public/marque/social-xi.webp`, 2000 × 667,
transparent) : en haut de la page `/shorts`, le logo prend la place des deux pastilles, avec sa
transparence, ses couleurs et ses proportions d'origine (`object-fit: contain`, aucun fond,
fichier servi tel quel). Question posée : comment changer d'onglet sans les pastilles ? Choix de
Nassim : **logo seul, pastilles retirées**.
- Remplace D92 sur ce point : la page s'ouvre sur l'onglet « Club » ; l'onglet « Shorts » (tous
  les clubs) ne s'ouvre plus que par son adresse (`/shorts?fil=tous`), donc par un lien partagé
  (D89). Les deux onglets restent dans la base et dans le choix du responsable en publiant (D99).
- Coût dit à Nassim : depuis cette page, on ne voit plus les Shorts des autres clubs.

**D134 · 17 déc. 2026 · Shorts : une publicité est acceptée, avec la mention « Publicité à but commercial » dans l'image.**
Demande de Nassim : publier une publicité (Nike, 22 s) dans les Shorts, avec, écrit en bas, que
c'est une publicité à but commercial. La mention est incrustée dans la vidéo elle-même (bandeau
en bas, toute la durée), donc visible partout, même par un lien partagé ; aucune colonne ni
migration. Publiée dans l'onglet « Shorts » (choix de Nassim), case d'accord cochée en son nom.
Complète D89 (« vidéos du club ») et D132 : une publicité n'est pas un extrait de match ; elle
porte toujours la mention, comme le demande la loi pour une communication commerciale. Les droits
sur la publicité restent à la charge du club ; elle se retire depuis `/club/shorts`.

**D135 · 18 déc. 2026 · « Qui es-tu ? » : le joueur choisit lui-même sa fiche en arrivant
au club (assouplit D34).** Demande de Nassim : un joueur qui rejoint le club par un lien
d'invitation doit tout voir, comme un joueur affilié, sans passer par la démo, en
choisissant son nom à la connexion. Ses choix : relié **tout de suite** (sans attendre le
responsable), **pour les vrais joueurs**.

Ce qui se passe :
- un compte joueur sans fiche, dont le club a des fiches libres, est envoyé sur
  `/qui-es-tu` depuis l'accueil, Évolution ou Santé ;
- il y voit prénom, nom, postes et numéro des fiches libres de son club ;
- il touche « C'est moi », puis confirme ; la fiche est reliée et tout son espace s'ouvre.

Les bornes, tenues par la base (migration 0033, `fiches_a_choisir()` et
`choisir_ma_fiche()`, aux colonnes listées, jamais à `anon`) :
- seulement un compte qui a une adhésion **active** de rôle joueur dans ce club ;
- seulement s'il n'a **encore aucune fiche**, et **jamais choisi** : un seul choix (si le
  responsable délie, c'est lui qui relie ensuite) ;
- seulement une fiche **sans compte** et non archivée, et de son équipe si son adhésion
  est limitée à une équipe ;
- un refus dit toujours la même chose (`FICHE_INDISPONIBLE`).

Le choix est **journalisé** (`audit_log`). Sur la fiche, le responsable lit « Fiche
choisie par le joueur le … » et peut délier comme avant. Aucune politique RLS n'est
changée.

**Coût, dit à Nassim** : tout compte joueur du club encore sans fiche (lien d'invitation à
usage unique, valable 14 jours pour entrer ; le choix, lui, n'a pas de limite de temps, pour
que les joueurs déjà inscrits puissent choisir aussi) peut se déclarer un coéquipier, y
compris un joueur de moins de 15 ans, et lire ses mesures et sa quête jusqu'à ce que le
responsable s'en aperçoive. Il vaut donc mieux envoyer chaque lien en privé à la bonne
personne. Revue de sécurité du 18 décembre : « un seul choix » tenu même après une
déliaison ; vérification du droit avant le verrou. « Un seul choix » s'appuie sur le journal, gardé
12 mois (D112) : passé ce délai après une déliaison, le joueur pourrait de nouveau choisir
lui-même. Un bouton « Je ne suis pas dans la liste » évite de pousser un joueur dont la
fiche n'existe pas encore à prendre celle d'un coéquipier.

**D136 · 18 déc. 2026 · Le journal se lit par son index : `club_id = any (array(select …))`
(complète D119, migration 0034).** Pourquoi : diagnostic joué par Nassim (EXPLAIN ANALYZE,
compte d'aucun club). La règle de lecture de `audit_log` faisait parcourir tout le journal,
ligne par ligne : 128 506 lignes, 6,2 s, pour ne rien rendre. Le test de vitesse
`lectures-rapides` échouait depuis la 0031. Écrite `club_id = any (array(select
public.mes_clubs('responsable')))`, la liste « mes clubs » est toujours calculée une seule fois
(D119), et la base va par l'index `audit_par_club` aux seules lignes de ces clubs. Les droits
ne changent pas : responsable seulement, 12 mois, jamais le comportement sur sa propre fiche
(D128). Cette forme s'impose pour les grosses tables lues sans filtre, à commencer par le
journal ; la forme `in (select …)` de D119 reste juste ailleurs.

**D137 · 18 déc. 2026 · Santé : le pouls mesuré au doigt, par la caméra et le flash
(complète D83 et D122 ; précise D127 et D131).** Demandé par Nassim : « est-ce que dans
l'onglet santé je peux mesurer le BPM avec l'activation du flash », puis « Ajoute-le ».
Le joueur pose le bout du doigt sur l'objectif arrière et le flash, 30 secondes ; la
caméra voit le rouge du doigt varier à chaque battement (photopléthysmographie).
**Règles** : celles de toute la Santé (au joueur seul, 15 ans et plus, après son accord,
jamais au staff ni au classement ni aux supporters, **gardé dans son téléphone**, effacé
avec le reste, après 12 mois et au départ du club). L'image n'est **jamais gardée ni
envoyée** : chaque image est réduite à 40 × 30 points, seule la moyenne des couleurs sert ;
seul le chiffre est gardé, si le joueur l'enregistre. Affichage : `bpm ± marge` (mesure
brute, unité, marge), ou « incertaine » sans chiffre ; aucune catégorie, « pas un appareil
médical ». **D127 et D131 restent** : ni fréquence cardiaque dans la Quête ni pendant la
course ; le pouls n'existe que dans la Santé, mesuré au repos. **Ce que ça coûte** : une
donnée de santé de plus (mêmes protections, aucune migration) ; une mesure approximative
(doigt qui bouge, lumière) ; et le flash depuis une page web n'est pas garanti par Apple
(ajouté par WebKit fin 2023, mal signalé sur iOS 18) : s'il ne s'allume pas, l'écran le dit
et propose une lumière forte. **À vérifier par Nassim sur son iPhone**, en https, avant de
dire que le flash marche. Vérifié : 12 tests du calcul (50, 58, 72, 95, 150 bpm ; sans
doigt, trop court, signal plat, battements désordonnés) ; parcours avec une fausse caméra
qui bat à 72 : « 72 bpm ± 2 ».



**D138 · 18 déc. 2026 · Shorts : un seul fil, toutes les vidéos à tous les clubs
(remplace D99 et les onglets de D92 et D133 ; élargit D132).** Demandé par Nassim : « je
ne veux pas un onglet Club et un onglet Shorts, ils doivent apparaître sur le même écran et
quand je défile je vois les 13 vidéos » ; puis, à la question « qui peut la voir ? » :
**toutes à tous les clubs**. `/shorts` montre un seul fil, du plus récent au plus ancien :
les vidéos de mon club et celles des autres clubs publiés. Plus de choix à la publication,
plus de « Mettre dans … ». Qui voit : les membres du club, toutes ses vidéos (de tout âge,
club publié ou non) ; ses supporters et les autres clubs (supporters, staff, joueurs de 15
ans et plus, D92), si le club est publié. Migration 0035 : `peut_voir_short('tous')` = règle
du club OU règle des clubs publiés ; `shorts_de_mon_club` rend toutes les vidéos du club ;
défaut `'tous'` ; les vidéos `'club'` passent en `'tous'`, journalisées (`decision: D138`),
ce qui permet au retour de les remettre. **Ce que ça coûte** : les extraits de matchs pros
(D132), jusqu'ici réservés au club et à ses supporters, sont vus par tous les clubs publiés,
et le risque sur les droits télé, à la charge du club, grandit d'autant ; le responsable ne
peut plus réserver une vidéo à son club ; l'accord des personnes filmées, coché pour les
vidéos d'avant quand elles allaient au club seul, vaut désormais pour tous les clubs (au
responsable de le vérifier) ; et les joueurs de moins de 15 ans du club voient les vidéos de
leur club qui allaient « à tous », dont la publicité (D134). Inchangé : responsable seul et case d'accord, club
non publié chez lui, moins de 15 ans hors des autres clubs, jamais qui a aimé, rien pour
`anon`, journal de l'envoi, de la mise en ligne et du retrait. Les 3 vidéos des clubs d'essai
laissées par les tests sont retirées du fil dans la base de développement (choix de Nassim).

**D139 · 18 déc. 2026 · Audit de vitesse et de sécurité (demandé par Nassim : « plus
rapide, sans perdre aucune fonctionnalité »).** Mesures sur la version de production locale,
avec les comptes de démo : pages servies en 120 à 380 ms (un aller-retour à la base coûte
30 à 50 ms ; les lectures sont déjà groupées depuis l'audit du 16 déc.), mais **276 Ko de
JavaScript compressé envoyés au téléphone sur chaque page**. Fait :
1. **Icônes** : les 113 icônes Phosphor partaient avec leurs 6 épaisseurs (76 Ko compressés
   sur chaque page). Leurs tracés sont recopiés dans `src/components/pictos-dessins.ts`
   (généré par `npm run pictos`, licence MIT citée) dans les 3 épaisseurs de l'application
   (`regular`, `bold`, `fill`), et `Pictos.tsx` dessine le même `<svg>` : 38 Ko. Un test
   compare chaque icône, épaisseur par épaisseur, au dessin de Phosphor (identique). Pictos
   reste le seul fichier qui importe Phosphor (ses types seulement).
2. **Shorts** : la bibliothèque Supabase (≈ 70 Ko) n'est plus chargée par le fil, vu par tous,
   mais au moment d'envoyer une vidéo ; une coupure pendant l'envoi ne fige plus l'écran sur
   « Envoi en cours… ». Le logo SOCIAL XI est affiché par une copie à 600 px
   (`social-xi-ecran.webp`, 23 Ko au lieu de 131 Ko) ; l'original est gardé.
3. **Sécurité** (audit `revue-securite` : rien de critique ni de grave) : en-tête CSP complété
   (`object-src 'none'; base-uri 'self'; form-action 'self'`) ; micro fermé partout
   (`microphone=()` : aucune page ne s'en sert, le pouls filme sans son) ; le jeton
   d'invitation reçu par `rejoindre` doit être un UUID avant de fabriquer l'adresse de renvoi.
Résultat : **≈ 222 Ko au lieu de 276 Ko** sur chaque page (−20 %), davantage sur Shorts.
**Laissé à Nassim** : (a) les textes de l'interface (`fr.ts`, 161 Ko, ≈ 50 Ko compressés)
partent en entier dans 45 composants du téléphone ; les découper par module ferait gagner
encore ≈ 40 Ko par page, mais change la règle « tous les textes dans `src/textes/fr.ts` » ;
(b) la démo n'est refusée en production que sur Vercel (`VERCEL_ENV`) : à durcir si l'on
héberge ailleurs ; (c) `lire_invitation` reste ouverte à `anon` (un lien d'invitation se lit
avant de se connecter) : exception à écrire si Nassim la confirme.

