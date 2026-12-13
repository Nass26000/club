# CLUB XI • Audit fonctionnel du code

13 décembre 2026 · Révision 38d5bce · Application web Next.js, React, TypeScript et Supabase

## Lecture rapide

La gestion sportive est le cœur le plus développé. Le staff peut constituer une équipe, préparer un match, consigner le temps de jeu, mesurer les joueurs et publier leurs résultats. Le joueur dispose de deux parcours distincts. XI Évolution présente ce que le club a observé. XI Quête organise le travail individuel. L'espace supporter agrège les contenus publiés et des données de football externes.

**Périmètre.** Inventaire des 38 fichiers de page, des deux gestionnaires de route, des 20 identifiants du registre, des actions serveur, des calculs métier, des 27 migrations SQL et des suites de tests. Une page peut contenir plusieurs fonctions. Plusieurs pages peuvent servir le même module. Les 42 déclarations de création de tables comprennent des structures historiques. Ces nombres ne mesurent donc pas un pourcentage d'avancement.

**Niveau de preuve.** « Implémenté » signifie que le parcours ou le calcul est présent dans le dépôt. Les indications « local », « conditionnel », « démo » et « historique » signalent les limites. Aucun constat sur le schéma effectivement déployé, les performances mobiles, les services tiers en ligne ou les autorisations réelles ne peut être déduit de cette seule revue.

## 1. Qui peut faire quoi

| Espace | Accès fonctionnel maximal observé | Limites |
|---|---|---|
| Responsable | Espace staff, paramètres, droits, gestion des Shorts, mise à jour du classement, désignation des évaluateurs | Aucun accès au suivi Santé privé des joueurs |
| Entraîneur | Effectif, tactique, statistiques, calendrier, entraînement, tests, labo, actualités, classement, consultation de Quête et Shorts | Selon les modules ouverts, les équipes et les affectations aux ateliers |
| Joueur | Accueil, calendrier et entraînements de son périmètre, classement, fiche, Évolution, Quête, Santé, Shorts | Fiche liée et publication requises pour certains résultats. Santé à partir de 15 ans |
| Supporter | Accueil du club, actus, matchs, classement, fiche du club, Shorts et compte | Connexion et entrée dans l’espace supporter, avec déclaration d’âge. Visibilité selon publication |
| Connecté sans club | Création de club, parcours d’invitation ou espace supporter selon le contexte | Aucun effectif accessible du seul fait de l’inscription |

Le contexte actif retient le club rejoint le plus récemment et le rôle le plus élevé détenu dans ce club. Aucun sélecteur manuel de club actif dans ce parcours (src/lib/club/contexte.ts). Le registre définit les accès possibles. La grille du responsable peut en fermer certains par rôle. L’accueil et le compte supporter ont des verrous. Le contrôle de page et les politiques de la base sont deux vérifications distinctes. Le validateur de club a une mission spécifique de contrôle de publication.

Repères • src/lib/modules/{registre,acces,depot}.ts · src/lib/club/session.ts · src/lib/supporter/garde.ts · migrations 0025 et 0027.

## 2. Parcours détaillés

### Compte, accueil et administration

- **Connexion et invitation.** Inscription par e-mail et mot de passe, connexion, prise en compte de la confirmation d'adresse, déconnexion, retour vers la destination demandée. Création et révocation d’invitations, acceptation par jeton et changement de compte lors de l’acceptation.
- **Accueil par rôle.** Redirection depuis la racine, raccourcis du menu circulaire XI, rendez-vous et alertes de travail, dont les joueurs jamais évalués. La météo utilise la ville du club et Open-Meteo pour les prévisions à trois jours. Manifeste web, aide iPhone et aperçu au format téléphone.
- **Club.** Création, modification des informations, logo, affiliation, stades, bureau, saisons et saison active, équipes, adhésions, rôles et fin d’adhésion. Demande de validation du club, décision, ouverture ou fermeture de son espace supporter et gestion des autorisations.
- **Traçabilité.** Le SQL prévoit un journal et un mécanisme d’effacement. Distinguer une fin d’adhésion, un archivage, une suppression de fiche et une suppression de compte supporter.

Repères • src/components/FormulaireAuthentification.tsx · src/lib/{club,accueil,meteo,supporter} · src/app/club · src/lib/navigation/menu.ts.

### Effectif et préparation tactique

- **Dossier joueur.** Créer, modifier, rattacher ou détacher d’une équipe, associer à un compte, ajouter ou retirer une photo. Identité, nationalité, numéro, postes, pied, mensurations, disponibilité, statut administratif et caractéristiques sportives. Consultation des résultats et gestion des accords de partage.
- **Appréciation du staff.** Notes datées par attribut, avec contrôles de bornes et historique. Les notes sur 99 sont distinctes des résultats de tests physiques. Aucune conversion automatique générale des mesures en note globale n’a été identifiée.
- **Composition.** Proposition automatique, reprise d’une feuille, déplacement et changement de formation, réconciliation des places et sauvegarde. Maximum de onze titulaires. Neuf schémas sont définis, du 4-3-3 au 5-4-1.
- **Tactique.** Style de construction, hauteur de bloc, rôles adaptés aux postes, objectifs et consignes. Présélections dont pressing haut, possession et contre-attaque. Gestion des consignes incompatibles, sauvegarde et suppression de tactiques.
- **Comportement.** Ajout et retrait de faits. Sur douze mois, une absence non prévenue vaut 2 points, un comportement inadapté 3, un jaune 1 et un rouge 3. Ce total est recalculé depuis le journal des faits. Vérifier en recette le traitement d’un carton également saisi sur la feuille.
- **Sortie du club.** Archivage ou aperçu des éléments concernés avant effacement définitif. La migration 0027 distingue les données de club des données personnelles Quête et Santé.

Repères • src/components/effectif · src/lib/effectif/{types,actions,composition,tactique}.ts · src/lib/joueurs · src/lib/comportement/score.ts.

### Calendrier, match et statistiques

- **Organisation.** Calendrier par équipe, création de séances et de matchs, date, heure, lieu, objectif, adversaire, compétition, domicile ou extérieur, bilan, score, annulation et rétablissement.
- **Feuille de match.** Titulaires, entrées et sorties, calcul des minutes, buts, passes décisives et cartons. Les statistiques sont recomptées à partir des feuilles. Un score final seul ne renseigne pas les performances individuelles.
- **Classements à distinguer.** Le tableau de compétition du club est saisi par le responsable. Les statistiques individuelles dépendent des feuilles. Les classements des compétitions professionnelles proviennent du service externe. Le classement interne de Quête obéit encore à d’autres règles.
- **Historique.** Le suivi des présences a été retiré de l’application. La migration 0005 conserve notamment des structures de convocation. Une absence enregistrée dans le journal comportemental ne rétablit pas ce parcours.

Repères • src/lib/evenements/{types,grille,feuille}.ts · src/lib/metier/temps-de-jeu.ts · src/lib/statistiques/depot.ts · src/app/classement/modifier/page.tsx.

### Entraînement collectif

Programme à venir et passé. Bibliothèque réservée au staff de 46 fiches prédéfinies dans huit catégories, de l’échauffement à la récupération, avec travail technique, tactique, physique, jeux réduits, finition et gardiens. Création et suppression d’exercices du club. Sélection adaptée au nombre de joueurs et à l’intensité, proposition de séance, remplacement ou retrait de parties.

**Limite locale.** Les exercices personnalisés ont un dépôt Supabase. L’assemblage de la séance et ses réglages utilisent le stockage du navigateur. Un autre entraîneur peut donc retrouver les exercices sans retrouver la séance préparée sur le premier téléphone. Aucun rattachement persistant de cet assemblage à un événement n’a été identifié.

Repères • src/textes/exercices.ts · src/lib/exercices/{selection,memoire,depot}.ts · src/components/entrainement.

### Tests, ateliers et mesures vidéo

1. **Définir un protocole.** Nom, dimension, unité, sens de la performance, méthode, version et erreur de mesure. Le staff peut créer une nouvelle version ou retirer un protocole.
2. **Lancer une mesure.** Le bouton « Mesurer » crée une journée avec un atelier pour tous les joueurs et un évaluateur désigné. L’ancien écran de création de journée redirige vers les tests. Les pages de détail gardent la gestion des ateliers et des groupes gardiens/défenseurs, milieux, attaquants ou tous.
3. **Saisir.** L’évaluateur enregistre des tentatives, y compris en duel, les corrige ou les retire avant publication. Sources proposées dans l’interface • saisie et vidéo téléphone. La valeur « capteur » existe dans les types sans option de saisie correspondante.
4. **Mesurer sur vidéo.** Le navigateur lit la cadence et l’image affichée. Le marquage demande au moins 120 images/s. Deux repères permettent de recalculer une durée ou une hauteur de détente. Le labo sert à travailler sur la détente. Le parcours de mesure transmet des métadonnées et un chemin. Aucun transfert du fichier vidéo de mesure vers le stockage n’a été identifié dans ce composant. La relecture depuis un autre appareil reste à vérifier.
5. **Publier.** Une publication porte sur la journée entière. Les résultats alimentent la fiche et XI Évolution. Rapport et CSV présentent les valeurs, unités, marges, rangs et progression. Deux résultats au moins sont requis pour classer. Les résultats publiés font l’objet de règles de gel en base.

**Conséquence pour une journée à trois coachs.** Le modèle permet plusieurs ateliers. Le raccourci de lancement crée un atelier unique. Pour valider le scénario collectif, tester explicitement l’accès à une même journée, trois affectations et une publication commune.

Repères • next.config.ts · src/lib/evaluation/{mesurer,actions,rapport,profil,types}.ts · src/components/MarquageVideo.tsx · migrations 0007 et 0027.

### XI Évolution, XI Quête et Santé

| Fonction | Ce que le joueur peut faire | Origine et limite |
|---|---|---|
| XI Évolution | Lire son profil, ses postes, évaluations, tendances, entraînements et statistiques | Données du club et résultats publiés. Le dépôt réel fournit maquette = null |
| Défis spéciaux et conseils IA d’Évolution | Explorer des exemples, récompenses et recommandations | Uniquement dans la démonstration via OngletPlus |
| XI Quête | Faire les tests d’entrée, obtenir une séance quotidienne, valider, prendre du repos, annuler une journée, refaire le test ou effacer son parcours | Moteur à règles, 100 exercices, 10 paliers, rangs, XP, séries et défis bonus. Pas de preuve vidéo automatique identifiée |
| Classement Quête | Comparer les points, la semaine, la série ou les validations, régler sa visibilité | Le staff consulte le classement. Sans accord de visibilité, rang et points restent affichés sans identité ni photo |
| Santé | Activer le suivi, renseigner taille, poids, pas et repas, consulter les courbes et effacer ses données | Onglet privé intégré à Quête. Fiche et âge requis. Saisie des pas, sans synchronisation native identifiée |
| Photo de repas | Autoriser l’analyse, transmettre une photo réduite et corriger l’estimation avant enregistrement | Conditionné à la configuration Anthropic et aux quotas. Le serveur relaie l’image au service externe. Le code prévoit la saisie manuelle sans clé |

Le générateur de quête utilise la date et l’état du joueur pour reproduire le programme du jour. Il enchaîne activation, explosif, force, centre, verrou et retour au calme. La progression sportive issue des évaluations reste distincte de l’accumulation de points.

Repères • src/lib/evolution/depot.ts · src/components/evolution/{EspaceJoueurVue,OngletPlus}.tsx · src/lib/quete/{generateur,regles,calculs,classement,operations}.ts · src/lib/sante/{types,actions,estimation}.ts.

### Supporters, actualités et Shorts

- **Abonnement au club.** Connexion obligatoire, choix et changement du club suivi, gestion et suppression du compte supporter. La préférence de suivi dépend du compte. Accueil, actualités, matchs à venir et résultats, classement, fiche club. Accord distinct pour l’affichage du nom du joueur.
- **Actus du club.** Les informations automatiques sur les matchs et le classement coexistent avec les articles rédigés par les entraîneurs et le responsable. Brouillon, publication, archivage et suppression. La migration 0022 rétablit l’écriture fermée en 0019.
- **Football externe.** Flux RSS de L’Équipe, matchs et classements via football-data.org, choix d’une équipe. Les codes configurés couvrent France, Angleterre, Espagne, Italie, Allemagne et Ligue des champions pour les classements. Un lien est prévu vers la Ligue Europa. Disponibilité effective des flux à contrôler.
- **Shorts.** Fil vertical, lecture, mention « J’aime », partage natif ou copie de lien. Gestion par le responsable, envoi, publication, changement de destination club ou tous, retrait. Limites de 60 secondes et 50 Mio. Stockage et liens signés. Un lien partagé demande une connexion. Aucun fil de commentaires identifié.

Repères • src/app/supporter · src/lib/football/{competitions,donnees}.ts · src/components/shorts/FilShorts.tsx · src/lib/shorts/{regles,depot,actions}.ts.

### Démonstration

Les pages /demo utilisent des exemples fictifs, avec certaines opérations en mémoire. L’accès rapide à des comptes de démonstration est un dispositif séparé, pour quatre profils. Son activation dépend de DEMO_LOGIN_ENABLED et de VERCEL_ENV. Vérifier la désactivation sur chaque hébergement, en particulier hors Vercel. Voir src/lib/comptes/demo.ts.

## 3. Écarts et priorités de recette

Les différences avec les idées initiales peuvent correspondre à des décisions ultérieures. Les traiter comme des arbitrages produit avant de rouvrir le développement.

| Priorité | Sujet | Vérification ou décision attendue |
|---|---|---|
| 1 | Isolation des données | Sur une base jetable, utiliser deux clubs et quatre profils. Fermer un module, vérifier menu, adresse directe et lecture en base. Vérifier que le staff ne lit jamais Santé |
| 1 | Fiabilité des chiffres | Saisir un match avec remplacement et carton puis vérifier feuille, statistiques, fiche, Évolution et comportement. Comparer les totaux de Quête SQL et TypeScript |
| 1 | Publication et effacement | Tester une journée multi-ateliers avec duel, correction, publication, export puis suppression d’un joueur fictif. Vérifier le sort du résultat adverse et des données privées |
| 2 | Partage des séances | Composer sur un téléphone, rouvrir sur un second. Décider si le programme détaillé doit être partagé et lié au calendrier |
| 2 | Supporters et Shorts | Arbitrer entre consultation libre envisagée initialement et compte obligatoire actuel, puis confirmer le maintien des réactions et du partage |
| 2 | Intégrations | Tester refus du consentement photo, absence de clé, panne météo et flux football indisponible. Contrôler la relecture vidéo depuis un autre appareil |
| 3 | Fonctions futures | Aucun parcours opérationnel identifié pour un coach IA tactique, une bibliothèque de philosophies d’entraîneurs, l’analyse live avec possession, xG et PPDA, le footing GPS ou la validation vidéo automatique des quêtes |

La géolocalisation est désactivée par la configuration HTTP actuelle de next.config.ts. Pour une future course GPS, il faudra traiter cette dépendance en plus du parcours mobile. L’intégration IA identifiée porte sur les photos de repas.

## 4. Contrôles effectués

| Contrôle local | Résultat |
|---|---|
| tsc --noEmit --incremental false | Succès |
| eslint src tests outils | Succès |
| vitest run --project unitaires | 1 034 réussites, 1 test ignoré sur 53 fichiers |
| Concordance des points | tests/unit/quete-concordance.test.ts ignoré faute de QUETE_CONCORDANCE_PSQL. Ce test compare 60 historiques sur PostgreSQL |
| Tests de permissions et navigateur | 22 fichiers de test RLS et 22 fichiers Playwright recensés, non exécutés. La suite RLS crée de vrais comptes sur le projet de développement |

Aucune compilation de production, recette sur appareil ni modification de données distantes effectuée. Cet audit décrit les fonctions et leurs limites observables dans le code. Il ne valide pas une mise en production.

## 5. Index des écrans et opérations

Les chemins ci-dessous sont relatifs au dépôt. Chaque page correspond à src/app suivi du chemin et de /page.tsx. Les crochets désignent une valeur dynamique. Les onglets comme Santé ne possèdent pas forcément une page distincte.


| Section | Adresses |
|---|---|
| accueil | `/accueil` |
| ateliers | `/ateliers/[id]` |
| calendrier | `/calendrier` |
| classement | `/classement/modifier` · `/classement` |
| club | `/club/actus` · `/club/autorisations` · `/club/nouveau` · `/club/parametres` · `/club/shorts` |
| connexion | `/connexion` |
| demo | `/demo/effectif` · `/demo/evolution` · `/demo/joueurs/[id]` · `/demo` · `/demo/quete` |
| effectif | `/effectif` |
| entrainement | `/entrainement/exercices/nouveau` · `/entrainement/exercices` · `/entrainement` |
| evaluations | `/evaluations/[id]` · `/evaluations/[id]/rapport` · `/evaluations/tests/nouveau` · `/evaluations/tests` |
| evenements | `/evenements/[id]/feuille` · `/evenements/[id]` · `/evenements/nouveau` |
| evolution | `/evolution` |
| invitation | `/invitation/[jeton]` |
| joueurs | `/joueurs/[id]` |
| labo | `/labo/video` |
| quete | `/quete` |
| shorts | `/shorts` |
| statistiques | `/statistiques` |
| supporter | `/supporter/[club]` · `/supporter/choisir` · `/supporter/compte` · `/supporter` |

**Autres routes** • `/apercu-iphone` · `/evaluations/[id]/rapport/csv`

### Actions serveur par domaine

Les noms de fonctions permettent de retrouver les traitements. Ce relevé des exports asynchrones des fichiers actions ne compte ni les lectures des dépôts ni les interactions purement locales.

- **src/lib/actus/actions.ts** — `enregistrerActu`, `gesteSurActu`
- **src/lib/classement/actions.ts** — `mettreAJourClassement`
- **src/lib/club/actions-logo.ts** — `envoyerLogo`, `enleverLogo`
- **src/lib/club/actions.ts** — `creerClub`, `enregistrerClub`, `enregistrerFicheClub`, `ajouterStade`, `supprimerStade`, `ajouterMembreBureau`, `supprimerMembreBureau`, `ajouterSaison`, `enregistrerSaison`, `activerSaison`, `supprimerSaison`, `ajouterEquipe`, `enregistrerEquipe`, `supprimerEquipe`, `enregistrerMembre`, `terminerAdhesion`, `creerInvitation`, `revoquerInvitation`, `rejoindre`, `changerDeComptePourInvitation`
- **src/lib/comportement/actions.ts** — `ajouterEvenementAction`, `effacerEvenementAction`
- **src/lib/comptes/actions-demo.ts** — `ouvrirSessionDemo`
- **src/lib/effectif/actions.ts** — `sauverComposition`, `sauverFiche`, `sauverRole`, `archiverJoueur`, `supprimerJoueurDefinitivement`, `apercuEffacement`, `sauverNotes`, `historiqueNotes`, `envoyerPhoto`, `enleverPhoto`, `sauverTactique`, `supprimerTactique`
- **src/lib/evaluation/actions.ts** — `enregistrerProtocole`, `creerLaVersionSuivante`, `noterErreurTypeMesuree`, `retirerProtocole`, `lancerUneMesure`, `publierUneMesure`, `annulerUneMesure`, `enregistrerJournee`, `changerLeStatut`, `retirerJournee`, `ajouterAtelier`, `designerEvaluateur`, `retirerAtelier`, `enregistrerLaMesure`, `corrigerLaMesure`, `retirerMesure`
- **src/lib/evenements/actions.ts** — `creerUnEvenement`, `enregistrerLeBilan`, `basculerAnnulation`, `enregistrerLaFeuille`
- **src/lib/exercices/actions.ts** — `creerUnExercice`, `supprimerUnExercice`
- **src/lib/football/actions.ts** — `choisirEquipeAction`
- **src/lib/joueurs/actions.ts** — `enregistrerFiche`, `rattacher`, `detacher`, `lierCompte`, `consentirAuPartage`, `remplirDemonstration`
- **src/lib/modules/actions.ts** — `basculerModule`
- **src/lib/quete/actions.ts** — `validerLaQuete`, `poserUnRepos`, `annulerUneJournee`, `commencerLaQuete`, `refaireLeTest`, `effacerMaQueteAction`, `changerMaVisibilite`
- **src/lib/sante/actions.ts** — `activerMaSante`, `changerMaTaille`, `ajouterUnRepas`, `supprimerUnRepas`, `enregistrerMonPoids`, `enregistrerMesPas`, `effacerMaSanteAction`, `changerMonAccordPhoto`, `estimerMesKcal`
- **src/lib/shorts/actions.ts** — `preparerShortAction`, `mettreEnLigneShortAction`, `retirerShortAction`, `deplacerShortAction`, `aimerShortAction`
- **src/lib/supporter/actions.ts** — `rejoindreEspaceSupporter`, `suivreClubAction`, `changerDeClub`, `supprimerMonCompte`, `basculerEspaceSupporter`, `demanderValidationClub`, `deciderClub`, `enregistrerAccordNomPublic`

### Historique des structures de données

Dans supabase/migrations, lire les fichiers dans cet ordre. Une migration ultérieure peut modifier les droits et traitements précédents.

- 0001_profiles.sql
- 0002_club_et_roles.sql
- 0003_joueurs.sql
- 0004_lecture_fiche.sql
- 0005_presence.sql
- 0006_feuille_match.sql
- 0007_evaluation.sql
- 0008_taille_joueur.sql
- 0009_photo_nationalite.sql
- 0010_effectif_refonte.sql
- 0011_tactiques.sql
- 0012_exercices.sql
- 0013_quete.sql
- 0014_quete_classement.sql
- 0015_sante.sql
- 0016_club_fff.sql
- 0017_espace_supporter.sql
- 0018_supporter_compte.sql
- 0019_actus_automatiques.sql
- 0020_shorts_du_club.sql
- 0021_shorts_pour_tous.sql
- 0022_actus_ecrites.sql
- 0023_shorts_destination.sql
- 0024_evenements_comportement.sql
- 0025_autorisations_modules.sql
- 0026_logo_du_club.sql
- 0027_effacement_validation_journal.sql
