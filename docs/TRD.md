# CLUB XI — TRD (exigences techniques) V1

Ce document dit **comment** construire ce que décrit `PRD.md`.
Les points marqués **À VALIDER** sont des propositions techniques à confirmer au
palier indiqué ; Claude les tranche avec Nassim et note la décision dans `DECISIONS.md`.

## 1. Architecture

```
Téléphone / ordinateur (navigateur, PWA)
   │  Next.js (App Router, TypeScript, Tailwind) — hébergé sur Vercel (région UE)
   │  Service worker : notifications web + file d'attente hors ligne
   ▼
Supabase (région UE)
   ├─ Auth (e-mail + lien magique / mot de passe)
   ├─ PostgreSQL + RLS (isolement des clubs garanti par la base)
   ├─ Storage : bucket `videos-mesure`, chemins `club/<club_id>/...`
   └─ Edge Functions : envoi des notifications web, e-mails
```

- Sources extérieures (D93, Actu football, côté serveur seulement) : le flux RSS officiel
  de L'Équipe (15 min en cache) et l'API football-data.org v4 (clé
  `FOOTBALL_DATA_API_KEY`, jamais `NEXT_PUBLIC_`, 10 min en cache, 8 appels au plus par
  affichage, plus aucun appel pendant une minute après une erreur ou un 429). Les photos
  des articles sont chargées chez L'Équipe : l'adresse IP du visiteur leur parvient (à
  inscrire au registre RGPD). La demande de matchs inclut la Ligue des champions (D94).
  « Mon équipe » (D94) : cookie `clubxi_equipe_foot` (identifiant entier seul, 1 an,
  `httpOnly`, `sameSite=lax`), rien dans la base. Code : `src/lib/football/`.
- Carte de la course à pied (D131, dans le téléphone du joueur) : les morceaux de carte
  sombres de MapTiler (Suisse, données OpenStreetMap), clé publique facultative
  `NEXT_PUBLIC_MAPTILER_CLE`, à limiter au domaine de CLUB XI dans leur console. MapTiler
  reçoit l'adresse IP du téléphone et le quartier affiché pendant la course, jamais le nom du
  joueur ni son tracé (à inscrire au registre RGPD, avec une phrase dans l'information aux
  joueurs, mineurs compris). Sans clé, aucune demande ne part. Le tracé reste dans le
  téléphone (`src/lib/quete/course/telephone.ts`).
- Météo de l'accueil (D109, côté serveur seulement) : Open-Meteo, sans clé. Deux demandes :
  le nom de la ville du club (géocodage, 7 jours en cache), puis ses coordonnées
  (prévisions sur 3 jours, 1 h en cache, 4 s au plus). Aucune donnée d'une personne,
  aucune adresse IP de visiteur. En cas de panne : « Météo indisponible », jamais une
  erreur. Code : `src/lib/meteo/`.
- Trois environnements séparés : **dev** (Next.js en local + projet Supabase « dev »
  hébergé en région UE, D14), **test** et **production**, créés au moment de la mise en
  ligne (D13). Jamais de données réelles hors production.
- Architecture prévue pour une installation séparée par pays (Algérie : hébergement
  à trancher, loi 18-07 modifiée par la loi 25-11). Aucune valeur « France » codée en dur
  hors configuration.
- Point d'entrée générique `mesures externes` prévu pour brancher plus tard caméras et
  capteurs (table `source` sur les tentatives : `video_telephone`, `saisie`, futur `capteur`).

## 2. Organisation du code

```
src/
  app/            routes Next.js (une route par écran E01–E19)
  components/     composants d'interface
  lib/supabase/   clients serveur et navigateur
  lib/metier/     calculs purs testables (rangs, détente, progrès, temps de jeu)
  lib/horsligne/  file d'attente IndexedDB et synchronisation
  textes/fr.ts    TOUS les textes de l'interface (règle L1)
supabase/
  migrations/     une migration SQL par changement de schéma
  seed.sql        données fictives (2 clubs) pour dev et tests
tests/
  unit/           Vitest — lib/metier
  rls/            Vitest — permissions et isolement, contre Supabase de test
  e2e/            Playwright — parcours écrans
```

Base de données de dev et de tests : projet Supabase « dev » hébergé (région UE), appelé
depuis le local. **Tranché par D14** : pas de Docker à installer. Les tests RLS tournent
contre ce projet et repartent de `seed.sql` (2 clubs fictifs) ; un projet « test » séparé
sera créé au moment de la mise en ligne (D13).

## 3. Modèle de données (17 tables, dont 2 conservées sans usage)

Règle : chaque table métier a `id uuid`, `club_id uuid not null`, `created_at`,
`updated_at`. Toutes les dates en UTC, affichées en heure de Paris.

| Table | Champs essentiels | Liens |
|---|---|---|
| `profiles` (Utilisateur) | nom, prénom, e-mail, date_naissance, abonnement_push (json) | auth.users |
| `clubs` | nom, pays, ville, logo_url | — |
| `saisons` | libelle, debut, fin, active (1 seule active par club) | club |
| `equipes` | nom, categorie (`seniors_r3`, `reserve`…) | club, saison |
| `adhesions` | user_id, role (`responsable`,`entraineur`,`joueur`), perimetre (`club`/`equipe`), equipe_id?, debut, fin | user, club, équipe |
| `joueurs` | user_id?, postes[], pied_fort, numero, consentements (json : donnees, partage_carte), representant_legal (si mineur) | user (facultatif), équipes via `joueurs_equipes` |
| `protocoles` | nom, version, dimension, materiel, consignes, nb_tentatives, unite, sens (`plus_haut`/`plus_bas`), methode (`video`,`saisie`), erreur_type, verrouille | — |
| `journees_eval` | date, lieu, conditions (météo, terrain), statut (`brouillon`,`en_cours`,`publiee`), type (`reference`,`retest`,`essai_blanc`) | ateliers, groupes |
| `ateliers` | journee_id, protocole_id, evaluateur_id, groupe (`gardiens_defenseurs`,`milieux`,`attaquants`) | journée, protocole |
| `tentatives` | atelier_id, joueur_id, adversaire_id?, valeur_brute, unite, horodatage, valide, source | atelier, joueur, vidéo |
| `videos_mesure` | tentative_id, chemin_fichier, fps_reel, image_depart, image_arrivee, marque_par | tentative |
| `evenements` | type (`seance` = « Entraînement » à l'écran, `match`), date, heure, lieu, objectif, bilan, annule_le, adversaire?, domicile?, score_pour?, score_contre? | équipe |
| `convocations` | **conservée en base, plus lue ni écrite par l'application (D74)** : reponse, motif, present, retard_min | événement, joueur |
| `feuille_match` | evenement_id, joueur_id, titulaire, minute_entree, minute_sortie, buts, passes_d, cartons_jaunes, carton_rouge | événement, joueur |
| `regles_selection` | **conservée en base, plus lue ni écrite par l'application (D74)** | équipe |
| `exercices` (D75, migration 0012) | cree_par (rempli par la base), titre, categorie, duree_min, joueurs_min, joueurs_max, intensite, objectif, deroulement, consignes, materiel, cree_le — **privée à son auteur** tant qu'il est staff du club ; pas de modification | club, auteur |
| `audit_log` | user_id, action, table, ligne_id, horodatage | — (lecture responsable seulement) |

Le **catalogue** d'exercices (D75) n'est pas en base : ce sont des textes,
`src/textes/exercices.ts`, livrés avec l'application.

L'enum des motifs d'absence reste en base avec `convocations` (D74), sans usage.

Calculé, jamais stocké (vues ou fonctions SQL) :
- `v_rangs` : rang par protocole + journée + équipe ; ex aequo si écart < erreur_type.
- `v_temps_jeu` : minutes cumulées par joueur.

Les vues `v_series_presence` et `v_taux_presence` (migration 0005) restent en base, plus
lues par l'application : la présence est supprimée par D74, sans migration.

## 4. Sécurité et RLS

- RLS activée sur **toutes** les tables. Aucune table sans politique.
- Fonctions d'aide `SECURITY DEFINER` : `est_membre(club_id)`, `a_role(club_id, role)`,
  `entraine_equipe(equipe_id)`, `est_le_joueur(joueur_id)`.
  Elles servent aux **écritures** et aux autres fonctions.
- **Lectures (D119, migration 0028)** : une politique SELECT compare une colonne de la ligne à une
  liste calculée une seule fois, `club_id in (select public.mes_clubs())`, `mes_equipes_…`,
  `mes_joueurs_…`, `mes_fiches`. Elle ne dépend jamais de la ligne en cours de création (`insert … returning`).
- Les politiques traduisent exactement la matrice de `PRD.md` §2.
- Résultats visibles par le joueur seulement si `journees_eval.statut = 'publiee'`.
- Storage : politique sur le chemin `club/<club_id>/` ; vidéo lisible par le staff du
  club et par le joueur concerné uniquement ; URL signées à courte durée.
- Clé `service_role` : uniquement côté serveur (Edge Functions), jamais dans le navigateur.
- Tests obligatoires (`tests/rls/`) avec 2 clubs fictifs : chaque ligne de la matrice
  testée en positif et en négatif. T03 : joueur A ne lit pas joueur B.

## 5. Hors ligne (EVAL-F03)

**À VALIDER au Palier 5.** Proposition :
- File d'attente locale en IndexedDB (bibliothèque Dexie) ; vidéos stockées localement
  jusqu'à l'envoi.
- Identifiants UUID générés sur le téléphone → l'envoi est idempotent (`upsert`) :
  renvoyer deux fois ne crée pas de doublon.
- Conflits rares par conception : un atelier n'a qu'un évaluateur. Règle : dernière
  écriture gagne pour les corrections, et chaque correction est tracée dans `audit_log`.
- Envoi des vidéos par téléversement reprenable (protocole TUS, pris en charge par
  Supabase Storage).
- Indicateur visible : « 3 éléments en attente d'envoi ».

## 6. Mesure par vidéo (XI-03) — risque technique n° 1

Principe : vidéo au ralenti (240 images/s si possible), l'entraîneur avance image par
image et marque départ et arrivée ; l'app calcule et garde la vidéo liée à la tentative.

- **Cadence réelle** : lue dans les métadonnées du fichier MP4/MOV (bibliothèque
  mp4box.js : échelle de temps et nombre d'images de la piste vidéo), jamais devinée.
  Attention : certains téléphones exportent le ralenti à 30 images/s de lecture ;
  il faut la cadence d'enregistrement. **À vérifier sur les téléphones des éducateurs.**
- Refus si cadence < 120 images/s pour sprint et détente.
- Navigation image par image : `requestVideoFrameCallback` + positionnement par
  `currentTime = (n + 0,5) / fps` ; afficher le numéro d'image courant.
- Sprint : `temps = (image_arrivee − image_depart) / fps`. Départ = premier mouvement
  du pied arrière ; arrivée = torse sur la ligne.
- Détente : `t = (image_atterrissage − image_decollage) / fps` ;
  `h = g·t² / 8` avec g = 9,81 m/s². Contrôle : t = 0,50 s → h ≈ 30,7 cm.
- Contrôle qualité : deux entraîneurs marquent les mêmes 10 vidéos ; écart attendu
  ≤ 2 images.
- **Prototype dès le Palier 1** (page isolée) testé sur iPhone et Android. S'il échoue,
  le protocole de preuve est menacé : on le sait tôt.

## 7. Notifications (XI-04)

- Web Push (clés VAPID) via service worker ; abonnement stocké dans `profiles`.
- iPhone : seulement si l'app est ajoutée à l'écran d'accueil (iOS 16.4+).
- E-mail en doublon (fournisseur : **À VALIDER au Palier 4**, ex. Resend).
- Objet des notifications depuis D74 (plus de convocation) : **À VALIDER** avec Nassim.

## 8. Qualité

- TypeScript strict, ESLint, Prettier.
- `npm run verify` = typecheck + lint + tests unitaires et RLS. Doit passer avant tout commit.
- Fonctions de calcul (`lib/metier`) : 100 % testées (formule détente, rangs, ex aequo,
  progrès/incertain, temps de jeu).
- Accessibilité : contraste ≥ 4,5:1 (déjà garanti par la charte), cibles tactiles ≥ 44 px.
- Sauvegardes : sauvegardes quotidiennes Supabase activées avant la mise en service.

## 9. RGPD (pilote France)

- Hébergement UE. Consentements enregistrés avec date.
- Données minimales, aucune donnée de santé (les motifs d'absence des anciennes
  convocations, conservées en base sans usage depuis D74, n'avaient aucun détail).
  **Exception D83** : le module Santé du joueur, `/sante` (D124 ; repas, poids, eau, sommeil : D122), au
  joueur seul, après son accord daté, effaçable ; fermé aux moins de 15 ans, effacé après
  12 mois et au départ du club (D84). **D122 : gardé dans le téléphone du joueur**
  (`localStorage`), rien dans la base ni chez l'hébergeur ; la base du suivi (0015) attend
  l'avis sur l'hébergement certifié santé (D70, question 27), puis un passage avec son accord.
  **D123** : seules les dates de l'accord photo (donné, retiré) et l'empreinte du texte lu vont
  dans la base (`sante_accords_photo`, 0029), comme preuve ; aucune donnée de santé, aucun droit
  direct, pas dans `audit_log` (le responsable le lit) ; effacées 12 mois après.
- **Exception D84 à « hébergement UE »** : avec un second accord du joueur, la photo d'un
  repas (réduite, sans position) part chez Anthropic, aux États-Unis, pour estimer les
  kcal ; elle n'est jamais gardée par l'application. Clé `ANTHROPIC_API_KEY` dans `.env.local`.
- **Classement, bouton « Actualiser depuis la FFF » (D125)** : seule l'adresse publique de la
  page de classement de la FFF et la consigne partent chez Anthropic ; Claude lit la page avec
  l'outil de lecture web d'Anthropic, limité à `epreuves.fff.fr`. Aucune donnée personnelle.
- Export des données personnelles par le joueur. Suppression sur demande.
- **Comptes supporter (D87)** : l'e-mail et le nom de personnes qui ne sont pas membres
  d'un club, la date de la case « J'ai 15 ans ou plus » et le club suivi (table
  `supporters`). Finalité : suivre l'espace d'un club publié. Le supporter supprime
  lui-même son compte (« Mon compte ») : compte, profil et ligne `supporters` partent
  aussitôt ; il reste une ligne du journal (`audit_log`, sans club : identifiant du
  compte et date), dont la durée de conservation est à fixer dans le registre des
  traitements (**à écrire** : il n'existe pas encore dans `docs/`). Un compte membre
  d'un club ne se supprime pas par là.
- **Shorts du club (D89)** : les vidéos du club, envoyées par le responsable, qui coche
  l'accord des personnes filmées (et des parents pour les mineurs), daté et journalisé ;
  stockage privé `shorts-club`, adresses signées d'une heure. Les « j'aime » (table
  `shorts_jaime` : qui a aimé quel Short) ne sortent jamais qu'en nombre ; ils partent
  avec le compte du supporter et avec le Short.
- **Page Shorts (D92, migration 0021)** : lecture par `shorts_de_mon_club(club)` (les
  membres du club, même non publié ; ses supporters s'il l'est) et `shorts_de_tous()`
  (les clubs publiés, pour qui `peut_voir_les_shorts()` : supporter, staff, joueur de 15
  ans et plus d'après sa fiche reliée). La vidéo (`peut_lire_short`) et le « j'aime »
  (`aimer_short`) suivent les mêmes règles, toujours sur un Short en ligne dans sa
  version vérifiée. Les « j'aime » des membres (de son club ou d'un autre) vont dans
  `shorts_jaime`, même règle : seul le nombre sort ; ils restent si le membre quitte son
  club et partent avec son compte. Visionnages non journalisés (D89, question 28).
- **Événements de comportement (D100, migration 0024)** : table `evenements_comportement`
  (absence non prévenue, comportement inadapté, carton ; date, description sans
  coordonnées, auteur), joueurs mineurs compris. Finalité : la vie du groupe et la
  discipline au club. Lue, ajoutée et effacée par le staff du joueur seulement, jamais
  par le joueur dans l'application. Conservée 12 mois (lecture filtrée, purge à chaque
  ajout dans le club) et effacée avec la fiche du joueur. Le journal garde qui, quel
  type, quelle date, jamais la description, 12 mois aussi. Lecture non journalisée,
  comme les notes D67. **Droit d'accès** : le joueur n'en a pas l'export dans
  l'application ; le responsable les lui communique sur demande (à écrire au registre).
