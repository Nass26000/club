# CLUB XI — Plan et état d'avancement

Budget : ~11 h/semaine, ~150 h au total, du 30 novembre 2026 au 28 février 2027.
Chaque palier se termine par une recette validée par Nassim (`/recette-palier`).
Claude met ce fichier à jour à la fin de chaque session.

## Nassim : lis ceci d'abord

**Où on en est au 26 novembre 2026, fin d'après-midi.** La nuit du 25 au 26 a produit la
maquette de l'effectif et de la fiche joueur ; l'après-midi du 26, le **Palier 2** entier
(club, saison, équipes, rôles, invitations, journal d'audit). Tout est commité, rien n'est
poussé.

**Il y a une chose, et une seule, à faire de ton côté :** jouer la migration
`supabase/migrations/0002_club_et_roles.sql` dans l'éditeur SQL de Supabase. Cinq minutes,
marche à suivre dans **`docs/APPLIQUER-UNE-MIGRATION.md`** (et surtout : couper la
traduction automatique de Chrome avant de coller).

### Ce qui marche, et comment le voir

```
npm run dev
```

puis sur l'ordinateur : `http://localhost:3000`
(pour le téléphone : `npm run adresse` donne l'adresse et la marche à suivre)

| Écran | Adresse | État |
|---|---|---|
| Connexion / inscription (E01) | `/connexion` | **Vrai**, branché sur la base |
| Accueil provisoire | `/accueil` | **Vrai**, protégé, montre le club actif |
| Mes clubs et mon rôle actif (E02) | `/contexte` | **Vrai** · palier 2 |
| Créer un club | `/club/nouveau` | **Vrai** · palier 2, prérempli de valeurs fictives |
| Paramètres du club (E05) | `/club/parametres` | **Vrai** · palier 2, responsable seulement |
| Rejoindre par invitation (S-01) | `/invitation/…` | **Vrai** · palier 2 |
| Mesure d'une détente (E17) | `/labo/video` | **Vrai** prototype |
| Liste de l'effectif (E06) | `/effectif` | **Maquette**, données fictives |
| Fiche joueur (E07) | `/joueurs/…` | **Maquette**, données fictives |

> Les quatre écrans du **palier 2** ont besoin de la migration `0002_club_et_roles.sql`,
> qui n'est pas encore jouée. Avant cela, ils affichent en orange « la base de données
> n'est pas à jour ». Cinq minutes : `docs/APPLIQUER-UNE-MIGRATION.md`.

Captures dans `docs/maquettes/` si tu veux voir avant de lancer quoi que ce soit.

La maquette contient un club fictif « CLUB DÉMO », 22 joueurs en seniors R3 et 18 en
réserve, 8 semaines d'activité (16 séances et 6 matchs par équipe), 2 journées
d'évaluation sur 4 tests. Taux de présence, séries, temps de jeu et rangs sont
**calculés** à partir de cette activité, jamais saisis. Chaque champ d'une fiche joueur
se modifie depuis l'écran.

### Ce qu'il faut que tu saches

- **Le Palier 2 est vrai, pas une maquette** : club, saison, équipes, rôles et
  invitations vivent dans la base, et c'est la base qui décide qui voit quoi. Un
  entraîneur qui forcerait l'adresse des paramètres du club se ferait refuser par
  PostgreSQL, pas seulement par l'écran.
- **Le formulaire de création d'un club est prérempli de valeurs inventées**
  (« CLUB DÉMO », « Villeneuve-sur-Exemple ») parce que le nom et la ville du club pilote
  sont toujours **À COMPLÉTER** dans le PRD. Tu les remplaces à l'écran quand tu les as ;
  rien de fictif n'est écrit en base sans un clic de ta part.
- **E06 et E07 restent une maquette** (décision D19) : écrans réels, données fictives en
  mémoire, aucun rôle. Un bandeau orange le dit. Elles seront reprises sur la vraie base
  au Palier 3.
- **La migration a été vérifiée pour de vrai**, pas seulement relue : montée sur un
  PostgreSQL 15 jetable avec une imitation du socle Supabase, puis une cinquantaine de
  scénarios de permissions joués dessus. Six défauts trouvés, corrigés et vérifiés.

### Ce qui reste

- **Jouer la migration 0002** (toi, cinq minutes). Ensuite 52 tests de permissions et
  7 parcours de plus deviennent verts.
- Les deux essais à la main du Palier 0-1 : ouverture depuis l'iPhone, et mesure d'une
  **vraie** vidéo au ralenti 240 images/s. Le risque n° 1 du projet n'est toujours pas levé.
- « Tous les champs modifiables » : fait pour les joueurs (maquette) et pour le club, les
  saisons, les équipes et les rôles (vrai). Pas encore pour les séances ni les feuilles
  de match — elles n'existent pas avant les Paliers 4 et 4b.
- Trois décisions qui t'appartiennent : questions 12, 14 et 15.

### Tes questions

Elles sont dans **`docs/QUESTIONS-POUR-NASSIM.md`** (16 points). Quatre comptent vraiment :

1. **La huitième** : le classement interne ne peut pas suivre la règle du PRD à la
   lettre — ce n'est pas un défaut de code, c'est mathématiquement impossible. J'ai pris
   la règle la plus explicable (décision D22), mais c'est à toi de trancher ce qu'un
   joueur doit lire.
2. **La douzième** : le nom, la ville et l'effectif réels du club pilote. Tu les saisis
   toi-même dans l'écran des paramètres, à la place des valeurs inventées.
3. **La quatorzième** : supprimer son compte peut laisser un club sans responsable, donc
   inadministrable. À régler avant la mise en service du 24 janvier.
4. **La quinzième** : combien de temps garde-t-on le journal des modifications (RGPD).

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
| 24 janv. 2027 | mise en service au club | demande la présence et les notifications |
| 24 févr. 2027 | essai à blanc | donne l'erreur type de chaque test — sans elle, aucun « progrès » n'est affirmable le 3 mars |

## Où on en est — 29 novembre 2026

> **À lire en premier si tu reprends le projet.** Tout est commité sur `main`, rien en
> cours, la base « dev » est à jour.

### Ce qui est construit et vérifié

Ces modules tiennent de bout en bout, sur la vraie base :

| Module | Écrans | État |
|---|---|---|
| Comptes et clubs | E01, E02, E05, invitations | en service |
| Effectif et fiches | E06, E07 (+ vue terrain, profil mesuré) | en service |
| Présence | E13 (grille mensuelle), E14, E15, E16 | en service |
| Feuille de match | E18 (+ composition sur le terrain) | en service |
| Centre d'évaluation | E08 à E12, E17, E19 | en service |
| Statistiques du club | buteurs, passeurs, temps de jeu, cartons, bilan | en service |
| Accueils | E03 staff, E04 joueur | en service |

Depuis le 29 novembre (D64), la navigation entre modules est dans le **menu ☰** de la
barre du haut, et l'accueil ne porte plus de tuiles. Sur un ordinateur, l'application
s'affiche dans un **écran de téléphone**. **Pas essayé sur un vrai iPhone** : à vérifier
avec l'application ajoutée à l'écran d'accueil, que le ☰ ne passe pas sous l'heure.

**429 tests verts (`npm run verify`) et 56 parcours verts** au 29 novembre — les
parcours en trois passes, à cause de la limite d'inscriptions (voir plus bas). Les tests
de permissions tournent pour de vrai contre Supabase « dev ».

### L'état de la base

Les **huit migrations sont jouées** (`0001` à `0008`), la dernière le 28 novembre. Pour
le vérifier sans ouvrir Supabase : ouvre l'écran concerné. S'il dit « cette partie
attend une migration », elle manque ; s'il affiche ses données, elle est là. Interroger
l'API avec la clé publique ne sert à rien, on se heurte d'abord aux droits.

### Les deux règles qui se sont ajoutées en cours de route

1. **La mise en page des 36 captures d'EA FC est le modèle** (`docs/specs/mise-en-page.md`),
   et chaque information qu'on y voit doit se retrouver dans le bon module. Deux
   exceptions, écrites dans le document : pas de note globale, pas de radar, pas de logo
   tiers — les règles de `CLAUDE.md` l'emportent.
2. **Le joueur verra le classement nominatif de son équipe** (D63), pas seulement son
   rang. Décidé, pas encore fait : ça touche la règle de lecture dans la base, pas
   seulement un écran.

### Ce qui reste, dans l'ordre

1. **La recette à la main du Palier 0-1**, jamais faite : l'essai depuis l'iPhone (menu
   ☰ compris) et, surtout, **une vraie vidéo au ralenti à 240 images/s**. C'est le **risque n° 1 du
   projet** — tout le centre d'évaluation en dépend, et il n'a jamais été levé.
2. Le **classement nominatif** visible du joueur (D63).
3. Les **sous-onglets** sur les écrans qui ont encore un en-tête simple (effectif,
   présence, évaluations) — le composant existe déjà, `src/components/EnTeteModule.tsx`.
4. La **file d'attente hors ligne** (IndexedDB, TRD §5). La saisie est prête pour elle :
   identifiants générés côté téléphone, écritures idempotentes.
5. Le **téléversement des vidéos** vers le stockage. Le chemin est enregistré et borné au
   dossier du club ; le fichier ne monte pas encore.
6. Les **questions 14 à 23** de `docs/QUESTIONS-POUR-NASSIM.md`, en attente de réponse.

### Ce qui est incomplet sur la règle des 36 captures

- Le bandeau **« Remplaçants » et « Réservistes »** de la feuille de match (E18) n'est pas
  fait.
- La fiche joueur n'affiche pas le **nombre de matchs joués à chaque poste**, alors que
  `mise-en-page.md` l'annonce.
- L'**en-tête à onglets** n'est que sur les statistiques et le calendrier ; les autres
  écrans ont encore l'ancien en-tête (le point 3 ci-dessus n'en cite qu'une partie).
- Nassim a aussi demandé de **remplir les modules avec le plus d'informations possible
  trouvées sur le net**. **Ce n'est pas fait, et la question ne lui a jamais été posée.**
  À éclaircir avec lui d'abord : quelles informations, et comment les concilier avec
  l'interdiction des données réelles pendant le développement.
- Les **finances, les tactiques, le classement de la ligue** (seul le bilan du club est
  affiché), les notes, le radar, les logos, les photos et la nationalité ont été écartés
  par Claude (raisons dans `mise-en-page.md` et `docs/IDEES-HORS-PERIMETRE.md`, pour une
  partie d'entre eux). **Nassim ne l'a pas confirmé.**

### Les relectures qui manquent

`CLAUDE.md` les demande, et elles n'ont **pas** été faites :

- `revue-securite` sur la migration `0008` (jouée, vérifiée sur PostgreSQL, jamais
  relue) ;
- `verificateur` sur la mise en page, le calendrier en grille et la fiche joueur. (Le menu
  ☰, lui, a été relu.)

### Un piège des parcours navigateur

La suite complète (`npm run test:e2e`) crée plus de comptes que Supabase n'en accepte en
quelques minutes. Les derniers parcours échouent alors avec « Trop de tentatives » à
l'écran (voir `test-results/`) : attendre sept minutes et rejouer seulement ceux-là. Ne
pas la lancer juste après `npm run verify`.

### Trois pièges déjà payés, à ne pas repayer

- **Une écriture refusée par la RLS ne lève rien** : elle touche zéro ligne. Le dépôt
  traite ça comme un refus (D60) ; ne jamais annoncer « enregistré » sans vérifier.
- **Une politique SELECT ne doit jamais relire sa propre table** : un
  `insert … returning` se refuserait lui-même (D41).
- **Une règle de calcul écrite à deux endroits finit par diverger.** Le rang et la
  tentative retenue sont écrits à l'identique dans la base et dans `rapport.ts` (D53,
  D58), et c'est vérifié des deux côtés avec les mêmes chiffres.

Mode de travail : tout se voit et se corrige en local avant toute mise en ligne (D13).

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
- [x] Spécification écrite (S-01, S-02, S-03, E02, E05, T03, journal d'audit)
- [x] Migration `0002_club_et_roles.sql` : `clubs`, `saisons`, `equipes`, `adhesions`,
      `invitations`, `audit_log`, RLS et politiques dans la même migration
- [x] Club, équipes, saison, adhésions, invitations, contexte actif (E02, E05)
- [x] RLS sur toutes les tables + journal d'audit des modifications sensibles
- [x] Relue par `revue-securite`, qui l'a **jouée** sur un PostgreSQL 15 jetable :
      six défauts trouvés, corrigés et vérifiés (D25 à D29)
- [x] T03 (fondation) et isolement entre deux clubs : 54 tests de permissions écrits
- [x] Relue par `verificateur` contre la spec : un défaut bloquant et huit écarts,
      tous corrigés
- [ ] **Migration à jouer par Nassim** dans l'éditeur SQL de Supabase
      (`docs/APPLIQUER-UNE-MIGRATION.md`, 5 minutes). Tant que ce n'est pas fait, les
      54 tests de permissions et les 8 parcours du palier restent en attente.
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
      vérifiées sur un PostgreSQL jetable ; les tests contre la base « dev »
      s'exécuteront quand la migration sera jouée
- [x] Relue par `revue-securite` : **deux failles bloquantes** trouvées et reproduites,
      fermées puis revérifiées (D34 à D38)
- [x] Écran pour lier une fiche au compte d'un joueur (bloc « Compte du joueur »
      sur la fiche, réservé au responsable)
- [x] Parcours Playwright du palier, dont T03 de bout en bout
- [x] Relecture `verificateur` contre la spec : trois points bloquants et douze
      écarts, tous corrigés (décisions D39 et D40)
- [ ] **Migrations 0002 et 0003 à jouer par Nassim** (`docs/APPLIQUER-UNE-MIGRATION.md`)
- [ ] Effectif seniors R3 et réserve réel saisi *(question 12)*
- [ ] Recette validée

### Palier 4 · Présence et notifications · 4 janv. – 24 janv.
- [ ] M05-F01 à F03 (E13 à E16)
- [ ] XI-04 notifications web (iPhone + Android), XI-05 WhatsApp
- [ ] XI-06 séries, XI-07 règle de sélection
- [ ] Une séance réelle gérée de bout en bout
- [ ] Recette validée
- [ ] **Mise en service au club : 24 janvier** (consentements + présence réelle)

### Palier 4b · Feuille de match · 25 janv. – 31 janv.
- [ ] XI-08 sur un match réel ; temps de jeu visible sur la fiche
- [ ] Recette validée

### Palier 5 · Évaluation et vidéo · 1er févr. – 21 févr.
- [x] EVAL-F01 à F06 (E08 à E12), XI-03 — **codé en avance, le 27 nov. 2026**
- [x] XI-01 classement interne, XI-02 carte partageable (E19)
- [x] Accueils définitifs E03 (staff) et E04 (joueur)
- [ ] Migrations 0005, 0006 et 0007 jouées dans Supabase → **c'est l'étape de Nassim**
- [ ] Les 28 tests de permissions du module exécutés pour de vrai (ils attendent 0007)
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
