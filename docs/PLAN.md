# CLUB XI — Plan et état d'avancement

Budget : ~11 h/semaine, ~150 h au total, du 30 novembre 2026 au 28 février 2027.
Chaque palier se termine par une recette validée par Nassim (`/recette-palier`).
Claude met ce fichier à jour à la fin de chaque session.

## Au réveil, Nassim : lis ceci d'abord

**Résumé de la nuit du 25 au 26 novembre 2026.** Travail fait en autonomie, sans
pouvoir te poser de question. Tout est commité, rien n'est poussé.

### Ce qui marche, et comment le voir

```
npm run dev
```

puis sur l'ordinateur : `http://localhost:3000`
(pour le téléphone : `npm run adresse` donne l'adresse et la marche à suivre)

| Écran | Adresse | État |
|---|---|---|
| Connexion / inscription (E01) | `/connexion` | **Vrai**, branché sur la base |
| Accueil provisoire | `/accueil` | **Vrai**, protégé |
| Mesure d'une détente (E17) | `/labo/video` | **Vrai** prototype |
| Liste de l'effectif (E06) | `/effectif` | **Maquette**, données fictives |
| Fiche joueur (E07) | `/joueurs/…` | **Maquette**, données fictives |

Captures dans `docs/maquettes/` si tu veux voir avant de lancer quoi que ce soit.

La maquette contient un club fictif « CLUB DÉMO », 22 joueurs en seniors R3 et 18 en
réserve, 8 semaines d'activité (16 séances et 6 matchs par équipe), 2 journées
d'évaluation sur 4 tests. Taux de présence, séries, temps de jeu et rangs sont
**calculés** à partir de cette activité, jamais saisis. Chaque champ d'une fiche joueur
se modifie depuis l'écran.

### Ce qu'il faut que tu saches

- **Le point 1 de ta consigne était déjà fait** : le Palier 0-1 a été réalisé plus tôt
  dans la soirée, avec toi, base Supabase comprise. Je ne l'ai pas refait.
- **E06 et E07 appartiennent aux paliers 3 à 5**, pas au palier en cours. Je les ai donc
  livrés en **maquette** : écrans réels, données fictives, aucune base, aucun rôle,
  aucune permission (décision D19). Un bandeau orange le dit sur chaque écran. C'était
  l'option la plus réversible : on peut tout jeter sans rien casser.
- **Rien n'est enregistré** dans la maquette : les modifications disparaissent au
  redémarrage du serveur (décision D21).

### Ce qui reste

- Les deux essais à la main du Palier 0-1 : ouverture depuis l'iPhone, et mesure d'une
  **vraie** vidéo au ralenti 240 images/s. Le risque n° 1 du projet n'est toujours pas levé.
- « Tous les champs modifiables » : fait pour les joueurs. Pas encore pour les équipes,
  les séances ni les feuilles de match.
- Décider de la suite : voir les questions ci-dessous.

### Tes questions

Elles sont dans **`docs/QUESTIONS-POUR-NASSIM.md`** (11 points). Deux comptent vraiment :

1. **La première** : cette maquette est-elle bien ce que tu attendais, ou voulais-tu la
   vraie fonction ? La réponse change l'ordre des paliers.
2. **La huitième** : le classement interne ne peut pas suivre la règle du PRD à la
   lettre — ce n'est pas un défaut de code, c'est mathématiquement impossible. J'ai pris
   la règle la plus explicable (décision D22), mais c'est à toi de trancher ce qu'un
   joueur doit lire.

---

## Palier en cours
**Palier 0-1 — Cadrage et fondations** · Spec implémentée et base « dev » en place
le 25 novembre 2026. Tout est automatiquement vérifié.
Prochaine étape pour Nassim : la recette à la main (`/recette-palier 0-1`) —
surtout l'essai depuis l'iPhone et une vraie vidéo au ralenti à 240 images/s.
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
- [ ] Club, équipes, saison, adhésions, invitations, contexte actif (E02, E05)
- [ ] RLS sur toutes les tables + journal d'audit
- [ ] T03 et isolement entre deux clubs : tests automatiques verts
- [ ] Recette validée

### Palier 3 · Joueurs · 28 déc. – 3 janv.
- [ ] M02-F01 à F04 (E06, E07)
- [ ] T07 « non évalué »
- [ ] Effectif seniors R3 et réserve saisi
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
- [ ] EVAL-F01 à F06 (E08 à E12), XI-03 (E17)
- [ ] T05 et T06
- [ ] Saisie complète réseau coupé puis synchronisée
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
