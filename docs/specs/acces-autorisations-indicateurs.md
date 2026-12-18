# Spec : connexion unique, Autorisations, ⓘ des indicateurs, simplifications

Demandé par Nassim le 10 déc. 2026, plan validé le même jour. Décisions D102 à D106.
Cette spec est la référence des agents qui construisent et du `verificateur`.

## Choix de Nassim (10 déc.)
- Le travail non commité du 7 déc. (accueil, connexion, menu, `apple.css`, `/demo`)
  est enregistré tel quel comme point de départ.
- `/demo/*` : **fermé** (`notFound()`) quand `DEMO_LOGIN_ENABLED` n'est pas `"true"`.
  `NavigationDemo` n'apparaît plus pour un compte connecté.
- Simplification acceptée parmi celles qui retirent : **espace supporter, Résultats et
  Calendrier fusionnés en un onglet « Matchs »** (id `matchs`). Refusées : retirer
  « Mot de passe oublié », fermer `/labo/video` aux visiteurs, regrouper Calendrier et
  Classement du joueur.
- Club de démo : effectif (Karim Amrani + une dizaine de coéquipiers) **et** 3 matchs
  joués avec score, 1 match et 1 entraînement à venir. **Remplacé par D118** : rempli
  comme le club pilote (30 joueurs, saison entière, tests).
- Par défaut (non contesté) : Autorisations = un onglet de Réglages (`/club/autorisations`
  reliée depuis Réglages, pas de tuile de plus dans le cercle XI) ; colonne Staff = les
  entraîneurs ; Admin = le responsable, toujours 100 % des modules ; Joueur de démo
  arrive sur `/evolution?onglet=profil`.

## Critères de recette
1. Une seule route de connexion dans le code (`src/app/connexion/page.tsx`).
2. E-mail + mot de passe marche comme avant (staff, joueur, supporter).
3. Les 4 boutons ouvrent le bon espace ; « Joueur » affiche la fiche de Karim Amrani.
4. Décocher un module le retire de l'espace concerné **et** bloque son adresse (404).
5. L'Admin voit toujours 100 % des modules.
6. Chaque indicateur a son ⓘ, qui marche, avec un texte clair.
7. `DEMO_LOGIN_ENABLED=false` (ou absent) : la zone d'accès rapide est absente du HTML.

## Bloc 1 : une seule page de connexion (D102)
- Seule `src/app/connexion/page.tsx` reste. `src/app/supporter/connexion/` est supprimé ;
  `next.config.ts` `redirects()` : `/supporter/connexion` → `/connexion?espace=supporter`
  (`permanent: false`, la chaîne de requête est conservée). Idem `/evaluations` et
  `/evaluations/nouvelle` → `/evaluations/tests` (fichiers supprimés).
- Inscription : e-mail et mot de passe inchangés ; un choix à 2 boutons « Je rejoins un
  club » / « Je suis supporter ». Supporter est choisi d'avance si `espace=supporter` ou
  si `suite` est une destination supporter (`/supporter…`, `/shorts…`). Supporter fait
  apparaître la case « 15 ans ou plus » puis `rpc("devenir_supporter")` comme avant
  (`FormulaireAuthentification` : la prop `espaceSupporter` devient un état).
- Après connexion : `destinationSure(suite)`, `/accueil` par défaut ; `/accueil` envoie
  déjà un compte seulement supporter vers `/supporter`.
- `?supprime=1` (compte supporter supprimé) s'affiche sur `/connexion`.
- Tous les liens vers l'ancienne page : déconnexion → `/connexion` partout
  (`BarreApplication`, `supporter/compte`) ; `src/lib/supporter/garde.ts` et
  `src/app/shorts/page.tsx` → `/connexion?espace=supporter&suite=…` ;
  `src/lib/supporter/actions.ts` → `/connexion?supprime=1` ; entrée retirée de
  `menu.ts` (`ECRANS_SUPPORTER_HORS_CLUB`) et lien `lien-supporter` retiré.
- `destination.ts` : ajouter `estDestinationSupporter(suite)`.

## Bloc 1 bis : accès rapide de démonstration (D105)
- `src/lib/demo/fixtures.json` (aucun secret) : comptes `demo-admin@clubxi-demo.fr`,
  `demo-coach@clubxi-demo.fr`, `demo-joueur@clubxi-demo.fr`,
  `demo-supporter@clubxi-demo.fr` ; club « XI Démo FC », ville fictive, numéro
  d'affiliation `999000001` (jamais 528941) ; Karim Amrani (né le 2003-04-12, milieu,
  pied droit, n° 10) et ~10 coéquipiers tirés des listes de `src/lib/donnees/demo.ts` ;
  3 matchs joués avec score, 1 match et 1 entraînement à venir (remplacés par D118 :
  `outils/demo/donnees.json`).
  Jamais `@clubxi-test.fr` ni un nom en `ESSAI` (le ménage des tests les effacerait).
- Variables serveur (jamais `NEXT_PUBLIC_`) : `DEMO_LOGIN_ENABLED` (seule la valeur
  exacte `"true"` active) et `DEMO_MOT_DE_PASSE` (commun aux 4 comptes, ≥ 16 signes,
  tiré au hasard). Verrou : refus si `VERCEL_ENV === "production"`. Noms (sans valeur)
  dans `.env.local.example`. Personne ne lit ni n'affiche `.env.local` : Nassim ajoute
  les variables par une commande fournie.
- `npm run demo:preparer` → `outils/demo/preparer.mjs` (JS, `@supabase/supabase-js`,
  clé publique seulement, `node --env-file-if-exists=.env.local`). Idempotent :
  refuse sans l'interrupteur, sans le mot de passe ou en production ; pour chaque compte
  `signInWithPassword` sinon `signUp` (attente et nouvel essai sur 429) ; admin : son
  club de démo retrouvé ou `creer_club`, numéro d'affiliation, publication supporter ;
  **arrêt si le compte admin est membre d'un autre club** ; coach : invitation
  entraineur périmètre club puis `rejoindre_club` ; joueur : invitation joueur, Karim
  créé s'il manque puis `rattacher_compte_au_joueur`, nom public accepté ; supporter :
  `devenir_supporter(true)` puis `suivre_club` ; matchs et entraînement. Il dit ce qui
  a été créé ou retrouvé, jamais le mot de passe.
- Clic : `src/lib/comptes/demo.ts` (pur : `accesRapideActif(env)`,
  `arriveeDuProfil(profil)`) et `src/lib/comptes/actions-demo.ts` (`"use server"`,
  `ouvrirSessionDemo(formData)`) : revérifie l'interrupteur, profil dans
  `{admin, coach, joueur, supporter}` seulement, jamais d'e-mail venu du navigateur,
  `clientServeur().auth.signInWithPassword`, `redirect` hors de tout try/catch.
- Arrivées : Admin et Coach → `/accueil` ; Joueur → `/evolution?onglet=profil` ;
  Supporter → `/supporter`.
- `src/components/AccesRapideDemo.tsx` : section « Accès rapide (démo) » sous le
  formulaire, 4 `<form action>` en grille 2×2, `useFormStatus` ; rendue seulement si
  `accesRapideActif()` ; boutons grisés avec « lancer `npm run demo:preparer` » si le
  mot de passe manque. Repère `data-test="acces-rapide"`.
- `README.md` (nouveau, renvoie à `COMMENT-DEMARRER.md`) : à quoi sert l'accès rapide,
  les 2 variables, la commande, les 4 comptes et leur arrivée, « jamais sur Vercel ni
  en production », comment l'éteindre, le risque du Wi-Fi (`next dev -H 0.0.0.0`),
  comment effacer le club de démo.

## Bloc 2 : Autorisations (D103 registre, D104 droits)
- Registre unique `src/lib/modules/registre.ts` (calcul pur) : `id`, clé de libellé,
  clé d'icône, préfixes de routes par espace (le plus long l'emporte), onglet supporter,
  `href` d'entrée par espace, `plafond` (colonnes permises par les règles et l'accès
  d'aujourd'hui), `parDefaut` (= plafond), `verrous` (cases grisées avec raison).
  Colonnes : `entraineur` (Staff), `joueur`, `supporter`. Le responsable voit tout.
- Navigation (`menu.ts` `entreesDuMenu(mode, fermes = [])` avec les **mêmes clés**
  `lien-<cle>`), raccourcis d'`AccueilVisuel`, `NavigationDemo`, onglets supporter
  (`supporter/page.tsx`, `supporter/[club]/page.tsx`), `SectionsStatistiques` et la
  grille : tous calculés depuis le registre. `src/components/IconeModule.tsx` = seule
  table id → pictogramme.
- La grille **ne peut que fermer**, dans la limite des règles : Santé jamais au staff
  (D83, D84) ; le staff ne voit de XI Quête que exercices et guide (D79) ; le supporter
  n'est jamais membre ; Shorts du club, Réglages, Autorisations : responsable seul.
- Lignes :

| Module | Staff | Joueur | Supporter |
|---|---|---|---|
| Accueil | 🔒 toujours | 🔒 toujours | 🔒 toujours |
| Effectif (+`/joueurs`) | ✓ | — | — |
| Statistiques | ✓ | — | — |
| Calendrier (+`/evenements`) | ✓ | ✓ | — |
| Classement | ✓ | ✓ | ✓ (onglet) |
| Matchs (résultats + calendrier) | — | — | ✓ (onglet) |
| Actus | ✓ | — | ✓ (onglet) |
| Fiche du club | — | — | ✓ (onglet club) |
| Entraînement | ✓ | ✓ | — |
| Évaluations (+`/ateliers`) | ✓ | — | — |
| XI Évolution | — | ✓ | — |
| XI Quête | ✓ | ✓ | — |
| Santé (onglet de Quête) | 🔒 jamais | ✓ | — |
| Labo vidéo | ✓ | — | — |
| Shorts (`/shorts`) | ✓ | ✓ | ✓ |
| Shorts du club, Réglages, Autorisations | 🔒 responsable seul | — | — |
| Mon compte supporter | — | — | 🔒 toujours |

  Le `plafond` doit être relevé sur l'accès réel d'aujourd'hui (inventaire rôle ×
  adresse) : un plafond plus étroit serait une régression.
- Migration `supabase/migrations/0025_autorisations_modules.sql` (non destructive,
  retour en arrière écrit en tête, ne dépend pas de 0015) : table `modules_fermes`
  (`id`, `club_id` non nul, `module` texte `^[a-z][a-z0-9-]{1,39}$`, `role` ∈
  `entraineur|joueur|supporter`, `ferme_par`, `ferme_le`, unique `(club_id, module,
  role)`) ; une ligne = une case décochée ; RLS lecture/insertion/suppression pour
  `a_role(club_id,'responsable')` seul, rien pour `anon` ; journalisée
  (`journaliser`). Fonctions `module_ouvert(p_club, p_module)` (vrai pour le
  responsable) et `mes_modules_fermes(p_club)` (pour un supporter : son club publié
  seulement). Recréer les fonctions `supporter_*` de 0018 avec le contrôle de l'onglet ;
  règles RLS `as restrictive` sur les tables propres à un seul module (`quete_profils`,
  `quete_tests`, `quete_journees`, `exercices`, `actualites`, `tactiques`). Relue par
  `revue-securite`, rejouée en local avant la base dev.
  Après la revue (10 déc.) : les règles lisent `module_ferme(p_club, p_module,
  p_colonne)`, la colonne qui DONNE le droit (Quête : Joueur ; exercices, tactiques,
  écriture des actus : Staff), pour qu'un entraîneur-joueur ne contourne rien par son
  autre rôle ; `enregistrer_tactique`, `supprimer_tactique` (MODULE_FERME) et
  `classement_quete` recréées avec le contrôle ; `supporter_club` vide ligue,
  district, couleurs et stades quand « Le club » est fermé ; la Quête fermée laisse
  le joueur effacer ses données et se retirer du classement (RGPD, D84), depuis
  `/evolution?onglet=profil`. Retour en arrière exact :
  `supabase/retours/0025_autorisations_modules.sql` (rejoue les fonctions d'avant
  PUIS efface la table).
- Serveur : `src/lib/modules/acces.ts` (`server-only`) : `lireAcces()` (`cache`,
  une fois par requête), `exigerModule(id)` (non connecté → `/connexion?suite=…` ;
  hors plafond ou fermé → `notFound()`), `exigerModuleAction(id)` (erreur
  `MODULE_FERME` ; échoue fermé si la base ne dit pas qui écrit ou ce qui est
  fermé), `exigerConnexion()`. Effacer ou se retirer (Quête, Santé) saute le garde
  du module, jamais « connecté » ni « joueur du club ». Appelé en tête de chaque `page.tsx` et
  `route.ts` d'un module et de chaque action exportée. Pas de garde dans les layouts
  (Next 16). Effet dès la navigation suivante.
- Écran `/club/autorisations` (responsable seul) : `GrilleAutorisations`, cases de
  44 px qui s'enregistrent seules (`useOptimistic`), cadenas + raison sur les cases
  grisées, note « Le responsable voit tous les modules ». Action
  `basculerModule(module, colonne, ouvert)` qui refuse ce que le registre interdit.

## Bloc 3 : simplifications (faites d'office, sans perte)
- Pages de pure redirection remplacées par `next.config.ts`.
- Listes de modules en double → registre. Tables `ICONES` en double → `IconeModule`.
- Contrôles « est-ce du staff ? » → `src/lib/club/roles.ts` `estStaff(role)`.
- `exigerCompteSupporter` fondu dans `exigerConnexion` / `exigerModule`.
- En-têtes de pages répétées (`personneConnectee`, `lireClubActif`, `basePasAJour`)
  remplacées par le garde. Déconnexion → `/connexion` partout.
- Textes et exports devenus inutiles retirés. La liste de tout ce qui est retiré ou
  fusionné est rendue à Nassim en fin de chantier.

## Bloc 4 : ⓘ des indicateurs (D106)
- `src/components/BulleInfo.tsx` (`"use client"`) + `src/components/KpiInfo.tsx`
  (`<KpiInfo id="stats.points" />`, `id` typé sur les clés de `textes.indicateurs`).
- Bouton ≥ 24 px de zone tactile, `aria-label` « En savoir plus : <nom> »,
  `aria-expanded`, `aria-controls` ; icône `InfoIcon` ajoutée à `Pictos.tsx`. Bulle
  `role="dialog"` non modale, focus à l'ouverture, Échap la ferme et rend le focus,
  clic dehors la ferme. `position: absolute` (pas `fixed` : `.appareil` porte un
  `transform`), pas d'API Popover (iOS 16). Hook `src/lib/interface/useFermeture.ts`.
  Style `.kpi-info` dans `globals.css`.
- Textes : `src/textes/indicateurs.ts`, importé par `fr.ts` sous `textes.indicateurs` ;
  chaque entrée `{ nom, texte }`, 1 à 3 phrases, ≤ 300 signes, français simple, jamais
  « sur 100 » ni « radar » ; la note sur 99 est « saisie par le staff » ; « incertain »
  = écart inférieur à 2 × l'erreur type.
- Indicateurs (un concept = un id) : `stats.joues`, `stats.gagnes`, `stats.nuls`,
  `stats.perdus`, `stats.butsPour`, `stats.butsContre`, `stats.difference`,
  `stats.points`, `stats.seriesSans`, `stats.buteurs`, `stats.passeurs`,
  `stats.tempsDeJeu`, `stats.cartons`, `stats.totalVu` ; `classement.tableau` (à côté du
  titre, pas dans le tableau) ; `effectif.noteGenerale`, `effectif.noteQualite`,
  `effectif.forme`, `effectif.moral`, `effectif.disponibilite`,
  `effectif.scoreComportement` ; `evaluation.mesure`, `evaluation.erreurType`,
  `evaluation.rang`, `evaluation.lecture`, `evaluation.mediane` ; `joueur.minutes`,
  `joueur.matchs`, `joueur.buts`, `joueur.passes`, `joueur.cartons`,
  `joueur.titularisations` ;
  `evolution.testsPasses`, `evolution.progres`, `evolution.incertains`,
  `evolution.journees`, `evolution.rangEquipe`, `evolution.courbe` ; `quete.rang`,
  `quete.palier`, `quete.serie`, `quete.xp`, `quete.classement`, `quete.avancement`,
  `quete.bonus`, `quete.decompte` (D126), `quete.statsXp`, `quete.statsValidees`,
  `quete.statsExercices`, `quete.statsBonus`, `quete.statsAxes` (D127) ; `course.duree`,
  `course.distance`, `course.allure`, `course.deplacement`, `course.denivele` (D131) ; `sante.kcalJour`,
  `sante.estimation`, `sante.poids`, `sante.imc`, `sante.eau`, `sante.sommeil` (D122), `sante.pouls` (D137) ; `labo.hauteur` ;
  `entrainement.intensite`, `entrainement.dureeTotale`.

## Tests attendus
- Unitaires : `connexion-unique.test.ts`, `acces-demo.test.ts`,
  `registre-modules.test.ts`, `gardes.test.ts` (chaque page et action d'un module
  appelle son garde), `indicateurs.test.ts` ; `menu.test.ts` mis à jour.
- Droits : `tests/rls/autorisations.test.ts` (seul le responsable écrit/lit ;
  isolement des clubs ; journal ; module fermé bloque la table ; supporter).
- Parcours : `demo-acces.spec.ts` (sauté sans interrupteur ou sans comptes),
  `autorisations.spec.ts`, `kpi-info.spec.ts` ; `supporter.spec.ts`, `acces.spec.ts`,
  `compte.spec.ts`, `menu.spec.ts` mis à jour.

## Inventaire des accès (10 déc. 2026)

Relevé avant tout changement, page par page, d'après le code de chaque `page.tsx`
et `route.ts` (renvois, `notFound`, contrôles de rôle), le menu
(`src/lib/navigation/menu.ts`) et les liens des écrans. Il fixe le `plafond` de
chaque module dans `src/lib/modules/registre.ts`. Ce qu'on voit DANS la page
reste décidé par la base (RLS) : « ouvre » ne veut pas dire « voit tout ».

Légende : **M** menu (cercle XI, ou icône Shorts en haut à droite) · **L** lien
dans un écran · **U** adresse tapée seulement, aucun lien n'y mène · **✗** renvoyé
ailleurs ou refusé · « Sans club » : connecté, sans club ni espace supporter (pas
une colonne de la grille, donné pour être complet).

| Adresse | Module du registre | Responsable | Entraîneur | Joueur | Supporter | Sans club |
|---|---|---|---|---|---|---|
| `/` | aucun (renvoi `/accueil`) | ✗ | ✗ | ✗ | ✗ | ✗ |
| `/accueil` | `accueil` | M | M | M | ✗ → `/supporter` | M |
| `/club/nouveau` | `creer-club` (hors grille) | U | U | U | U | M, L (accueil) |
| `/effectif` | `effectif` | M, L (accueil) | M, L | L¹ (retour de sa fiche ; RLS : sa carte seule) | ✗ | ✗ |
| `/joueurs/[id]` | `effectif` (staff), `evolution` (joueur) | L (effectif, stats, rapport, feuille) | L | L² (sa fiche seule) | ✗ | ✗ |
| `/statistiques` | `statistiques` | M, L (rangée) | M, L | U (RLS : sa ligne seule) | ✗ | ✗ |
| `/calendrier` | `calendrier` | L (rangée Statistiques, accueil) | L | M, L (accueil) | ✗ | ✗ |
| `/evenements/[id]` | `calendrier` | L | L | L (accueil, calendrier, entraînement, classement) | ✗ | ✗ |
| `/evenements/nouveau` | `calendrier` | L | L | L puis ✗ → `/entrainement` (bouton visible) | ✗ | ✗ |
| `/evenements/[id]/feuille` | `calendrier` | L | L (s'il encadre l'équipe) | ✗ → l'événement | ✗ | ✗ |
| `/classement` | `classement` | L (rangée Statistiques) | L | M | ✗ (son onglet) | ✗ |
| `/classement/modifier` | `classement` | L | U (message « réservé ») | U (même message) | ✗ | ✗ |
| `/club/actus` | `actus` | M | M | U (lecture seule) | ✗ (son onglet) | ✗ |
| `/entrainement` | `entrainement` | M, L | M, L | M, L | ✗ | ✗ |
| `/entrainement/exercices` (+ `/nouveau`) | `entrainement` | L (onglets) | L | ✗ → `/entrainement` | ✗ | ✗ |
| `/evaluations`, `/evaluations/nouvelle` | `evaluations` | pur renvoi → `/evaluations/tests` | idem | idem | ✗ | ✗ |
| `/evaluations/tests` (+ `/nouveau`) | `evaluations` | M, L (accueil) | M, L | ✗ → `/accueil` | ✗ | ✗ |
| `/evaluations/[id]` | `evaluations` | L | L | U | ✗ | ✗ |
| `/evaluations/[id]/rapport` (+ `/csv`) | `evaluations` | L | L | U (sous-titre individuel prévu, aucun lien) | ✗ | ✗ |
| `/ateliers/[id]` | `evaluations` | L | L | U | ✗ | ✗ |
| `/evolution` | `evolution` | U (« sans fiche ») | U | M, L (accueil) | ✗ | ✗ |
| `/quete` | `quete` | M (exercices et guide, D79) | M (idem) | M, L (accueil) | ✗ | ✗ |
| `/sante` (D124 ; `/quete?onglet=sante` y renvoie) | `sante` (module du joueur) | ✗ (404, D83) | ✗ (404) | M, L (accueil ; 15 ans et plus) | ✗ | ✗ |
| `/labo/video` | `labo` (espace staff seul) | M, L (atelier) | M, L | U | U | M |
| `/shorts` | `shorts` | M, L (Shorts du club) | M | M (onglet « Shorts » fermé avant 15 ans) | M | U (→ devenir supporter) |
| `/club/shorts` | `shorts-club` | M, L (Réglages) | ✗ → `/accueil` | ✗ | ✗ | ✗ |
| `/club/parametres` | `reglages` | M, L (tests) | ✗ → `/accueil` | ✗ | ✗ | ✗ |
| `/club/autorisations` | `autorisations` | à créer (onglet de Réglages) | — | — | — | — |
| `/supporter`, `/supporter/choisir` | `accueil` (supporter) | U³ | U³ | U³ | M, L | U (→ devenir supporter) |
| `/supporter/[club]?onglet=accueil` | `accueil` | U³ | U³ | U³ | M | ✗ |
| `…?onglet=actus` | `actus` | U³ | U³ | U³ | M | ✗ |
| `…?onglet=resultats` et `calendrier` | `matchs` (fusion du 10 déc.) | U³ | U³ | U³ | M | ✗ |
| `…?onglet=classement` | `classement` | U³ | U³ | U³ | M | ✗ |
| `…?onglet=club` | `fiche-club` | U³ | U³ | U³ | M | ✗ |
| `/supporter/compte` | `compte-supporter` | U³ | U³ | U³ | M | U |
| `/supporter/connexion` | aucun (supprimée, D102) | ✗ (connecté) | ✗ | ✗ | ✗ | ✗ |
| `/connexion` | aucun | ✗ (connecté → renvoyé) | ✗ | ✗ | ✗ | ✗ |
| `/invitation/[jeton]` | aucun | L (lien partagé) | L | L | L | L |
| `/demo`, `/demo/*` | aucun (fermé sans `DEMO_LOGIN_ENABLED`) | U | U | L⁴ | U | U |

Les visiteurs (non connectés) ouvrent `/connexion`, `/invitation/[jeton]`,
`/labo/video` (sans aucun contrôle) et `/demo/*` (D118 : `/demo` renvoie à `/connexion`) ; toute
autre adresse les renvoie vers la connexion.

### Constats et choix du registre
1. ² Le joueur ouvre **sa propre fiche** `/joueurs/<la sienne>` par trois liens :
   « Mes résultats » de l'accueil, « Détail des essais » d'Évolution, sa ligne du
   classement de la Quête. Dans l'espace joueur, `/joueurs` appartient donc au
   module `evolution` (pas à `effectif`, que la spec ferme au joueur) : fermer
   Évolution au joueur ferme aussi sa fiche.
2. ¹ Le joueur atteint `/effectif` **seulement** par le lien « retour à
   l'effectif » en tête de sa fiche, et n'y voit que sa propre carte (RLS). Le
   plafond d'Effectif reste au staff, comme le tableau de la spec ; **à faire par
   le chantier des pages** : ce lien de retour mène le joueur à `/evolution`
   (sinon il deviendrait un lien vers une page 404).
3. Accès par adresse tapée seulement, **exclus du plafond** (aucun lien n'y mène) :
   joueur → `/statistiques`, `/club/actus`, `/evaluations/[id]` (+ rapport, CSV),
   `/ateliers/[id]`, `/classement/modifier` ; entraîneur → `/evolution` ;
   membres d'un club → `/supporter/*` (³ : « devenir supporter », ou l'espace du
   club qu'ils suivent aussi en supporter) ; supporter → `/club/nouveau`.
   Le responsable garde `/evolution` par la règle de l'Admin.
4. `/labo/video` est publique (refusé de la fermer aux visiteurs, 10 déc.) : le
   registre ne la possède que dans l'espace staff. Joueur, supporter et visiteur
   gardent l'adresse ; **le garde de cette page ne doit pas exiger de connexion**.
5. ⁴ Le joueur qui n'a encore rien arrive sur `/demo/evolution` et `/demo/quete`
   par « Voir un exemple » (Évolution et Quête). `/demo` étant fermé sans
   l'interrupteur, **ces liens doivent disparaître quand l'accès démo est
   éteint** (chantier des pages).
6. Santé : le responsable ne la voit pas non plus. La règle D83 (« jamais au
   staff ») l'emporte sur « l'Admin voit tous les modules » ; c'est la seule
   exception (`moduleOuvert(sante, "admin")` est faux).
7. Si le responsable ferme Statistiques au staff en laissant Calendrier ou
   Classement ouverts, plus aucune entrée de menu n'y mène (D98) : **à trancher
   par le chantier du menu** (par exemple, montrer alors leurs propres entrées).
   De même, Calendrier fermé au joueur : les liens vers `/evenements/<id>` de
   l'accueil, de l'entraînement et du classement doivent se cacher.
8. Aucun rôle n'atteint aujourd'hui, par le menu ou un lien, un module que le
   tableau de la spec lui refuse, en dehors des points 1, 2 et 5 ci-dessus.
