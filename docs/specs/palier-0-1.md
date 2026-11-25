# Spécification — Paliers 0-1 · Cadrage et fondations (brouillon)

> Brouillon préparé à partir du cadrage. À compléter avec `/nouvelle-spec` avant de coder.

## Objectif
Nassim ouvre l'application sur son téléphone, crée un compte, se connecte, et voit un
écran d'accueil aux couleurs CLUB XI, entièrement en français. Un prototype de marquage
vidéo image par image fonctionne sur iPhone et Android.

## Exigences couvertes
- S-01 (création de compte par e-mail) — version minimale, sans invitation.
- Charte (DESIGN.md) : couleurs, polices, navigation de base.
- Règle L1 : `src/textes/fr.ts`.
- Prototype XI-03 (risque technique n° 1, TRD §6).

## Hors périmètre
Clubs, équipes, rôles, invitations (Palier 2). Toute autre fonctionnalité.

## Étapes
1. Initialiser Next.js + TypeScript strict + Tailwind + ESLint + Prettier + Vitest + Playwright.
2. Scripts `package.json` : `dev`, `build`, `typecheck`, `lint`, `test`, `test:e2e`, `verify`.
3. Créer les projets Supabase dev / test / prod (région UE) et Vercel ; `.env.local.example`.
4. Jetons de couleur Tailwind + polices Montserrat Black Italic et Inter.
5. E01 connexion/inscription (Supabase Auth) + aide « ajouter à l'écran d'accueil ».
6. Manifest PWA (nom, icône, couleur #050A09).
7. Page prototype `/labo/video` : choisir une vidéo, lire sa cadence réelle (mp4box.js),
   avancer image par image, marquer deux images, afficher le temps calculé et la hauteur
   de détente (`h = g·t²/8`).

## Tests
- Unitaire : formule détente (0,50 s → 30,7 cm ± 0,1), temps sprint à partir des images.
- Unitaire : lecture de la cadence sur un fichier d'exemple.
- Parcours : inscription puis connexion.

## Vérification de bout en bout
1. Sur iPhone et Android : ouvrir l'URL de test, créer un compte, se connecter.
2. Vérifier couleurs, polices, aucun texte en anglais.
3. Filmer un saut au ralenti, l'ouvrir dans `/labo/video` : la cadence affichée est la
   bonne (≈ 240) et l'on peut avancer image par image sans saut.

## Questions ouvertes
- Supabase local (Docker) ou projet « test » ?
- Quels téléphones exacts utilisent les éducateurs ?
