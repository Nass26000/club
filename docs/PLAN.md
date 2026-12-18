# CLUB XI — Plan et état d'avancement

Budget : ~11 h/semaine, ~150 h au total, du 30 novembre 2026 au 28 février 2027.
Chaque palier se termine par une recette validée par Nassim (`/recette-palier`).
Claude met ce fichier à jour à la fin de chaque session.

## Où on en est — 18 décembre 2026

> **Audit de vitesse et de sécurité (D139, 18 décembre)** : −20 % de JavaScript sur chaque
> page (icônes en 3 épaisseurs), Shorts plus légers (Supabase chargé à l'envoi, logo à 600 px),
> en-têtes de sécurité complétés, micro fermé, jeton d'invitation vérifié. Propositions en
> attente de Nassim : découper les textes par module, durcir la démo hors Vercel.

> **Shorts : un seul fil (D138, 18 décembre)** : plus d'onglet « Club » ni « Shorts » ; `/shorts`
> fait défiler sur le même écran les vidéos du club et celles des autres clubs publiés, du plus
> récent au plus ancien ; toutes vont à tous les clubs, plus de choix à la publication. Migration
> **0035 jouée le 18 décembre**, avec le ménage des 3 vidéos des clubs d'essai (tests de droits réussis). Remplace D99 et
> les onglets de D133 ; élargit D132 (les extraits pros vont à tous les clubs).

> **Pouls au doigt (D137, 18 décembre)** : dans la Santé, « Mesurer mon pouls » : doigt sur
> l'objectif et le flash, 30 s, résultat `bpm ± marge` ou « incertaine » ; gardé dans le
> téléphone, image jamais gardée. Tests du calcul et parcours (fausse caméra à 72 : 72 ± 2)
> réussis. **À faire par Nassim** : l'essayer sur son iPhone en https (le flash s'allume-t-il ?
> le chiffre colle-t-il à une montre ?).

> **« Qui es-tu ? » (D135, 18 décembre)** : un joueur qui rejoint le club par un lien
> d'invitation choisit sa fiche parmi les fiches libres (`/qui-es-tu`), reliée tout de suite ;
> tout son espace s'ouvre. Assouplit D34 ; bornes et journal tenus par la base. Migration
> **0033 jouée le 18 décembre** (test de droits 8 réussis, parcours réussi). Journal lu par son
> index (D136, migration **0034** jouée le 18 décembre) : 6,2 s mesurées avant ; test de vitesse vert.

> **Shorts (D132 à D134, 17 décembre)** : extraits de matchs pros acceptés dans l'onglet « Club »
> seulement (D132) ; logo SOCIAL XI en haut de `/shorts` à la place des pastilles, l'onglet
> « Shorts » ne s'ouvre plus que par lien (D133) ; une publicité porte « Publicité à but
> commercial » incrusté dans l'image (D134). 13 Shorts du FCM en ligne dans la base de
> développement (8 Club, 5 Shorts), publiés par le compte responsable.

> **Course à pied au GPS (D131, 17 décembre)** : « Lancer la course » sur le footing du jour,
> écran en direct (carte, durée, distance, allure, pause, appui long pour terminer), bilan
> (distance, allure moyenne, durée de déplacement, dénivelé) et Enregistrer ; tout reste dans le
> téléphone, aucune migration. Version web : l'écran reste allumé, le GPS s'arrête téléphone
> verrouillé (une appli iPhone serait nécessaire). Carte : clé MapTiler gratuite à créer par
> Nassim (`NEXT_PUBLIC_MAPTILER_CLE`) ; sans clé, le tracé s'affiche seul.

> **XI Quête à la maison, trois exercices au plus (D130, 17 décembre)** : renforcement au
> poids du corps, ballon dans un petit espace (section XII, n° 101 à 110), footings en « X km en
> Y minutes » ; exercices de terrain retirés. Migration **0032** jouée le 17 décembre.

> **Audit qualité, sécurité et vitesse (16 décembre, nuit)** : rapport dans
> `docs/AUDIT-2026-12-16.md`. Parcours dans le navigateur (Admin, Joueur, Supporter) : aucune
> erreur. Sécurité : aucune fuite entre clubs ; corrigé D128 (migration **0031**, à jouer par
> Nassim), journal de la fenêtre de modification d'une fiche, chemins uniques des vidéos de
> mesure. Vitesse (D129) : 25 à 140 ms de moins par écran (75 ms et plus sur la plupart). Questions 37 et 38.

> **XI Quête en quatre onglets : Quête, Statistiques, Profil, Classement (D127, 16 décembre)**,
> demandé par Nassim avec deux captures. Nouvel onglet Statistiques (jour, semaine, mois : XP et
> sa courbe, quêtes validées, exercices faits, quêtes bonus, axes en barres) ; « Progression »
> devient « Profil du joueur », avec la carte du rang ; titres encadrés. Calories et fréquence
> cardiaque du modèle non reprises (données de santé, module Santé). Aucune migration.

> **XI Quête, l'onglet « Aujourd'hui » façon Solo Leveling (D126, 16 décembre)**, d'après les
> 7 captures de Nassim : cartes de quête qui défilent (anneau « faits / total », jamais un %),
> fenêtre du système (« OBJECTIFS », volumes entre crochets, cases carrées), « ATTENTION ! »
> avec le compte à rebours jusqu'à minuit (heure de Paris), visite guidée de 6 bulles gardée
> dans le téléphone. Aucune règle ni migration changée. La « quête urgente » est notée en
> proposition (question 36), pas codée.

> **Bouton « Actualiser depuis la FFF » du classement (D125, 15 décembre)**, demandé par Nassim :
> le responsable appuie, Claude (API d'Anthropic) lit la page de classement de la FFF (outil de
> lecture limité à `epreuves.fff.fr`), le serveur contrôle les chiffres puis enregistre. Le
> blocage de la FFF n'est pas contourné : si elle refuse, rien ne change. **À faire par Nassim** :
> jouer la migration **0030**, mettre la clé `ANTHROPIC_API_KEY` dans `.env.local`, puis un
> premier essai ensemble (on ne saura qu'alors si la FFF laisse lire). Adresse du classement du
> FCM à coller dans « Mettre à jour le classement » :
> `https://epreuves.fff.fr/competition/engagement/457862-seniors-regional-3/phase/1/7/classement`.

> **La Santé devient un module à part entière (D124, 15 décembre)**, demandé par Nassim : page
> `/sante` (maquette `/demo/sante`), entrée « Santé » du menu du joueur après la Quête, raccourci
> « Ma santé » sur son accueil ; plus d'onglet Santé dans XI Quête (l'ancien lien y renvoie).
> Rien ne change des règles (D83, D84, D122, D123), aucune migration. Spec : `docs/specs/sante.md`.

> **Refonte graphique de toute l'application** d'après les maquettes de Nassim, décision
> **D113** (`docs/DESIGN.md`, section Style ; modèles `docs/maquettes/D113-modele-*`).
> Aucune migration, aucun droit changé, aucune fonction ajoutée.
> **Validée par Nassim le 13 décembre : ce design est la référence.**
> - Design system central : `src/app/design/` ; couleurs dans `src/lib/charte.ts`.
>   `apple.css` n'existe plus, `globals.css` ne fait qu'assembler.
> - Un seul terrain (`src/components/Terrain.tsx`), grille de 20 zones (4 colonnes × 5 lignes).
> - **Vérifié le 13 décembre** : `npm run verify` (1360 tests, droits compris), les parcours
>   Playwright, la construction de production, 60 écrans visités à 320, 360, 393, 768, 1024 px
>   (et les principaux à 1440) sans débordement, contrastes et lecteurs d'écran (axe).
>   Captures : `docs/maquettes/D113-resultat-*.jpg`.
> - **Écran d'iPhone sur ordinateur (D107)** : gardé ; les pages s'adaptent déjà aux tablettes et
>   aux grands écrans si Nassim veut le lever un jour.
> - **Pas encore vérifié** : un vrai iPhone, Safari, le module Santé ouvert.
> - **Piège** : les règles écrites hors de `@layer` passent devant les classes de Tailwind, et
>   `sm:`, `md:`, `lg:` sont interdites (utiliser `large:`).

> **Vitesse de la base (D119)** : migration **0028 jouée par Nassim le 14 décembre 2026**.
> Mesuré sur la vraie base, avant puis après : Effectif 2,6 → 0,7 s (entraîneur) et 1,7 → 0,5 s
> (responsable) ; toute lecture prend 60 à 115 ms, même sans filtre (7 à 8 s avant).
> **Évolution (D120)** : 13 étapes d'attente → 5, 1 s → 0,5 s, mesuré sur la version de production ;
> les autres écrans gagnent une étape. Tests d'un joueur rangés par nom.
> Reste de l'audit, non demandé : petites corrections de sécurité.

> **Module Santé du joueur (D121 → D122, 15 décembre)** : aux joueurs seuls (pas aux supporters) ;
> repas et kcal, poids et IMC, **eau** (litres, objectif choisi) et **sommeil** (coucher, lever) ;
> **les pas sont retirés** ; une semaine d'exemple expliquée au premier passage. Tout est **gardé
> dans le téléphone du joueur** (rien dans la base), effacé après 12 mois et au départ du club.
> Vérifié : tests unitaires, parcours maquette et vrai club. **À jouer par Nassim, quand il veut
> l'estimation par photo : la 0029** (le compteur, et la date de l'accord photo comme preuve :
> D123, jamais lue par le club). Plus tard : reprendre la 0015 (eau,
> sommeil, sans pas) après l'avis sur l'hébergement, et proposer le passage du téléphone à la base.

> **Composition (D115)** : deux flèches à côté de chaque joueur pour le remplacer ; rester appuyé
> sur lui (ou le toucher) ouvre sa carte, refaite d'après la maquette de Nassim.
> **Démo = la vraie application (D118, 14 décembre)** : « Découvrir l'application » et les 4 boutons
> ouvrent les vrais écrans sur « XI Démo FC », rempli comme un vrai club (30 joueurs inventés, saison,
> feuilles, classement, tests) par `npm run demo:preparer`. Les anciens écrans `/demo` sont retirés.
> **Données fictives au FCM (D117)** : `supabase/donnees/fcm-donnees-fictives.sql` **joué le
> 14 décembre 2026**, vérifié dans l'application (30 notes, 28 buts = les vrais scores) ;
> `fcm-donnees-fictives-effacer.sql` à jouer avant la semaine 0 (3 mars 2027).
> **Photos (D116)** : la photo déposée dans la fiche se voit dans la carte et sur tous les terrains.
>
> **Une seule équipe au FCM (D114)** : `supabase/donnees/fcm-une-seule-equipe.sql` range les 30
> joueurs en Seniors R3 et supprime la deuxième équipe. **Joué par Nassim et vérifié dans son
> club le 13 décembre** : 30 joueurs en Seniors R3, une seule équipe, calendrier et classement R3
> intacts. Le même soir, à sa demande, Claude a choisi
> et **enregistré la composition** (4-3-3 : 11 titulaires, 7 remplaçants, 12 réservistes) et le
> poste précis de chacun dans « Rôle », d'après ce que les joueurs avaient écrit. Elle fait foi
> jusqu'à ce que Nassim la change. Pas de capitaine choisi.

### La nuit du 12 décembre 2026

> **La nuit du 12 décembre (Nassim absent)** : audit de qualité complet, décision **D111**.
> Quatre relectures, visite de toutes les pages avec les quatre comptes de démo,
> réparations, navigation approfondie, puis audit de conclusion. Aucune migration, rien
> de poussé ni mis en ligne, aucun écran redessiné (Nassim prépare son nouveau design).
> - **Vitesse** (version de production, réponse du serveur) : en moyenne deux fois plus
>   rapide sur les 23 écrans mesurés (`/accueil` 1278 → 386 ms, `/club/parametres`
>   1958 → 478 ms). Corriger un but sur une feuille de match n'écrit plus que la ligne
>   changée.
> - **Tests** : les tests de droits tournent un fichier à la fois (environ 15 min) ;
>   `tests/e2e/audit.spec.ts` garde les bugs trouvés ; `retrait-accords.test.ts` garde le
>   droit de retirer un accord quand le module est fermé.
> - **Question 34, répondue : « Oui, prépare-les »** (D112). Fait : effacer un joueur
>   d'un bloc, valider un club avant publication, journal de 12 mois, écrans de vérification
>   des e-mails. Migration **0027 jouée** le 12 décembre (droits 108/108).
>   **Reste à Nassim**, avant l'ouverture au club : `docs/VERIFIER-LES-EMAILS.md`.
>   Après une série de tests, `npm run essais:validateur` range les clubs d'essai de la liste
>   « Clubs à valider ».
> - **À faire avant la mise en ligne** : choisir pour Vercel une région proche de la base
>   Supabase (chaque écran fait plusieurs allers-retours) ; confirmation des e-mails (D15).
> - **Piège** : « remplir avec des joueurs fictifs » n'existe pas en production ; les
>   parcours Playwright qui s'en servent ne tournent donc que sur `npm run dev`.
> - **Limite levée par la 0028 (D119)** : une lecture sans filtre de club ne dure plus 8 s.
>   On garde l'habitude de filtrer par `club_id`.

### Avant cela — 10 décembre 2026

> **Le 10 décembre (Nassim absent, plan validé par lui le matin)** : chantier
> « connexion unique, Autorisations, ⓘ des indicateurs, simplifications », décisions
> **D102 à D106**, spec `docs/specs/acces-autorisations-indicateurs.md`.
> - D102 : une seule page de connexion `/connexion` (choix « Je rejoins un club » /
>   « Je suis supporter » à l'inscription) ; `/supporter/connexion` renvoie vers elle.
> - D103 : registre unique des modules `src/lib/modules/registre.ts` ; menu, raccourcis,
>   onglets supporter, rangée Statistiques et grille en sont calculés.
> - D104 : module Autorisations `/club/autorisations` (depuis Réglages) ; gardes
>   `exigerModule` / `exigerModuleAction` partout ; **migration 0025 relue deux
>   fois par `revue-securite`, jouée sur la base dev le 10 déc.** : droits
>   `autorisations.test.ts` 16/16, parcours `autorisations.spec.ts` 2/2.
> - D105 : accès rapide de démo (4 comptes fictifs du club « XI Démo FC », Karim Amrani)
>   derrière `DEMO_LOGIN_ENABLED` ; `/demo/*` fermé sans l'interrupteur. **Les comptes ne
>   sont pas créés** : Nassim doit ajouter les variables (commande dans `README.md`) puis
>   lancer `npm run demo:preparer`.
> - D106 : un ⓘ à côté de chaque indicateur (51 ids, `src/textes/indicateurs.ts`).
> - Espace supporter : Résultats et Calendrier fusionnés en « Matchs ».
> - Corrigé en passant : la tuile « Déconnexion » du cercle XI était cachée sous le XI
>   depuis la refonte du 7 déc. (`apple.css`) ; Échap ne ferme plus que la dernière
>   fenêtre ouverte (`src/lib/interface/echap.ts`).
> - Comptes de démo créés le 10 déc. (`npm run demo:preparer`, base dev) : parcours
>   `demo-acces.spec.ts` 5/5 vert, bouton « Joueur » vu ouvrant l'espace de Karim Amrani.
> - **Reste** : essayer les 4 boutons et la grille sur téléphone.


> **À lire en premier si tu reprends le projet.** En cours : **D87, l'espace supporter
> avec son compte**, en trois étapes (étape 1 faite et la 0018 jouée : comptes,
> interface ; D88 : les actus se font toutes seules, la 0019 est jouée ; étape 2 :
> Shorts, les vidéos du club, construite (D89), la 0020 est jouée ; **D92 : les Shorts
> ont leur page, icône en haut à droite, onglets Club et Shorts, « + » du responsable ;
> la 0021 est jouée** ; **D93 : l'Actu football montre 3 actus de L'Équipe, les
> classements et les journées des grands championnats (football-data.org, clé dans
> `.env.local`) ; D94 : « Mon équipe », son dernier match et le prochain** ; étape 3 : notifications). La base « dev » attend la 0015 (après l'avis HDS). **La V1 n'est pas terminée.** L'application tourne
> seulement en local : rien n'est en ligne, rien n'est poussé, aucune recette n'est
> validée.
>
> **Le 5 décembre (Nassim absent), ses 9 demandes faites dans l'ordre** : D96 (le staff
> écrit les actus du club, `/club/actus`), zone d'activité dès qu'on touche la case du
> joueur (Tactique), onglet « Rôles » retiré de Consignes, D97 (Évaluations : seulement
> « Tests », question 31), D98 (Calendrier et Classement rangés dans Statistiques), D99
> (un Short dans « Club » OU « Shorts »), styles de jeu écrits en toutes lettres sur la
> carte, D100 (onglet « Événements » et score comportemental sur la carte, question 32),
> cercle XI agrandi d'un tiers. **0022, 0023 et 0024 jouées le même jour**, tests de
> droits et parcours verts sur la base. Puis **D101** (réponse à la question 31) : un
> bouton « Mesurer » sur chaque test, sans migration ; question 33 posée (actus reprises
> de Facebook, hors PRD, rien de codé).

Pour la voir : `npm run dev`, puis `http://localhost:3000` sur l'ordinateur
(`npm run adresse` donne l'adresse et la marche à suivre pour le téléphone).

### Ce qui est construit

« Marche » veut dire : codé, branché sur la base « dev » et couvert par des tests
automatiques à des degrés divers. Cela ne veut pas dire essayé au club.

| Module | Écrans | Ce qui marche | Ce qui manque |
|---|---|---|---|
| Comptes et clubs | E01, E05 | inscription, invitation par lien (déjà connecté : « Connecté avec … » et « Utiliser un autre compte », pour créer le compte d'un joueur dans le même navigateur, 5 déc.), équipes, saison, rôles, journal ; rôle le plus élevé pris automatiquement (D74) | une issue pour un club sans responsable (question 14) |
| Effectif et fiches | E06, E07 | onglets **Composition** (formation, terrain, échanges, capitaine, composition enregistrée), **Liste de l'effectif**, **Tactique** (tactiques nommées, présélections, dispositif, style, approche, aperçu), **Consignes** (consignes d'équipe qui déplacent les joueurs ; les rôles par case et leur zone d'activité se règlent dans Tactique) et **Événements** (D100 : comportement du joueur, staff seulement, score comportemental expliqué sur la carte) ; pop-up sportive ; fenêtre de fiche à sections (D67 à D72) ; sur ordinateur, mise en page de téléphone dans le cadre, joueur touché en bleu avec sa zone dans Tactique aussi (D73) | Événements (D100) : 0024 jouée, question 32 en attente ; essai sur un vrai téléphone ; un joueur archivé reste proposé sur la feuille de match |
| Calendrier et Entraînement | E13, E16 (`/entrainement`) | grille mensuelle ; onglet **Programme** : entraînements à venir et passés, « Programmer un entraînement », lieu, objectif, bilan, annulation (D74) ; onglet **Exercices** : 46 exercices à durée fixe, groupe du jour (joueurs, intensité), entraînement proposé avec durée totale, filtres par catégorie, exercices du coach (D75, migration 0012 jouée) | notifications de rappel (question 25) ; essai avec un vrai entraînement |
| Feuille de match | E18 | composition sur le terrain, minutes, buts, passes, cartons, score | bandeau « Remplaçants » et « Réservistes », essai sur un match réel |
| Centre d'évaluation | E09 à E12, E17, E19 | ~~onglets Journées et Tests (D74)~~ **un seul écran, Tests (D97, 5 déc.)** : les journées ne sont plus montrées ; **bouton « Mesurer » sur chaque test et « Mesures en cours » (D101, réponse à la question 31)**, tests versionnés, journées, ateliers, saisie, duel, rapport, export CSV, marquage vidéo, carte en texte | **essai avec une vraie vidéo**, hors réseau, envoi des vidéos, carte en image, en-tête à onglets |
| Statistiques du club | — | buteurs, passeurs, temps de jeu, cartons, bilan ; pour le staff, range aussi le **Calendrier** et le **Classement** (rangée en tête, D98, 5 déc.) | — (voir les éléments écartés, plus bas) |
| Accueils | E03, E04 | accueil du staff et du joueur, alertes | — |
| Espace joueur « XI Évolution » | `/evolution`, `/demo/evolution` (D78) | profil, évaluations, progression (courbes, rangs, points forts), entraînement, statistiques ; l'exemple a les mêmes onglets (D118) | liste nominative du classement (D63) ; essai par un vrai joueur |
| XI Quête (D79) | `/quete`, `/demo/quete` | protocole de montée en niveau du document de Nassim : 100 exercices, quête du jour à cocher et valider, paliers, rangs E à S, série, XP, titres, zone de pénalité, repos, test d'entrée, guide complet ; journées et tests privés au joueur ; **classement** (D80) par équipe ou club, nommé seulement pour qui l'accepte, les autres anonymes mais classés ; le staff voit le classement, les exercices et le guide ; 0013 et 0014 jouées, droits testés ; la Santé est devenue un module à part (ligne suivante) | l'avis sur l'hébergement (question 27, A.2), **puis** jouer la 0015 ; la clé Anthropic dans `.env.local` ; essai par de vrais joueurs sur leur téléphone |
| Santé du joueur (D83, D84, D122, D123, D124) | `/sante`, `/demo/sante` | module à part : entrée du menu du joueur après la Quête, raccourci « Ma santé » ; repas et kcal (photo avec second accord, 8 par jour), eau, sommeil, poids et IMC, au joueur seul, gardés dans son téléphone, fermé aux moins de 15 ans, effacé après 12 mois et au départ ; date de l'accord photo gardée comme preuve (0029) | jouer la 0029 pour l'estimation par photo (clé Anthropic dans `.env.local`) ; l'avis sur l'hébergement, puis la base ; essai par de vrais joueurs |
| Fiche du club et Classement (D85) | Paramètres, `/classement` | fiche du FCM (affiliation, ligue, district, siège, couleurs, e-mail officiel), stades, bureau (noms et rôles seulement) ; compétition d'un match ; classement de la poule de chaque équipe, visible de tout le club, mis à jour à la main par le responsable ; données réelles du FCM relevées le 3 déc. (50 matchs, deux classements) dans `supabase/donnees/fcm-2026-2027.sql` | **jouer la 0016, taper 528941 dans la fiche, puis le fichier de données** ; ensuite seulement, les tests de droits `tests/rls/classement.test.ts` et le 2e parcours de `tests/e2e/classement.spec.ts` tournent (sautés avant) ; captures du classement rempli ; l'effectif du FCM à saisir ; essai au club |
| Espace supporter (D86 à D89, D92 à D94) | `/supporter/connexion`, `/supporter/choisir`, `/supporter/[club]`, `/supporter/compte` | **compte supporter** (e-mail, mot de passe, 15 ans et plus), jamais membre du club ; son propre menu dans le cercle XI (D90) ; il choisit un club publié par son responsable (Paramètres) et en change : Actus (Actu club calculée depuis les matchs et le classement ; Actu football, D93 : 3 actus de L'Équipe, classements des grands championnats et de la Ligue des champions, dernière et prochaine journée, « Mon équipe » sur un tableau d'affichage (D94), liens officiels), dernier et prochain match, résultats, calendrier, classement, fiche publique, effectif public ; nom d'un joueur seulement avec son accord (XI Évolution → Profil), jamais avant 15 ans ; supprimer son compte ; actus écrites par le staff (`/club/actus`, D96) en tête de l'Actu club | 0018, 0019 et 0020 jouées (après la 0020 : droits 22/22 avec `shorts.test.ts`, et parcours 2/2 verts sur la base) ; 0021 jouée (Shorts pour tous, D92 : droits 13/13, parcours 2/2 sur la base) ; 0022 jouée (actus écrites, D96) ; 0023 jouée (un Short dans « Club » OU « Shorts », D99) ; Actu football (D93, D94 « Mon équipe ») : photos de L'Équipe au registre RGPD ; étape 3 (notifications : cloche, puis push après accord sur les clés VAPID) ; renommer le club (« CLUB DÉMO »), publier dans Paramètres ; essai par des supporters |
| Shorts (D89, D92, D99) | `/shorts` (icône en haut à droite de tous les écrans), `/club/shorts` | page plein écran façon TikTok, onglet **Club** (mon club : ses membres et ses supporters) et onglet **Shorts** (tous les clubs publiés : supporters, staff, joueurs de 15 ans et plus) ; **chaque Short dans un seul des deux, choisi par le responsable en publiant et changeable ensuite (D99, 0023 jouée)** ; J'aime et Partager seulement ; « + » du responsable en bas au centre : « Importer depuis l'appareil », case d'accord, Publier ; `/club/shorts` : liste, J'aime, Retirer | 0021 jouée le 4 déc. (droits 13/13 et parcours 2/2 sur la base, planche `docs/maquettes/D92-page-shorts.png`) ; essai sur un vrai iPhone (photothèque) |
| Navigation | cercle XI, seul menu (D81, D90) | le ☰ a disparu ; le cercle XI ouvre un disque de verre avec toutes les entrées du rôle et Déconnexion, en arc (6 au plus) ou en cercle complet qui grandit avec leur nombre, réduit s'il ne tient pas ; icônes Phosphor façon Apple partout (D90) ; écran de téléphone sur ordinateur | essai sur un vrai iPhone |

**Images nettes et affichage iPhone 12 Pro Max (D91, 4 décembre)** : sur ordinateur, le
faux téléphone a la taille d'un iPhone 12 Pro Max (428 × 926) ; photos des joueurs en
qualité 0,9 avec taille réservée ; trois listes déroulantes à 16 px (sinon l'iPhone
zoome) ; les 21 écrans du responsable sondés
à 428 px ×3, aucun débordement.

**Le cercle XI, seul menu, et des icônes façon Apple (D90, 4 décembre)**, Nassim absent
(« valide tout à ma place ») : le ☰ disparaît, le cercle XI porte tout le menu et la
déconnexion (arc jusqu'à 6 tuiles, cercle complet au-delà, sans chevauchement) ;
« Changer de club » sort du menu supporter ; `lucide-react` remplacé par Phosphor (MIT),
importé par le seul `src/components/Pictos.tsx`. Trouvé en route : deux champs de date
côte à côte débordaient d'un téléphone sur Réglages du club (la page dézoomait) : corrigé.
Captures à 320, 390 et 428 px (iPhone 12 Pro Max). Piège : sur ce Mac, un `<nav>` posé en
un point (0 × 0) est « caché » pour Playwright ; l'aide `ouvrirMenu` attend une tuile et
la fin de l'animation. Piège : Lightning CSS garde la DERNIÈRE de deux déclarations
`backdrop-filter` / `-webkit-backdrop-filter` ; n'écrire que `backdrop-filter`, le
préfixe Safari est ajouté tout seul.

**584 tests (`npm run verify`) et 60 parcours, tous verts** au 1er décembre, après l'audit
D76 (le code de `src/` passe de 27 626 à 25 791 lignes, soit −1 835, à fonctions égales).
Les tests de permissions tournent pour de vrai contre Supabase « dev » ; quatre fichiers
freinés par la limite d'inscriptions ont été relancés seuls et passent (tactiques 7,
exercices 9, photos 10, effectif 7). Les captures de l'Effectif à 320, 390, 768, 1280
et 1440 px sont identiques à celles d'avant, au bandeau « migration 0011 à jouer » près.
L'audit a trouvé et corrigé un bug : **une mesure vidéo (sprint, détente) était toujours
refusée** à l'enregistrement.

**Nouveau style partout (D77, 1er décembre)**, d'après deux maquettes de Nassim :
fond dégradé, panneaux « verre » lumineux, icônes, logo lumineux, fil d'Ariane, barre de
raccourcis en bas, calendrier à pastilles et ballons, vignettes dessinées des exercices.
Aucune fonction, donnée ni droit n'a changé. L'image de fond viendra de Nassim
(emplacement prêt : `--image-fond`, dossier `public/fond/`). Modèles :
`docs/maquettes/D77-modele-*.webp` ; rendu : `docs/maquettes/refonte-d77-*.png`.
**587 tests et 60 parcours verts** après la refonte (fichiers freinés par la limite
d'inscriptions relancés seuls ; aucun échec ne venait de l'application).

**Espace joueur « XI Évolution » (D78, 1er décembre)**, d'après cinq maquettes de Nassim :
la vraie page `/evolution` pour le joueur connecté, et sa maquette `/demo/evolution`
(joueur fictif, avec défis, conseils et recommandations, hors V1). Ni note sur 100 ni
radar : bilan des tests, mesures brutes, courbes avec barres d'erreur, rangs. Spec :
`docs/specs/espace-joueur.md`. 383 tests unitaires verts ; parcours démo (7), joueurs (2),
menu et accès (13) verts. Piège : le serveur `npm run dev` lancé le 29 novembre ne voyait
plus les nouvelles fonctions du dépôt de démonstration (« is not a function ») ; la page
a été vérifiée sur la version de production (`next build` puis `next start -p 3002`).
Le relancer règle la chose.

**XI Quête (D79, 2 décembre)**, d'après le document de Nassim
(`Le-Systeme-100-exercices-football.pdf`) : un nouveau module, demandé expressément, hors
du périmètre du PRD (M09). Spec : `docs/specs/quete.md`. Ce que fait le joueur est à lui
seul (RLS, migration 0013 jouée le 2 décembre) ; XP et rangs sont des comptes de jours faits,
recalculés à la volée, jamais une note ; pas de radar (barres), pas de donnée de santé
(sauf l'onglet Santé, D83, plus bas).
La maquette `/demo/quete` marche sans la migration.

**Onglet Santé de XI Quête (D83, 3 décembre)**, demandé par Nassim : nutrition (photo du
repas en aperçu, kcal saisis, total du jour, historique), poids saisi avec sa courbe et
l'IMC de chaque pesée, petit bouton « Nombre de pas » avec le nombre du jour. Données de
santé : au joueur seul, après son accord, effaçables. **Le calcul des kcal à partir de la
photo n'est pas branché** (question 27 : service d'IA hors UE, clé, kit à installer).
Migration 0015 rejouée en entier sur le Postgres local avec un harnais de droits, **mais
à ne jouer qu'après la question 27** (règle D70 : conservation, hébergement, mineurs). 722 tests verts (`npm run verify`) ; parcours Santé (maquette) et XI Quête verts.

**Réponses de Nassim à la question 27 (D84, 3 décembre)** : conservation 12 mois (tâche de
nuit `sante_menage` par pg_cron) et effacement de tout le suivi au départ du club
(déclencheur sur `adhesions`) ; onglet fermé aux moins de 15 ans (date de naissance de la
fiche reliée) ; **kcal par photo branchées** : second accord du joueur, photo réduite et
ré-encodée dans le téléphone, envoyée à Anthropic (Claude Opus 5.5, `src/lib/sante/estimation.ts`),
jamais gardée, 8 estimations par jour comptées par la base, libellé et kcal préremplis
que le joueur corrige, marge ± 30 % affichée. Kit `@anthropic-ai/sdk` installé ; sans clé
`ANTHROPIC_API_KEY`, rien ne part et l'écran le dit. **Reste : l'avis sur l'hébergement
(HDS) que Nassim demande ; la 0015 l'attend.** Parcours complet essayé avec une fausse IA
locale (aucune photo envoyée) : estimation préremplie, 9e photo refusée sans appel. Relectures
de sécurité et du vérificateur : rien de bloquant ; corrigé depuis : plafond qui repartait
à zéro en effaçant son suivi (compteur détaché du profil), coupe-circuit de 400 estimations
par jour pour toute la base, maquette jamais branchée sur l'IA en production. Vérification :
types et lint verts, 487 tests unitaires verts, tests de droits verts (les quatre fichiers
freinés par la limite d'inscriptions de Supabase passent relancés seuls), parcours Santé et
XI Quête verts ; les tests de droits et le parcours Santé sur la vraie base attendent la 0015.

**Le FCM, son calendrier et le Classement (D85, 3 décembre)** : le club pilote est le
Football Club Montélimar. Le site de la FFF refuse les programmes (403 anti-robots) : le
bouton « Mettre à jour depuis la FFF » est abandonné ; Claude a relevé les pages à la main
(captures supprimées ensuite) dans `supabase/donnees/fcm-2026-2027.sql` : fiche, 5 stades,
bureau (noms et rôles seulement), 50 matchs de la saison avec les 22 scores déjà connus,
classements R3 poule G et D3 poule C après la 8e journée (recoupés : les bilans du club
sortent de ses scores). Migration `0016_club_fff.sql` : colonnes de la fiche, stades, bureau,
`evenements.competition`, `classements` et `classement_lignes`, `enregistrer_classement`.
Écrans : fiche, stades et bureau dans Paramètres ; compétition sur les cartes du calendrier
et dans « Nouvel événement » ; module `/classement` (menu ☰, tout le club), mise à jour par
le responsable (`/classement/modifier`). Le calendrier reste lisible sans la 0016 (relecture
sans la colonne). Spec : `docs/specs/classement.md`. **Reste : jouer la 0016, taper 528941 dans
la fiche, puis le fichier de données**, faire les captures du classement rempli, saisir l'effectif du FCM. Vérifié le 3 décembre : `npm run verify`, 763 tests verts et 28
sautés (0016 pas jouée) ; trois fichiers de droits freinés par la base « dev » (temps
dépassé) passent relancés seuls (107/107). Rejoué sur un Postgres local : migration et
fichier de données deux fois, fichier refusé sans le numéro 528941 ou s'il est porté par
deux clubs, rien d'écrasé au second passage (classement à la journée 9 gardé). Relectures
`revue-securite` et `verificateur` faites, leurs points corrigés.

**L'espace supporter (D86, 3 décembre)** : la maquette de Nassim, sans ce qui n'est pas
permis (vidéos et logos des grands championnats, droits des diffuseurs et charte). Pages
lisibles sans compte, si le club publie ; matchs, classement, fiche publique ; noms des
joueurs avec leur accord, jamais avant 15 ans. Migration `0017_espace_supporter.sql` :
aucune table ouverte sans compte, six fonctions de lecture. Spec :
`docs/specs/espace-supporter.md`. **0016, données du FCM et 0017 jouées le 3 décembre. Reste : renommer le club
(« CLUB DÉMO ») puis publier l'espace dans Paramètres.** Vérifié le 3 décembre : `npm run verify`, typecheck et lint verts, 775 tests
verts et 36 sautés (0016 et 0017 pas jouées) ; deux fichiers de droits freinés par la limite
d'inscriptions de Supabase (`club.test.ts`, `exercices.test.ts`) relancés seuls : 63 sur 63 verts. Parcours
`supporter.spec.ts` : 2 verts, 2 en attente de la 0017. Rejoué sur un Postgres local (0001 →
0017, la 0017 deux fois) avec un harnais de droits. Relectures `revue-securite` et
`verificateur` faites, leurs points corrigés. Captures sur téléphone faites avec les données
du FCM, page provisoire supprimée.

**L'espace supporter avec un compte (D87, 3 décembre)** : Nassim veut une interface à
part pour les supporters, avec connexion par e-mail et mot de passe ; compte obligatoire,
15 ans et plus, club choisi librement ; actus, vidéos du club et notifications en plus.
Étape 1 faite : migration `0018_supporter_compte.sql` (table `supporters`, trois
fonctions, actus, fonctions de lecture retirées aux visiteurs sans compte), pages de
connexion, de choix du club et du compte, onglet Actus, mode supporter de la barre,
module staff « Actus du club ». Un supporter n'a aucune adhésion : il ne voit aucune
table du club. Spec : `docs/specs/espace-supporter.md`. **La 0018 est jouée** le
3 décembre : sur la base, `supporter.test.ts` et `supporter-compte.test.ts` 16 sur 16
(la suppression d'un compte supporter marche sur Supabase hébergé) et le parcours
`supporter.spec.ts` 2 sur 2 ; captures sur téléphone faites. **Reste : les étapes 2
(vidéos du club, 0020) et 3 (notifications).** Comme pour D86, aucune fonction
n'a été retirée en échange (PRD §5) : à trancher par Nassim. Vérifié le 3 décembre :
`npm run verify`, 804 tests verts et 28 sautés (0015 et 0018 pas jouées). Rejoué sur un
Postgres local (0001 → 0018 sans la 0015, comme la base « dev », la 0018 deux fois) avec
un harnais de droits : visiteur sans compte refusé partout, un compte qui n'est pas
supporter ne lit rien, session anonyme et fiche de moins de 15 ans refusées, aucune
écriture directe, aucune table du club visible, actus écrites par le staff seulement,
e-mail et téléphone refusés, brouillons et archives invisibles des joueurs et des
supporters, suppression refusée à un membre et à l'auteur d'un exercice, faite pour un
supporter, dont le jeton ne lit plus rien ensuite. Relectures `revue-securite` et
`verificateur` faites, leurs points corrigés ; reste à trancher par Nassim : le registre RGPD (TRD §9). (La portée des
entraîneurs sur les actus n'a plus d'objet : D88.)

**Les actus se font toutes seules (D88, 3 décembre)** : Nassim ne veut pas de module où
l'on écrit des actus. L'onglet Actus du supporter a deux parties : Actu club, calculée à
la volée depuis les matchs et le classement ; Actu football, des liens vers les sites
officiels (la FFF refuse la lecture automatique : vérifié). Module staff `/club/actus`
retiré ; migration `0019_actus_automatiques.sql` (écriture fermée, rien détruit).
**La 0019 est jouée** le 3 décembre : sur la base, `supporter.test.ts` et
`supporter-compte.test.ts` 15 sur 15 (dont « personne n'écrit d'actu », pas même le
responsable) et parcours `supporter.spec.ts` 2 sur 2. Les vidéos du club (étape 2)
prendront la migration 0020.

**Les Shorts du club (D89, 4 décembre)** : Nassim : « pour le moment seulement le
responsable ; sur la vidéo seulement un bouton partager (qui renvoie sur l'application et
le Short) et le bouton j'aime ». Construit : page `/club/shorts` (responsable seul :
envoi d'une vidéo de 60 s et 50 Mo au plus, case d'accord des personnes filmées,
nombre de « j'aime », retrait) ; Actus → Shorts côté supporter (une vidéo par écran,
J'aime et Partager seulement) ; migration `0020_shorts_du_club.sql` (rejouée deux fois
en local, droits vérifiés). **La 0020 est jouée** le 4 décembre : sur la base,
`shorts.test.ts`, `supporter.test.ts` et `supporter-compte.test.ts` 22 sur 22, et le
parcours `supporter.spec.ts` 2 sur 2 (il envoie une vraie petite vidéo, l'aime, la
retire). Captures téléphone faites, puis ménage (Short retiré, compte supprimé, club
d'essai dépublié). **Façon TikTok** (4 décembre, demande de Nassim) : plein écran,
glisser vers le haut, lecture automatique, son au premier toucher si le téléphone le
refuse ; essayé avec le vrai Short du FCM (Chrome, lecture stricte). Piège : une vidéo
d'iPhone en HEVC ne se lit pas dans le Chromium de Playwright (pas de codec) ; l'essai
passe par le vrai Chrome (`channel: "chrome"`). Question 28 tranchée le 4 décembre : les visionnages ne sont pas
journalisés (déjà le cas dans la 0020). Plus tard, si
Nassim le veut : les entraîneurs aussi. Piège : `/supporter?onglet=…` ne garde que
l'onglet (pas `fil=`) ; le lien partagé, lui, va droit à `/supporter/<club>`.

### L'état de la base

**À jour au 18 décembre : toutes les migrations sont jouées sauf la 0015, la 0029 et la 0030**
(la 0033, « Qui es-tu ? », D135, et la 0034, journal rapide, D136, jouées le 18 décembre)
(détail et marche à suivre : `docs/APPLIQUER-UNE-MIGRATION.md`). La 0031 (D128, le staff ne touche
pas à sa propre fiche) et la 0032 (D130, la quête avec ballon) sont jouées le 17 décembre.

**La 0022 (actus écrites par le staff, D96), la 0023 (un Short dans « Club » OU
« Shorts », D99) et la 0024 (événements de comportement, D100) sont jouées** le
5 décembre, après relecture par `revue-securite` : droits `supporter-compte` 10 sur 10,
`shorts-destination` 10 sur 10, `shorts` 7 sur 7, `comportement` 5 sur 5 ; parcours
`supporter.spec.ts` 2 sur 2 et parcours Événements de `effectif.spec.ts` verts sur la base.
**La 0021 (Shorts pour tous, D92) est jouée** le 4 décembre (droits 13 sur 13, parcours
2 sur 2 sur la base).
**La 0020 (Shorts du club, D89) est jouée** le 4 décembre (tests de droits 22 sur 22,
dont `shorts.test.ts` 7 sur 7, et parcours 2 sur 2 verts sur la base).
**La 0019 (actus fermées, D88) est jouée** le 3 décembre (tests de droits 15 sur 15
et parcours 2 sur 2 verts sur la base).
**La 0018 (compte supporter, D87) est jouée** le 3 décembre (tests de droits 16 sur 16
et parcours 2 sur 2 verts sur la base).
**La 0017 (espace supporter, D86) est jouée** le 3 décembre (tests de droits
`supporter.test.ts` 6 sur 6 et parcours `supporter.spec.ts` 2 sur 2 verts sur la base).
**La 0016 (fiche du club et Classement, D85) est jouée** le 3 décembre, **suivie du fichier
`supabase/donnees/fcm-2026-2027.sql`** : 5 stades, 7 lignes de bureau, 50 matchs,
2 classements, dans le club de Nassim (encore nommé « CLUB DÉMO » : à renommer). **La 0015 (onglet Santé, D83, D84) attend l'avis sur l'hébergement (question 27, A.2), puis d'être jouée** (et, ce jour-là, vérifier la tâche de nuit : `docs/APPLIQUER-UNE-MIGRATION.md`). Les quatorze premières sont jouées. La 0014 (classement de XI Quête, D80) l'a été le
3 décembre, après avoir été rejouée en entier sur un Postgres local avec un harnais de
droits. La 0013 (XI Quête) l'a été le 2 décembre, après
avoir été rejouée en entier sur un Postgres local avec un harnais de droits ; avant elle,
**les douze premières migrations étaient jouées** (`0001` à `0012` ; la 0012 le 30 novembre, puis la
0011 le même jour, une fois corrigée : sa première version avait une sous-requête dans
une contrainte, refusée par Postgres sans rien créer). Pour
le vérifier sans ouvrir Supabase : ouvre l'écran concerné. S'il dit « cette partie
attend une migration », elle manque ; s'il affiche ses données, elle est là. Interroger
l'API avec la clé publique ne sert à rien, on se heurte d'abord aux droits.

### Les règles ajoutées en cours de route

- **Ne jamais lancer `npm run format` sur tout le projet** (D76). Presque aucun fichier
  n'est formaté par Prettier ; le faire AJOUTERAIT environ 1 400 lignes. On écrit les
  lignes nouvelles sous 96 caractères, dans le style des voisines.
- **Avant de recopier un bloc, chercher la fondation commune** (D76) : `Champ`
  (`src/components/Champ.tsx`), `BasePasAJour` / `MessageErreur` / `ErreurDeLAdresse`
  (`src/components/MessagesEtat.tsx`), `leverSiErreur` / `codeDe`
  (`src/lib/club/erreurs.ts`), `estIdentifiant` / `dansLaListe` (`src/lib/forme.ts`),
  `CadreEcran` / `EnTeteModule` / `RangeeOnglets` (`src/components/EnTeteModule.tsx`).
- **Les tests de permissions et les parcours ne tournent jamais en même temps** : chacun
  crée des comptes, et la limite d'inscriptions de Supabase les fait échouer par
  dépassement de délai (pas par une vraie erreur). On relance un fichier freiné seul,
  après quelques minutes.

- **Le style passe par les classes communes** (D77) : `.panneau`, `.verre`,
  `.bouton-principal`, `.bouton-secondaire`, `.onglet-module`, `.pastille`, et
  `TitrePanneau` pour un titre avec icône. Pas de `backdrop-filter` sur un
  panneau : il enferme les fenêtres `fixed`. La barre du haut en a un (D113), parce
  qu'aucune fenêtre ne s'ouvre à l'intérieur. Après un changement visuel, relancer
  les captures de tous les écrans : `CAPTURES_TOUT=<dossier> npx playwright test
  tests/e2e/captures.spec.ts` (le parcours est sauté sans cette variable).
- **Jamais `md:` (ni `sm:`, `lg:`, `xl:`) dans un composant : écrire `large:`** (D73).
  Sur ordinateur, l'application tient dans un écran de 390 px ; `md:` suivait la fenêtre
  et écrasait les colonnes. Un test le refuse.
- **Une migration retouchée est rejouée EN ENTIER sur un Postgres local avant d'être
  donnée à Nassim**, dans l'ordre réel de la base « dev » (le 30 nov., la 0011 a été
  refusée par Supabase : une règle ajoutée après la relecture contenait une
  sous-requête, interdite dans une contrainte, et n'avait pas été rejouée). Postgres.app
  est installé ; `initdb` dans le dossier de travail, `pg_ctl` sur le port 54331 sans
  socket Unix (chemin trop long), un faux schéma `auth`, puis les fichiers un par un
  avec `ON_ERROR_STOP=1`.
- **Le module Entraînement a de vrais exercices** (D75) : onglet Exercices, catalogue
  dans `src/textes/exercices.ts` (des textes : jamais « séance »). **Un toucher n'attend
  jamais le réseau** : filtrer, régler, composer se fait dans le téléphone. Pour juger la
  vitesse, mesurer sur la version de production (`next build` puis `next start`), pas sur
  `npm run dev`, dix fois plus lent au premier affichage d'un écran.
- **Plus de Présence, de Bibliothèque de tests ni de « Changer de club ou de rôle »**
  (D74), demandé par Nassim : à la place, **Entraînement** dans le menu ; les tests sont
  l'onglet « Tests » d'Évaluations ; le rôle actif est toujours le plus élevé. Les
  données de présence restent en base, non lues. Un test (`tests/unit/d74.test.ts`)
  empêche leur retour dans le code.

1. **La mise en page des 36 captures d'EA FC est le modèle** (`docs/specs/mise-en-page.md`),
   et chaque information qu'on y voit doit se retrouver dans le bon module. Les règles
   de `CLAUDE.md` l'emportent : pas de note globale, pas de radar, pas de logo tiers.
2. **Le joueur verra le classement nominatif de son équipe** (D63). Décidé, pas encore
   fait.
3. **Un menu ☰ et un écran de téléphone** (D64). Fait.
5. **Refonte de l'Effectif** (D67 à D71) : notes sur 99 saisies par le staff (exception
   à « aucune note », module Effectif seulement), formation et composition enregistrée,
   état du joueur, santé limitée à la disponibilité (question 24), archivage.
4. **Photo et nationalité du joueur** (D65) et **titulaires / remplaçants / réservistes
   lus sur la feuille du prochain match** (D66). Faits le 29 novembre, migration 0009
   jouée.

### Ce qui reste à faire

Établi le 29 novembre en confrontant le cahier des charges (`docs/PRD.md`) au code, par
recherche des fonctions : ce n'est pas une recette. L'ordre ci-dessous est une
proposition ; Nassim décide (D43).

#### 1. À essayer à la main (Nassim, avec un téléphone)

- [x] Jouer la migration 0013 (XI Quête) : fait le 2 déc. ; 16 tests de droits et le
      parcours « vrai joueur » (test d'entrée, quête validée, tout effacé) verts.
- [x] Jouer la migration 0014 (classement de XI Quête) : fait le 3 déc. ; les 9 tests de
      droits du classement et les 16 de la quête verts sur la base « dev ».
- [ ] Sur un vrai téléphone, avec un compte joueur : faire le test d'entrée, valider une
      quête, poser un repos, regarder le classement et choisir d'y apparaître nommé.

- [x] Jouer la migration 0011 (fait le 30 nov.).
- [ ] Sur un vrai téléphone : régler une tactique, cocher des consignes, choisir des
      rôles, sauvegarder, et vérifier que la composition a pris le dispositif (le
      parcours automatique le fait déjà).

- [ ] Sur un vrai téléphone : composer une équipe et l'enregistrer, noter un joueur
      (« Rôle et note »), archiver puis restaurer, créer un joueur par la nouvelle fenêtre.
      (Migration 0010 jouée le 29 novembre ; tout cela passe déjà dans les parcours
      automatiques.)
- [ ] Répondre à la **question 24** (dossier médical : consentement, accès, hébergement).
- [ ] Ouvrir **Entraînement** sur le téléphone, programmer un entraînement, le retrouver
      dans « À venir » et dans le calendrier, puis remplir son bilan (D74).

- [ ] Ajouter une **vraie photo prise au téléphone** et une nationalité à un joueur depuis
      sa fiche, puis rouvrir l'onglet Gestion d'équipe (la migration 0009 est jouée ;
      l'envoi d'une photo n'a pas encore été essayé à la main).

- [ ] **Une vraie vidéo iPhone au ralenti à 240 images/s.** C'est le **risque n° 1 du
      projet** : tout le centre d'évaluation en dépend. À faire dès que possible.
- [ ] Le même essai sur un Android de l'équipe (question 6).
- [ ] L'application sur un vrai iPhone, ajoutée à l'écran d'accueil : connexion, et
      menu ☰ qui ne passe pas sous l'heure.
- [ ] La recette de chaque palier : aucune n'est validée.

#### 2. Les relectures qui manquent (Claude)

`CLAUDE.md` les demande, et elles n'ont **pas** été faites :

- [ ] `revue-securite` sur la migration `0008` (jouée, vérifiée sur PostgreSQL, jamais
      relue).
- [ ] `verificateur` sur la mise en page, le calendrier en grille et la fiche joueur. (Le
      menu ☰, lui, a été relu.)

#### 3. Indispensable avant la mise en service du 24 janvier 2027

- [ ] **Notifications web et e-mails** : sans convocation (D74), leur contenu reste à
      décider (question 25). Aucun code. Recette attendue : notification reçue sur
      iPhone **et** Android.
- [ ] **Mise en ligne** (Vercel, base « prod ») : sans HTTPS, pas de notifications sur
      iPhone (D13).
- [ ] Réponses sur les comptes et les données (questions 14, 15 et 20), et les
      consentements.
- [ ] Un entraînement réel géré de bout en bout, et la feuille de match sur un match réel.
- [ ] Le nom, la ville et l'effectif réels du club, saisis par Nassim **dans la version en
      ligne** (question 12). Aucune donnée réelle pendant le développement.

#### 4. Indispensable avant l'essai à blanc du 24 février et le 3 mars

- [ ] **Saisie hors réseau** puis synchronisation (EVAL-F03, file IndexedDB, TRD §5) :
      non écrite. La saisie est prête pour elle (identifiants créés sur le téléphone,
      écritures idempotentes).
- [ ] **Envoi des vidéos** vers le stockage : le chemin est enregistré, pas le fichier.
- [ ] Test de précision du marquage vidéo.
- [ ] La **liste des tests signée** par les trois éducateurs (question 4).
- [ ] Les scénarios **T05 et T06** : encore « À COMPLÉTER » dans le PRD.
- [ ] Sauvegardes.
- [ ] Mesurer à l'essai à blanc l'erreur type de chaque test : sans elle, aucun
      « progrès » n'est affirmable.

#### 5. À finir dans les écrans et les fonctions

- [ ] **Classement nominatif** de l'équipe visible du joueur (D63).
- [ ] Bandeau **« Remplaçants » et « Réservistes »** sur la feuille de match (E18). Fait
      dans l'Effectif (onglet Gestion d'équipe) ; pas encore sur la feuille elle-même.
- [ ] **Nombre de matchs joués à chaque poste** sur la fiche joueur.
- [ ] **En-tête à onglets** : il n'est que sur les statistiques et le calendrier
      (composant `src/components/EnTeteModule.tsx`).
- [ ] **Carte partageable** (XI-02) : le PRD demande une image avec les rangs ; seul un
      texte sans les rangs est livré (question 22). Attendue dans les deux semaines après
      le 3 mars.

#### 6. En attente d'une réponse de Nassim

- [ ] **« Remplir les modules avec le plus d'informations possible trouvées sur le net »**,
      demandé par Nassim. **Pas fait, et la question ne lui a pas été posée avant le
      29 novembre.** À éclaircir : quelles informations, et comment les concilier avec
      l'interdiction des données réelles pendant le développement.
- [ ] Confirmer les éléments **écartés par Claude** : finances, tactiques, classement de
      la ligue (seul le bilan du club est affiché), notes, radar, logos. (Photos et
      nationalité : Nassim les a voulues, D65.) Les finances et la tactique sont hors périmètre du PRD §5.
- [ ] « Calendrier synchronisé » (PRD, M05) : aucun export vers l'agenda du téléphone
      n'a été trouvé. À préciser : est-ce attendu ?
- [ ] Dans `docs/QUESTIONS-POUR-NASSIM.md`, restent aussi à trancher ou à confirmer les
      questions **3, 7, 8, 9, 13, 17, 18, 19 et 23**, et depuis le 5 décembre la
      **32** (cartons repris de la feuille de match ? barème des événements, D100) et la
      **33** (actus reprises de la page Facebook du club, hors PRD). La 31 a sa réponse
      (D101). La 21 a sa réponse (D63) ; la 16
      est réglée (migration jouée).

### Un piège des parcours navigateur

La suite complète (`npm run test:e2e`) crée plus de comptes que Supabase n'en accepte en
quelques minutes. Les derniers parcours échouent alors avec « Trop de tentatives » à
l'écran (voir `test-results/`) : attendre sept minutes ou plus et rejouer seulement
ceux-là. Ne pas la lancer juste après `npm run verify`.

### Quatre pièges déjà payés, à ne pas repayer

- **Copier un fichier dans le presse-papier de Nassim : toujours
  `LANG=en_US.UTF-8 pbcopy < fichier`.** Sans `LANG`, le terminal de Claude abîme les
  accents (« é » devient « √© »). Payé le 3 décembre : les descriptions de tables de la
  0016 sont passées abîmées (sans effet sur les droits), et le fichier des données du FCM
  aussi (refusé avant d'écrire). Vérifier avec `LANG=en_US.UTF-8 pbpaste | head`.

- **Une écriture refusée par la RLS ne lève rien** : elle touche zéro ligne. Le dépôt
  traite ça comme un refus (D60) ; ne jamais annoncer « enregistré » sans vérifier.
- **Une politique SELECT ne doit jamais relire sa propre table** : un
  `insert … returning` se refuserait lui-même (D41).
- **Une règle de calcul écrite à deux endroits finit par diverger.** Le rang et la
  tentative retenue sont écrits à l'identique dans la base et dans `rapport.ts` (D53,
  D58), et c'est vérifié des deux côtés avec les mêmes chiffres.

Mode de travail : tout se voit et se corrige en local avant toute mise en ligne (D13).

---

## Comment on travaille maintenant (décision D43)

**Tu dis ce que tu veux voir ou essayer ; je le fais, dans l'ordre que tu veux.** Les
paliers ci-dessous ne sont plus un calendrier à suivre mais une **liste de contrôle à
solder à la fin** : tout ce qui est fait y est coché, même fait hors de son palier.

À chaque demande je te réponds en une ligne : c'est dans le PRD et faisable tout de
suite · c'est dans le PRD mais il faut d'abord telle chose · c'est hors périmètre, je le
note dans `docs/IDEES-HORS-PERIMETRE.md` au lieu de le coder.

**Trois échéances ne peuvent pas glisser**, quel que soit l'ordre :

| Quand | Quoi | Pourquoi ça ne peut pas attendre |
|---|---|---|
| dès que possible | mesurer une **vraie vidéo iPhone à 240 images/s** | risque n° 1 du projet, jamais levé |
| 24 janv. 2027 | mise en service au club | demande la mise en ligne, les entraînements programmés et les notifications |
| 24 févr. 2027 | essai à blanc | donne l'erreur type de chaque test — sans elle, aucun « progrès » n'est affirmable le 3 mars |

## Paliers

### Paliers 0-1 · Cadrage et fondations · 30 nov. – 13 déc.
- [x] Cadrage V2 approuvé
- [ ] Liste des tests signée par les trois éducateurs *(bloque le Palier 5, pas celui-ci)*
- [x] Next.js en local (`npm run dev`) : App Router, TypeScript strict, Tailwind, ESLint,
      Prettier, Vitest, Playwright — D13
- [x] Projet Supabase « dev » hébergé en région UE créé par Nassim — D14
      (`clubxi-dev`, UE occidentale / Irlande, offre gratuite, confirmation
      d'e-mail désactivée, migration `0001_profiles.sql` jouée)
- [x] Migration `0001_profiles.sql` : table des comptes, RLS activée, deux politiques,
      déclencheur à l'inscription
- [ ] Mise en ligne (Vercel, base « prod ») : reportée, au plus tard au Palier 4
- [x] Charte (8 couleurs en jetons Tailwind, Montserrat Black Italique + Inter) et
      fichier `src/textes/fr.ts` en place — D17
- [x] Règle L1 outillée : `npm run lint` échoue si un texte français est en dur
- [x] E01 connexion / inscription + aide « ajouter à l'écran d'accueil » (iPhone)
- [x] Accueil provisoire protégé + manifeste et icônes de l'application
- [x] Prototype détente verticale en vidéo image par image (E17) : cadence lue dans le
      fichier, refus sous 120 images/s, contrôle 0,50 s → 30,7 cm vérifié — D16
- [ ] Connexion depuis un téléphone : à vérifier par Nassim. Premier essai du
      25 nov. échoué — le Wi-Fi de la maison sépare l'ordinateur (`192.168.1.x`) et
      l'iPhone (`192.168.0.x`) en deux réseaux, probablement via un répéteur. Ce
      n'est pas un défaut de l'application. Contournement vérifié : partage de
      connexion de l'iPhone, ordinateur connecté dessus. Commande `npm run adresse`
      ajoutée pour donner l'adresse à jour et la marche à suivre.
- [ ] Prototype vidéo essayé sur un vrai iPhone puis sur un Android de l'équipe
- [x] Tests de permissions (`tests/rls`) et parcours de compte joués pour de vrai
      contre la base « dev » : 75 tests verts, 15 parcours Playwright verts, plus
      rien en attente
- [x] `.env.local.example` créé par Nassim. La règle `deny: Edit(./.env.*)` de
      `.claude/settings.json` interdit à Claude d'écrire tout fichier commençant par
      `.env`, modèle sans valeur compris : c'est volontaire et la règle reste telle
      quelle. Marche à suivre : `docs/CREER-LA-BASE-SUPABASE.md`.
- [ ] Recette validée

### Palier 2 · Club et rôles · 14 déc. – 27 déc.
*Spécification : `docs/specs/palier-2.md`. Codé en avance, le 26 novembre.*
- [x] Spécification écrite (S-01, S-02, S-03, E02, E05, T03, journal d'audit) — E02
      supprimé depuis par D74 : club et rôle pris automatiquement
- [x] Migration `0002_club_et_roles.sql` : `clubs`, `saisons`, `equipes`, `adhesions`,
      `invitations`, `audit_log`, RLS et politiques dans la même migration
- [x] Club, équipes, saison, adhésions, invitations, club et rôle actifs (E05)
- [x] RLS sur toutes les tables + journal d'audit des modifications sensibles
- [x] Relue par `revue-securite`, qui l'a **jouée** sur un PostgreSQL 15 jetable :
      six défauts trouvés, corrigés et vérifiés (D25 à D29)
- [x] T03 (fondation) et isolement entre deux clubs : 54 tests de permissions écrits
- [x] Relue par `verificateur` contre la spec : un défaut bloquant et huit écarts,
      tous corrigés
- [x] Migration jouée par Nassim ; les tests de permissions du palier tournent
- [ ] Nom, ville et effectif réels du club pilote saisis dans E05 *(question 12)*
- [ ] Issue pour un club laissé sans responsable *(question 14, avant le 24 janvier)*
- [ ] Recette validée

### Palier 3 · Joueurs · 28 déc. – 3 janv.
*Spécification : `docs/specs/palier-3.md`. Codé en avance, le 26 novembre.*
- [x] Spécification écrite (M02-F01 à F04, T03 entier, T07, journal des accès, RGPD)
- [x] Migration `0003_joueurs.sql` : `joueurs`, `joueurs_equipes`, RLS et politiques
      dans la même migration, trois fonctions d'écriture, journal des consultations
- [x] M02-F01 à F04 (E06, E07) sur la vraie base ; la maquette déménage sous `/demo`
- [x] T07 « non évalué » : tout l'effectif, tant qu'aucun protocole n'existe (palier 5)
- [x] **T03 en entier** : un joueur ne lit que sa propre fiche. Les politiques sont
      vérifiées sur un PostgreSQL jetable, puis contre la base « dev »
- [x] Relue par `revue-securite` : **deux failles bloquantes** trouvées et reproduites,
      fermées puis revérifiées (D34 à D38)
- [x] Écran pour lier une fiche au compte d'un joueur (bloc « Compte du joueur »
      sur la fiche, réservé au responsable)
- [x] Parcours Playwright du palier, dont T03 de bout en bout
- [x] Relecture `verificateur` contre la spec : trois points bloquants et douze
      écarts, tous corrigés (décisions D39 et D40)
- [x] Migrations 0002 et 0003 jouées
- [x] Effectif seniors R3 réel saisi *(question 12 ; une seule équipe : D114)*
- [ ] Recette validée

### Palier 4 · Entraînements et notifications · 4 janv. – 24 janv.
*Spécification : `docs/specs/module-entrainement.md`. La présence prévue ici
(convocations, pointage, taux, séries, règle de sélection, WhatsApp) est supprimée par
D74 ; les données déjà en base sont gardées, invisibles.*
- [x] M05-F01 à F03 : entraînement ou match, bilan, annulation, calendrier (E13 à E15) —
      « calendrier synchronisé » à préciser
- [x] XI-09 écran Entraînement (E16, `/entrainement`) et bouton « Programmer un
      entraînement » ; « Séance » remplacé par « Entraînement » à l'écran (codé le
      30 nov. 2026, recette à faire)
- [ ] XI-04 notifications web (iPhone + Android) et e-mail — leur objet est à redéfinir
      *(question 25)*
- [ ] Un entraînement réel géré de bout en bout
- [ ] Recette validée
- [ ] **Mise en service au club : 24 janvier** (consentements + premiers entraînements)

### Palier 4b · Feuille de match · 25 janv. – 31 janv.
- [x] XI-08 codé ; temps de jeu visible sur la fiche
- [ ] XI-08 essayé sur un match réel
- [ ] Recette validée

### Palier 5 · Évaluation et vidéo · 1er févr. – 21 févr.
- [x] EVAL-F01 à F06 (E08 à E12), XI-03 — **codé en avance, le 27 nov. 2026**
- [x] E08 déplacé dans l'onglet « Tests » de l'écran Évaluations (`/evaluations/tests`, D74)
- [x] XI-01 classement interne : le joueur voit son rang (D22, à confirmer : question 8)
- [ ] XI-02 carte partageable (E19) : un texte sans les rangs est livré, le PRD demande
      une image avec les rangs (question 22)
- [x] Accueils définitifs E03 (staff) et E04 (joueur)
- [x] Migrations 0005, 0006 et 0007 jouées dans Supabase
- [x] Les tests de permissions du module exécutés pour de vrai
- [x] E17 marquage vidéo image par image, **dans la saisie** : la cadence est lue dans
      le fichier, la mesure vient des deux marques, le champ libre a disparu
- [ ] Classement nominatif de l'équipe visible du joueur (D63, décidé le 27 nov.)
- [ ] T05 et T06
- [ ] Saisie complète réseau coupé puis synchronisée (file IndexedDB : non écrite)
- [ ] Téléversement des vidéos vers le stockage (le chemin est enregistré, pas le fichier)
- [ ] Test de précision du marquage réussi
- [ ] Recette validée

### Palier 6 · Durcissement · 22 févr. – 28 févr.
- [ ] Sauvegardes, mise en production
- [ ] **Essai à blanc : 24 février** (≥ 4 joueurs)
- [ ] Recette validée

### Après la V1
- [ ] Proposition (question 33, hors PRD) : actus du club reprises de la page Facebook,
      par la Meta Graph API, en brouillon validé par le responsable
- [ ] **Semaine 0 : 3 mars 2027** — première journée réelle, rapport généré
- [ ] XI-01 classement interne et XI-02 carte partageable (dans les 2 semaines)
- [ ] Retest 1 : 14 avril · Retest 2 : 26 mai

## Règles de calendrier
- En cas de retard : semaine 0 décalée au 17 mars plutôt que supprimer l'essai à blanc.
- Vacances de fin d'année sur les Paliers 2 et 3 (les moins risqués).
- Aucun ajout de fonction sans retrait d'une fonction de même taille.
- Mise en ligne obligatoire avant le Palier 4 : sans HTTPS, pas de notifications
  iPhone ni de mise en service au club le 24 janvier (D13).

## Journal des sessions
<!-- Claude ajoute une ligne par session : date · ce qui a été fait · prochaine étape -->
> Journal daté, jamais réécrit : les entrées d'avant le 29 nov. 2026 parlent de la
> présence, de E02 (`/contexte`) et de E08 (`/protocoles`) tels qu'ils existaient alors.
> Tous trois sont supprimés par D74.
- 29 nov. 2026 (suite) · **Menu ☰ et écran de téléphone** (D64), puis **suivi remis à
  jour** : le haut de ce fichier datait du 26 novembre. La liste « Ce qui reste à faire »
  vient d'une confrontation du PRD au code ; elle a fait ressortir les notifications
  (XI-04), absentes des listes précédentes.
  · **Prochaine étape : au choix de Nassim.** Proposition : l'essai de la vraie vidéo à
  240 images/s et les deux relectures manquantes.
- 29 nov. 2026 · **La fiche joueur à la façon de la capture 2.** L'en-tête porte
  maintenant le nom en gros et, sous lui, « Numéro 9 · Attaquant · Seniors R3 ». Le bloc
  d'identité est passé en deux colonnes (postes, pied fort, âge, né le, taille), suivi
  des postes en cartes.
  Et surtout le bloc **Profil mesuré** : une ligne par dimension que le club mesure
  (vitesse, puissance…), avec la mesure la plus récente, son unité et sa marge — et
  « non évalué » en gris pour les autres. C'est la réponse au radar RAP/TIR/PAS des
  captures : on reprend ses AXES, qui sont les dimensions choisies par le club, mais pas
  sa façon de les tracer. Un radar dessinerait un creux là où il n'y a pas de mesure, et
  on lirait une faiblesse là où il n'y a qu'une absence.
  Huit tests sur le profil, dont celui qui compte : une dimension non mesurée reste une
  ligne, et une mesure ne disparaît pas parce que son test a quitté la bibliothèque.
  Trois accords de nombre corrigés au passage (« 1 jaunes »). 414 tests verts.
  · **Prochaine étape : ce qui reste des captures — les sous-onglets sur les écrans qui
  n'en ont pas encore, et la vue terrain sur la fiche.**
- 28 nov. 2026 (soir) · **Le calendrier passe en grille mensuelle** (capture 18).
  Onglets de mois, flèches, sept colonnes du lundi au dimanche, le score dans la case
  pour un match joué (vert, orange ou rouge selon le résultat), « D » ou « E » pour un
  match à venir, une pastille bleue pour une séance, le jour même entouré. En dessous,
  les rendez-vous du mois, avec les boutons de réponse du joueur.
  Deux adaptations au téléphone, volontaires : le score plutôt que le résultat en toutes
  lettres (une case fait moins de cinquante pixels), et les cases des mois voisins
  laissées vides — une case grisée se touche par erreur une fois sur trois au pouce.
  Ajouté « domicile ou extérieur » au modèle (migration `0008`, étendue) : `lieu` est du
  texte libre et « Stade municipal » ne dit pas si c'est le nôtre. La base refuse cette
  colonne sur une séance.
  Onze tests unitaires sur le calcul des mois — année bissextile, mois qui commence un
  dimanche, passage d'année — et trois parcours sur la grille. 406 tests verts,
  48 parcours verts.
  · **Prochaine étape : la fiche joueur à la façon de la capture 2.**
- 28 nov. 2026 · **La mise en page des captures devient la règle.** Nassim a envoyé 36
  captures d'EA FC (Carrière Manager) : c'est désormais le modèle de mise en page, et
  chaque information qu'on y voit doit se retrouver dans le bon module. Règle écrite
  dans `docs/specs/mise-en-page.md`, avec la correspondance capture → module et les
  deux endroits où nos règles l'emportent (pas de note globale, pas de radar, pas de
  logo tiers).
  Livré : un **en-tête à onglets** commun, une **vue terrain** qui place les joueurs par
  poste (effectif et composition de la feuille de match), les **postes en cartes** sur
  la fiche, la **taille** du joueur (migration `0008`), et surtout un **module
  Statistiques du club** — buteurs, passeurs, temps de jeu, cartons, et le bilan
  (joués, G, N, P, BP, BC, DB, points, matchs sans encaisser). Tout vient de la feuille
  de match, remplie depuis le palier 4b et que rien ne relisait.
  Vérifié en vrai sur la base : match créé, feuille remplie, score saisi, le bilan et le
  classement des buteurs tombent juste. 394 tests verts.
  · **Prochaine étape : Nassim joue la migration 0008** (dix lignes, déjà dans son
  presse-papier), puis on reprend module par module.
- 27 nov. 2026 · **Centre d'évaluation de bout en bout**, et les accueils définitifs.
  Migration `0007_evaluation.sql` complétée : gel des ateliers avec leur journée (D54),
  refus de deux ateliers qui se chevauchent, journal des accès aux vidéos, et
  `enregistrer_mesure()` qui écrit la mesure ET sa vidéo en une transaction, de façon
  idempotente pour le hors réseau (D55). La tentative qui compte est la meilleure des
  valides, **des deux côtés** — base et écran (D53). Couche métier `src/lib/evaluation/`
  (types, dépôt, actions, rapport, fiche, carte) et écrans **E08** (bibliothèque),
  **E09** (journée et ateliers), **E10/E11** (saisie terrain et duel), **E12**
  (rapport collectif + export CSV, rapport individuel sur la fiche), **E19** (carte
  partageable, XI-02), **E03** (accueil staff) et **E04** (accueil joueur).
  Deux vrais défauts trouvés en cours de route et fermés par un test qui les attrapera
  toujours : des colonnes qui n'existaient pas (D56). Message « base pas à jour » rendu
  exact : il nommait la migration 0002, jouée depuis un mois. Suite de tests rendue
  stable : plus qu'une seule inscription, qui patiente quand Supabase limite.
  310 tests verts (+36), 70 en attente des migrations 0005 et 0007.
  · **Prochaine étape : Nassim joue les migrations 0005, 0006 et 0007**
  (`docs/APPLIQUER-UNE-MIGRATION.md`), puis recette.
- 26 nov. 2026 (après-midi) · **Palier 2 codé en entier** : spec `docs/specs/palier-2.md`,
  migration `0002_club_et_roles.sql` (6 tables, RLS et politiques dans la même migration,
  7 fonctions `security definer`, journal d'audit par déclencheur), écrans E02
  (`/contexte`), création de club, E05 (`/club/parametres`) et invitation par lien
  (`/invitation/…`). Protection contre la redirection ouverte sur `/connexion?suite=`.
  Relecture `revue-securite` : elle a **joué la migration** sur un PostgreSQL 15 jetable
  et trouvé six défauts réels, tous corrigés puis revérifiés de la même façon
  (décisions D24 à D29). Puis relue par `verificateur` contre la spec : un défaut
  bloquant (le club actif pouvait être le mauvais après la création d'un deuxième
  club) et huit écarts, tous corrigés — décisions D30 à D32.
  135 tests verts (+20), 54 en attente de la migration ; 21 parcours verts,
  8 en attente · **Prochaine étape : Nassim joue la migration**
  (`docs/APPLIQUER-UNE-MIGRATION.md`), puis recette du palier.
- 25 nov. 2026 · Dépôt git créé, dossier `.claude` en place, décisions D13 à D16,
  spec du Palier 0-1 rédigée · Prochaine étape : implémenter la spec.
- 26 nov. 2026 (nuit) · Maquette relue par le sous-agent `verificateur`. Trois défauts
  réels corrigés : le T-test affichait « ± 0,2 s » au lieu de son erreur type de 0,15 s
  (incertitude annoncée trop grande, et deux joueurs départagés alors qu'ils
  s'affichaient pareil) ; le tirage des données n'était pas reproductible malgré D21 ;
  les feuilles de match mettaient jusqu'à treize joueurs sur le terrain. Règle de rang
  refaite (D22), taux de présence acté (D23), validation ajoutée côté serveur, couche
  d'accès rendue étanche. 115 tests verts, 21 parcours verts.
- 26 nov. 2026 (nuit) · Maquette vivante construite en autonomie : données de
  démonstration (club fictif, 40 joueurs, 8 semaines d'activité, 2 journées
  d'évaluation), couche d'accès unique `src/lib/donnees/`, calculs de présence, séries,
  temps de jeu et rangs, écrans E06 et E07 avec modification des fiches. Décisions D19,
  D20, D21. Deux défauts trouvés et corrigés au passage : la marge d'erreur était
  arrondie vers le bas, et le taux de présence comptait les matchs. 105 tests verts,
  21 parcours verts. · Prochaine étape : réponse de Nassim aux questions de
  `docs/QUESTIONS-POUR-NASSIM.md`, puis spec du Palier 2.
- 25 nov. 2026 · `npm run adresse` ajoutée (donne l'adresse à ouvrir depuis un
  téléphone) après l'échec du premier essai iPhone : le Wi-Fi de la maison sépare
  l'ordinateur et le téléphone en deux réseaux. Piège documenté dans
  `COMMENT-DEMARRER.md`. · Reste à faire avant la recette : essai depuis l'iPhone et
  mesure d'une vraie vidéo au ralenti 240 images/s.
- 25 nov. 2026 · Base « dev » créée avec Nassim (projet `clubxi-dev`, Irlande,
  confirmation d'e-mail coupée, migration jouée). Les 15 tests de permissions et les
  4 parcours de compte tournent maintenant pour de vrai : 75 tests verts et 15
  parcours verts, plus rien en attente. · Prochaine étape : recette à la main.
- 25 nov. 2026 · Palier 0-1 implémenté. Projet Next.js 16 + TypeScript strict + Tailwind 4
  + ESLint + Prettier + Vitest + Playwright. Charte en jetons (`src/lib/charte.ts`),
  tous les textes dans `src/textes/fr.ts`, règle ESLint `clubxi/pas-de-texte-en-dur`
  (règle L1). Migration `0001_profiles.sql` avec RLS et déclencheur. Écrans E01,
  accueil provisoire, E17 prototype détente. `lib/metier` (détente, images, cadence,
  mise en forme), `lib/video/cadence.ts` (mp4box.js), `lib/supabase` (navigateur et
  serveur). 55 tests verts + 9 en attente de la base ; 10 parcours Playwright verts
  + 4 en attente. Décisions D17 et D18. · Prochaine étape : Nassim crée le projet
  Supabase « dev » (`docs/CREER-LA-BASE-SUPABASE.md`), puis recette du palier.
- 10 déc. 2026 · Nassim absent, plan validé · D102 à D106 : connexion unique, accès rapide
  de démo (Karim Amrani), registre des modules, module Autorisations et migration 0025
  (relue, rejouée en local, non jouée), ⓘ sur 51 indicateurs, onglet supporter
  « Matchs », tuile Déconnexion et touche Échap corrigées. Contrôle indépendant
  (`verificateur`) : aucun bloquant, 6 défauts corrigés. · Comptes de démo créés le soir
  même (parcours 5/5). · 0025 jouée par Nassim le soir même (droits 16/16, parcours 2/2). · Prochaine étape : essai sur téléphone.
- 10 déc. 2026 (soir) · Affichage iPhone 15 Pro : 31 écrans contrôlés à 393 × 659, onglets de
  l'Effectif sur une ligne, zones de toucher agrandies ; onglet Tactique sur ordinateur, panneau
  du rôle à droite du terrain ; un seul affichage, l'écran d'un iPhone 15 Pro (D107) : hors d'un
  vrai téléphone, tout s'ouvre dans `/apercu-iphone`, en ligne comme en développement.
  L'application sur tout l'écran (barres de Safari retirées). Barre latérale et barre de
  raccourcis retirées : le cercle XI seul, en bas au centre, ouvre les modules (D108).
  Accueil : plus de « Bonjour » ; la date, puis la météo sur 3 jours à la ville du club (D109),
  en bandeau arrondi. Sous la météo, le logo, le nom du club et le rôle ; logo du club déposé
  par le responsable dans la fiche du club (D110, migration 0026 jouée le 10 déc.).
