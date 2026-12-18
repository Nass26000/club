# CLUB XI — Instructions pour Claude

Application web responsive (téléphone d'abord) qui mesure l'effectif d'un club de foot,
organise ses évaluations, organise les entraînements et tient la feuille de match.
Pilote : un club de Régional 3 en France (une seule équipe, les Seniors R3 : D114). Semaine 0 : 3 mars 2027.

Le porteur du projet (Nassim) ne code pas. Explique tes choix en français simple,
montre les preuves (sortie des tests, captures), ne demande jamais de copier-coller du code :
écris directement dans les fichiers du projet.

## Où trouver l'information (lire AVANT d'agir, seulement le document utile)
- **Où on en est, et ce qui reste : `docs/PLAN.md`, section « Où on en est ».
  C'est le premier document à ouvrir, à chaque reprise du projet.**
- Produit, exigences et critères de recette : `docs/PRD.md`
- Architecture, base de données, RLS, hors ligne, vidéo : `docs/TRD.md`
- Charte graphique et écrans E01 à E19 : `docs/DESIGN.md`
- Mise en page des écrans, capture par capture : `docs/specs/mise-en-page.md`
- Décisions prises (D1, D2…) : `docs/DECISIONS.md`
- Spécifications des modules : `docs/specs/`
- Questions en attente de réponse de Nassim : `docs/QUESTIONS-POUR-NASSIM.md`
- Comment jouer une migration, et lesquelles sont jouées :
  `docs/APPLIQUER-UNE-MIGRATION.md`

## Stack
Next.js (App Router) + TypeScript strict + Tailwind CSS · Supabase (PostgreSQL, Auth,
Storage, RLS) en région UE · Vercel · Vitest (unitaires + RLS) · Playwright (parcours).

## Commandes
- `npm run dev` : lancer en local
- `npm run typecheck` / `npm run lint` / `npm test` / `npm run test:e2e`
- `npm run verify` : typecheck + lint + tests. DOIT passer avant de dire « terminé ».
- `npx supabase migration new <nom>` : toute modification de la base passe par une migration.

## Règles non négociables

« Non négociable » veut dire **non négociable sans Nassim**. Tu ne les laisses jamais
tomber de toi-même, et tu ne t'en sers jamais pour refuser ce qu'il demande. S'il veut
en changer une, dis en deux phrases ce que ça coûte, puis fais-le et écris la décision
(marche à suivre en tête de `docs/DECISIONS.md`).

- IMPORTANT : chaque table métier porte `club_id` et une politique RLS. Aucune donnée
  ne passe d'un club à l'autre. Les permissions sont vérifiées par le serveur (RLS),
  jamais par l'affichage seul.
  **Espace supporter (D86 à D89, D92), demandé par Nassim** : compte supporter obligatoire
  (e-mail et mot de passe, 15 ans et plus), qui n'est **jamais membre** du club (aucune
  adhésion) ; il suit un club publié par son responsable (qui doit porter son numéro
  d'affiliation) et lit par des fonctions aux colonnes listées, jamais une table du
  club ; rien n'est ouvert à `anon`. Contenu : matchs, classement, fiche publique ;
  onglet Actus (D88) : Actu club calculée à la volée depuis les matchs et le classement,
  plus les actus écrites par le staff (responsable, entraîneurs : D96, migration 0022) ; Actu football (D93) : 3 actus du flux officiel de L'Équipe
  (titre et photo affichée depuis leur serveur, jamais leur site lu ni copié),
  classements et journées des grands championnats par football-data.org (clé côté
  serveur seulement), « Mon équipe » du supporter retenue par son téléphone (D94, rien
  dans la base), Europa League et sites officiels en liens ; notifications à venir ; le nom d'un joueur seulement avec
  son propre accord, jamais avant 15 ans. Ni vidéos ni logos des grands championnats.
  **Shorts (D89, D92)** : vidéos du club publiées par le responsable seul (case d'accord
  des personnes filmées), sur leur page `/shorts`, ouverte par l'icône en haut à droite
  de tous les écrans ; J'aime (le nombre, jamais qui) et Partager seulement. Onglet
  « Club » : les membres du club et ses supporters ; onglet « Shorts » : les Shorts en
  ligne des clubs publiés, pour les supporters, le staff et les joueurs de 15 ans et plus.
  **Logo SOCIAL XI (D133)** : en haut de `/shorts`, à la place des pastilles ; l'onglet « Shorts »
  ne s'ouvre plus que par son adresse (lien partagé).
  **Extraits de matchs pros (D132, décidé par Nassim)** : acceptés dans l'onglet « Club »
  seulement, jamais dans « Shorts » ; droits télé à la charge du club.
  **Un Short va dans un seul des deux onglets (D99)**, choisi par le responsable en le
  publiant (rien coché d'avance), changeable ensuite ; journalisé (migration 0023).
  **Exception décidée par Nassim (D92)** : ces Shorts-là passent d'un club à l'autre, par
  fonctions aux colonnes listées seulement (vidéo, date, nombre de J'aime, nom du club).
- **« Qui es-tu ? » (D135, assouplit D34), demandé par Nassim** : un compte joueur sans fiche
  choisit lui-même sa fiche parmi les fiches libres de son club (`/qui-es-tu`), une seule fois,
  par `choisir_ma_fiche()` (0033, journalisé) ; le responsable peut délier.
- Règle de lecture rapide (D119) : une politique SELECT s'écrit `colonne in (select public.mes_…())`
  (0028), jamais avec une fonction appelée ligne par ligne, et sans jamais dépendre de la ligne en cours
  de création (`insert … returning`).
  Grosse table lue sans filtre, comme le journal (D136, 0034) : `club_id = any (array(select public.mes_…()))`,
  pour que l'index serve.
- Règle L1 : tout en français. Aucun travail sur l'arabe ni le RTL. Tous les textes de
  l'interface sont dans `src/textes/fr.ts`, jamais écrits en dur dans un composant.
- Aucune note globale, aucun score sur 100. On affiche la mesure brute + unité + marge
  d'erreur. Pas de test validé → état « non évalué » (gris).
  **Exception décidée par Nassim (D67), module Effectif seulement** : une note sur 99 par
  qualité et une note générale, **saisies** par le staff (datées, signées, historisées),
  jamais calculées depuis les mesures. Note générale : gestion d'équipe et pop-up sportive
  seulement, jamais dans la liste ni la fenêtre de modification.
  **Événements de comportement (D100), demandés par Nassim, module Effectif** : absences
  non prévenues, comportements inadaptés, cartons, au staff du joueur seul (jamais le
  joueur, journalisés, gardés 12 mois) ; un score comportemental = somme de points d'un
  barème affiché sur 12 mois, calculé à la volée, jamais sur 100, jamais un classement,
  seulement sur la carte du joueur et dans l'onglet (migration 0024).
  **Module XI Quête (D79, D80), demandé par Nassim** : XP, paliers et rangs E à S y
  comptent les jours de travail faits (jamais une note du joueur), recalculés à la volée ;
  le détail (journées, tests) est visible du joueur seul, ses totaux entrent dans le
  classement de son équipe et de son club, avec son nom et sa photo seulement s'il
  l'accepte ; les six axes en barres, jamais en radar. **Course à pied au GPS (D131)** :
  tracé et bilan gardés dans le téléphone du joueur seul (jamais la base ni le staff), sans
  calories ni cardio ; position ouverte seulement aux pages de la course (`geolocation=(self)`).
  **Module Santé du joueur (D83, D84, D122, D123, D124, D137), demandé par Nassim** : sa page `/sante`, entrée du menu après la Quête (D124) ; repas (kcal), poids, IMC,
  eau, sommeil (plus de pas) et pouls au doigt par la caméra et le flash (D137 : bpm ± marge ou « incertain », jamais l'image gardée) sont des données de santé, au joueur seul (jamais aux supporters),
  après son accord coché, effaçables ; jamais au staff ni au classement ; fermé aux moins de
  15 ans ; effacé après 12 mois et dès le départ du club ; **gardés dans le téléphone du joueur**
  (D122), la base viendra après l'avis sur l'hébergement, avec son accord ; la photo du repas
  n'est jamais gardée par l'application, et ne part chez Anthropic (kcal estimées, corrigées par
  le joueur, 8 par jour, compteur de la 0029) qu'avec un second accord, dont la date est gardée
  dans la base comme preuve (D123 : jamais lue par le club, ni dans `audit_log`) ; IMC brut, sans catégorie.
- Progrès déclaré seulement si l'écart dépasse 2 × l'erreur type du protocole, sinon
  « incertain » (orange). Jamais de comparaison entre deux versions d'un protocole.
- Rangs : calculés à la volée (vues SQL ou fonctions), jamais stockés. (La place d'une
  équipe dans sa poule, module Classement D85, est recopiée de la FFF : une donnée saisie ; ou
  relevée par Claude à la demande du responsable, bouton « Actualiser », D125, jamais en
  contournant le blocage du site de la FFF.)
- **Design system (D113, validé par Nassim : la référence ; remplace la palette de D4 et le style de D77)** : fond #030B10,
  accent #5AF502, bouton vert = texte noir, titres blancs ; violet pour les matchs et les vidéos,
  turquoise et magenta pour la lumière. Les couleurs sont dans `src/lib/charte.ts`, tout le style
  dans `src/app/design/` (`globals.css` assemble, sans aucune règle) : on réutilise ces briques,
  on n'écrit ni couleur ni ombre dans un écran. Aucun logo de ligue, compétition ou club tiers.
  Icônes façon Apple (Phosphor, importées seulement par `src/components/Pictos.tsx`, D90) ;
  un seul terrain, `src/components/Terrain.tsx`, 20 zones (4 × 5) ; cercle XI en bas au centre,
  seul menu de l'application (D81, D90) : voir `docs/DESIGN.md`, section Style.
- Mise en page : les 36 captures de `docs/specs/mise-en-page.md` sont le modèle, et
  chaque information qu'on y voit va dans le module qui lui revient. Les règles
  ci-dessus l'emportent quand elles se contredisent (pas de note, pas de radar).
- **Autorisations (D104)** : le responsable (Admin) voit tous les modules ; il peut fermer
  un module aux entraîneurs, joueurs ou supporters (`/club/autorisations`), jamais l'ouvrir
  au-delà des règles (Santé jamais au staff). Liste unique des modules :
  `src/lib/modules/registre.ts` (D103). Chaque page d'un module appelle `exigerModule`,
  chaque action `exigerModuleAction` (`src/lib/modules/acces.ts`), sauf les actions qui
  effacent ou retirent un accord (RGPD). Une seule page de connexion, `/connexion` (D102).
- **Accès rapide de démo (D105)** : comptes fictifs du club fictif « XI Démo FC », derrière
  `DEMO_LOGIN_ENABLED` (seul `"true"` l'allume, refusé en production) ; `/demo/*` fermé
  sinon. Jamais un vrai compte, jamais le club FCM. Voir `README.md`. La démo est la vraie
  application (D118) : aucun écran à part ; contenu dans `outils/demo/donnees.json`, sans aucun vrai joueur.
- **Effacement, validation, journal (D112, migration 0027)** : un joueur s'efface seulement par
  `effacer_joueur()` (tout d'un bloc, responsable seul) ; un club publie seulement une fois validé
  par un validateur (table `validateurs`, remplie par l'éditeur SQL seulement) ; journal gardé 12 mois.
- **Indicateurs (D106)** : chaque indicateur porte `<KpiInfo id="…"/>`, textes dans
  `src/textes/indicateurs.ts`.
- **Un seul affichage : l'écran d'un iPhone (D107), décidé par Nassim.** Sur un vrai
  téléphone, l'application telle quelle ; partout ailleurs (ordinateur, tablette, en ligne
  comme en développement), sur tout l'écran d'un iPhone 15 Pro (`/apercu-iphone`, renvoi par
  `src/proxy.ts`), sans moyen d'en sortir. Zones libres : `var(--zone-haut)` et
  `var(--zone-bas)`, jamais `env(safe-area-inset-*)` en direct. On conçoit et on vérifie à 393 × 852 seulement.
- Accès aux fiches, aux vidéos et modifications sensibles : journalisés (table `audit_log`).
  **Exception décidée par Nassim (D89, question 28, élargie par D92)** : le visionnage
  d'un Short n'est pas journalisé, quel que soit le compte ; l'envoi, la mise en ligne et
  le retrait le sont.
- **Données fictives (D117), demandées par Nassim** : dans le club FCM seulement, par
  `supabase/donnees/fcm-donnees-fictives.sql` (lignes `f1c71f00…`), effacées avant la semaine 0 par
  `fcm-donnees-fictives-effacer.sql`. Jamais de blessure, sanction, accord ni score inventés.
- Jamais de secret dans le code. Les clés sont dans `.env.local` (non versionné).
- Aucune fonction hors du périmètre de `docs/PRD.md`. Si une idée sort du périmètre,
  propose-la et note-la, ne la code pas.

## Méthode de travail
1. Lis `docs/PLAN.md`, section « Où on en est » : ce qui est construit, l'état de la
   base, ce qui reste, et les pièges déjà payés. Ensuite seulement, agis.
2. Pour toute tâche touchant plusieurs fichiers : mode plan d'abord, puis plan validé.
3. Écris les tests en même temps que le code (permissions et isolement des clubs en priorité).
4. Lance `npm run verify` et corrige jusqu'à ce que ça passe. Montre la sortie.
5. Pour toute modification de la base ou des droits : fais relire par le sous-agent
   `revue-securite`. En fin de tâche : sous-agent `verificateur` contre la spec du palier.
6. Mets à jour `docs/PLAN.md` (cases cochées, prochaine étape). Nouvelle décision →
   `docs/DECISIONS.md`.
7. Commit git avec un message clair en français.

## Pièges connus
- iPhone : les notifications web n'arrivent que si l'app est ajoutée à l'écran d'accueil
  (iOS 16.4 minimum). Écran d'aide prévu en E01.
- Vidéo au ralenti : la cadence réelle (images/s) doit être lue dans le fichier, pas devinée.
  Vidéo < 120 images/s refusée pour sprint et détente. Voir `docs/TRD.md` §6.
- Saisie terrain hors réseau : identifiants générés côté téléphone (UUID), écritures
  idempotentes. Voir `docs/TRD.md` §5.

## Compaction
Quand tu résumes la conversation, garde toujours : le palier en cours, la liste des
fichiers modifiés, les commandes de test et les décisions prises dans la session.
