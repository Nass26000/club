# Spécification — Paliers 0-1 · Cadrage et fondations

> Rédigée avec `/nouvelle-spec` le 25 novembre 2026. Une spec validée = une nouvelle
> session pour coder. Décisions de cadrage qui s'appliquent ici : D4, D6, D7, D13, D14,
> D15, D16.

## Objectif
Nassim crée un compte sur son ordinateur, se connecte, voit un accueil aux couleurs
CLUB XI entièrement en français, l'ouvre aussi depuis son iPhone sur le même Wi-Fi, et
mesure une détente verticale sur une vidéo au ralenti en avançant image par image.

## Exigences couvertes
- **S-01 Compte**, version minimale sans invitation (D15).
  - Critère : étant donné une adresse e-mail et un mot de passe de 8 caractères ou plus,
    quand la personne s'inscrit, alors elle est connectée immédiatement et son nom
    s'affiche sur l'accueil. Les invitations par lien arrivent au Palier 2.
- **Charte (DESIGN.md)**, *remplacée par le design system D113* : les 8 couleurs en jetons Tailwind, Montserrat Black Italique
  pour les titres, Inter pour le texte et les chiffres.
  - Critère : aucune couleur hors du tableau de DESIGN.md dans le code ; bouton vert =
    texte noir ; aucun violet ni magenta.
- **E01** connexion / inscription, avec l'aide « ajouter à l'écran d'accueil » pour iPhone.
- **Règle L1** : tous les textes de l'interface dans `src/textes/fr.ts`.
  - Critère : la vérification échoue si un texte français est écrit en dur dans un composant.
- **XI-03 (prototype seulement)**, risque technique n° 1, `TRD.md` §6 : lecture de la
  cadence réelle dans le fichier, avance image par image, calcul de la détente.
  - Critère : cadence lue dans le fichier et affichée, jamais devinée ; vidéo sous
    120 images/s refusée ; `t = 0,50 s` donne `h ≈ 30,7 cm`.

## Hors périmètre de ce palier
Clubs, équipes, saison, invitations, club et rôle actifs (E05 — Palier 2 ; E02
supprimé par D74) · fiches joueurs (Palier 3) · entraînements et notifications web
(Palier 4 : les notifications exigent une adresse HTTPS, donc la mise en ligne ; la
présence prévue alors est supprimée par D74) ·
feuille de match (Palier 4b) · journée d'évaluation, protocoles, saisie terrain,
rapports (Palier 5) · saisie hors ligne et file d'attente IndexedDB (Palier 5) ·
mise en ligne Vercel et bases « test » et « prod » (D13) · sprint 30 m dans le
prototype vidéo (détente d'abord, D16) · accueils définitifs E03 et E04 : ce palier
n'a qu'un accueil provisoire · maquettes écran par écran.

## Fichiers et interfaces concernés

### Initialisation du projet
- Next.js (App Router, dernière version stable), TypeScript en mode strict, Tailwind CSS,
  ESLint, Prettier, Vitest, Playwright. Node 25 et npm 11 sont déjà installés.
- `package.json` : `dev`, `build`, `typecheck`, `lint`, `test`, `test:e2e`,
  `verify` (= typecheck + lint + test).
- `tailwind.config.ts` : jetons `fond`, `carte`, `accent`, `texte`, `secondaire`, `cyan`,
  `incertain`, `erreur` (codes exacts de DESIGN.md).
- `.env.local.example` : les deux clés du projet Supabase « dev », sans valeur.
  Les vraies clés vont dans `.env.local`, jamais dans git (D14).
- Règle ESLint qui interdit le texte écrit en dur dans les composants (règle L1).

### Migrations SQL
- `supabase/migrations/0001_profiles.sql` :
  - table `profiles` : `id` (uuid, = `auth.users.id`), `nom`, `cree_le`.
  - **RLS activée dès cette migration** : chacun lit et modifie uniquement sa propre
    ligne ; un visiteur non connecté ne lit rien.
  - déclencheur qui crée la ligne `profiles` à l'inscription.
  - Pas de `club_id` ici : `profiles` est la table du compte, pas une table métier.
    La première table métier et son `club_id` arrivent au Palier 2.

### Routes et écrans
- `src/app/connexion/` → **E01** : inscription, connexion, mot de passe oublié (lien
  seulement), aide « ajouter à l'écran d'accueil » affichée sur iPhone.
- `src/app/accueil/` → accueil provisoire : nom de la personne, bouton de déconnexion,
  lien vers le laboratoire vidéo. Protégé : non connecté → renvoyé vers E01.
- `src/app/labo/video/` → **E17 prototype** : choisir un fichier vidéo, cadence affichée,
  boutons ◀ ▶ image par image, numéro d'image courant, marquer décollage et
  atterrissage, temps de vol et hauteur en centimètres.
- `src/app/manifest.ts` + icônes : nom CLUB XI, couleur de fond `#030B10` (D113).

### Fonctions `lib/metier` (calculs purs, testables)
- `hauteurDetente(tempsDeVolSecondes)` → mètres, `h = g·t²/8`, g = 9,81.
- `tempsDepuisImages(imageDebut, imageFin, cadence)` → secondes.
- `cadenceAcceptable(cadence, test)` → faux sous 120 images/s pour sprint et détente.
- `formaterMesure(valeur, unite, marge)` → `30,7 cm ± 0,5 cm` (virgule française).

### Autres
- `lib/video/cadence.ts` : lecture de la cadence d'enregistrement avec mp4box.js
  (échelle de temps et nombre d'images de la piste vidéo).
- `lib/supabase/` : client navigateur et client serveur.
- `src/textes/fr.ts` : tous les textes, y compris les messages d'erreur.

### Politiques RLS
Deux politiques sur `profiles` (lecture de sa ligne, modification de sa ligne). Aucune
autre table à ce palier, donc aucun isolement entre clubs à vérifier encore — il arrive
au Palier 2 avec les tests T03.

## Cas limites
- **Vidéo sans cadence lisible** → refus avec le message « cadence inconnue » ; jamais
  une valeur devinée (TRD §6).
- **Cadence sous 120 images/s** → refus qui affiche la cadence lue : « 30 images/s :
  trop lent pour mesurer une détente ».
- **Ralenti exporté à 30 images/s de lecture** (piège connu sur certains Android) : on
  utilise la cadence d'enregistrement ; si les deux valeurs diffèrent, les deux sont
  affichées.
- **Image d'arrivée avant ou égale à l'image de départ** → refus, jamais de temps
  négatif ni de hauteur nulle présentée comme un résultat.
- **Format vidéo que le navigateur ne lit pas** (HEVC de certains téléphones) → message
  clair qui dit quoi faire, pas d'écran blanc.
- **Avance image par image imprécise** : si le navigateur saute des images, le numéro
  d'image affiché le montre. C'est le point à surveiller du palier.
- **Adresse e-mail déjà utilisée**, **mot de passe sous 8 caractères** → message en
  français, jamais de message technique en anglais.
- **Pas de réseau** : la base est en ligne (D14), donc l'inscription et la connexion
  échouent proprement avec « pas de réseau », sans écran blanc.
- **Téléphone sur un autre réseau que l'ordinateur** → l'application n'est pas joignable.
  Expliqué dans la vérification ci-dessous, ce n'est pas un défaut.
- **iPhone sans l'app sur l'écran d'accueil** → E01 affiche l'aide. À ce palier c'est un
  texte seulement : les notifications arrivent au Palier 4.

## Tests à écrire
- **Unitaires** (`lib/metier`) :
  - `hauteurDetente(0,50)` = 0,307 m à 0,001 près ; `hauteurDetente(0)` = 0.
  - `tempsDepuisImages(0, 120, 240)` = 0,50 s ; même résultat à 120 images/s avec
    60 images d'écart.
  - image de fin ≤ image de début → erreur.
  - `cadenceAcceptable(30, "detente")` = faux ; `cadenceAcceptable(240, "detente")` = vrai.
  - `formaterMesure` : virgule française, unité et marge présentes.
- **Cadence** : lecture sur un fichier vidéo d'exemple rangé dans `tests/fixtures/`
  → la cadence trouvée est celle de l'enregistrement.
- **RLS, positif et négatif** (Vitest, contre le projet Supabase « dev ») :
  - A lit sa propre ligne `profiles` : autorisé.
  - A lit la ligne de B : refusé. A modifie la ligne de B : refusé.
  - visiteur non connecté : aucune ligne lue.
- **Parcours (Playwright)** :
  - inscription, puis accueil affiche le nom ; déconnexion ; reconnexion.
  - mot de passe faux → message d'erreur en français.
  - accueil sans être connecté → renvoi vers E01.
  - `/labo/video` avec le fichier d'exemple : cadence affichée, avance image par image,
    deux marques, hauteur affichée.
- **Règle L1** : `npm run lint` échoue si un texte français est écrit en dur dans un
  composant.

## Vérification de bout en bout
Ce que Nassim fait lui-même pour valider la recette.

1. Sur l'ordinateur : `npm run dev`, ouvrir `http://localhost:3000`, créer un compte
   avec son adresse. Il est connecté tout de suite, sans e-mail à cliquer (D15).
2. Regarder l'écran : fond noir profond, boutons vert citron à texte noir, titres en
   majuscules italiques, chiffres alignés. Aucun mot d'anglais. *(D113 : fond bleu nuit, titres blancs droits.)*
3. Se déconnecter, se reconnecter. Essayer un mauvais mot de passe : le message est en
   français et compréhensible.
4. Depuis son iPhone, sur le même Wi-Fi : ouvrir l'adresse `http://<adresse IP de
   l'ordinateur>:3000` (Claude la donne au lancement), se connecter avec le même compte.
   L'écran est lisible à une main, rien ne dépasse.
5. Filmer un saut au ralenti avec l'iPhone en 240 images/s, mettre le fichier sur
   l'ordinateur, l'ouvrir dans `/labo/video` : la cadence affichée est **240**, l'avance
   image par image ne saute pas, marquer le décollage et l'atterrissage donne un temps
   de vol et une hauteur en centimètres.
6. **Contrôle de bon sens** : un saut ordinaire doit donner entre 25 et 50 cm. Un chiffre
   absurde = palier non validé.
7. Ouvrir une vidéo normale (30 images/s) : elle doit être **refusée** avec un message
   clair.
8. Refaire l'étape 5 avec un téléphone Android de l'équipe. Si la cadence lue n'est pas
   celle de l'enregistrement, c'est noté comme risque et traité avant le Palier 5 — pas
   bloquant pour ce palier, mais à savoir tôt.

## Décisions prises pendant cette spec
- **D15** : inscription ouverte à toute adresse e-mail, confirmation d'adresse
  désactivée tant qu'on travaille en local.
- **D16** : le prototype vidéo mesure la détente verticale d'abord ; iPhone récent en
  téléphone de référence, Android vérifié ensuite.

## Questions ouvertes
- Marques et modèles exacts des téléphones Android des éducateurs : à vérifier avant le
  Palier 5 (piège du ralenti exporté à 30 images/s).
- Liste définitive des tests, signée par les trois éducateurs : bloque le Palier 5, pas
  celui-ci.
- Nom, ville et effectif du club pilote : bloque le Palier 2.
- Le projet Supabase « dev » doit être créé par Nassim sur supabase.com (région UE) :
  Claude le guide, mais ne peut pas créer le compte à sa place.
