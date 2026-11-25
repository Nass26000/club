# CLUB XI — Plan et état d'avancement

Budget : ~11 h/semaine, ~150 h au total, du 30 novembre 2026 au 28 février 2027.
Chaque palier se termine par une recette validée par Nassim (`/recette-palier`).
Claude met ce fichier à jour à la fin de chaque session.

## Palier en cours
**Palier 0-1 — Cadrage et fondations** · Spec rédigée et validée le 25 novembre 2026.
Prochaine étape : nouvelle session, demander « implémente docs/specs/palier-0-1.md ».
Mode de travail : tout se voit et se corrige en local avant toute mise en ligne (D13).

## Paliers

### Paliers 0-1 · Cadrage et fondations · 30 nov. – 13 déc.
- [ ] Cadrage V2 approuvé
- [ ] Liste des tests signée par les trois éducateurs
- [ ] Next.js en local (`npm run dev`) + projet Supabase « dev » hébergé, région UE — D13, D14
- [ ] Mise en ligne (Vercel, base « prod ») : reportée, au plus tard au Palier 4
- [ ] Charte (couleurs, polices) et fichier `src/textes/fr.ts` en place
- [ ] Connexion possible depuis un téléphone (même Wi-Fi, adresse IP de l'ordinateur)
- [ ] Prototype détente verticale en vidéo image par image, testé sur iPhone puis Android — D16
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
