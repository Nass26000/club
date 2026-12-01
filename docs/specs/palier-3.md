# Spécification — Palier 3 · Joueurs

> Rédigée le 26 novembre 2026, dans la foulée du Palier 2. Décisions de cadrage qui
> s'appliquent ici : D19 (la maquette), D26 (on n'entre dans un club que par invitation),
> D29 (l'entraîneur voit ses équipes), D30 (le rôle actif décide de ce qu'on voit).

## Objectif

L'effectif du club existe pour de vrai. Un responsable saisit ses joueurs, les rattache à
leurs équipes, et chacun a une fiche. Un entraîneur ne voit que ses équipes ; un joueur ne
voit que sa propre fiche, et **aucune autre** — c'est le test T03 en entier, celui que le
Palier 2 n'avait que fondé. Chaque consultation d'une fiche laisse une trace.

## Exigences couvertes

- **M02-F01 à F04** : fiche joueur avec son identité, ses postes, son pied fort, son
  numéro, ses équipes ; création, modification, historique des modifications.
  - Critère : tous les champs d'une fiche se modifient depuis l'écran (règle « tous les
    champs modifiables »), et chaque modification laisse une ligne d'audit.
- **E06 — liste de l'effectif**, filtres par poste et par équipe, sur la vraie base.
- **E07 — fiche joueur**, sur la vraie base.
- **T07 « non évalué »**
  - Critère : étant donné un joueur sans test validé, alors sa fiche affiche
    « non évalué » **en gris**, jamais une note inventée. À ce palier, aucun joueur n'a
    de test validé : les protocoles arrivent au Palier 5. Tout l'effectif est donc
    « non évalué », et c'est l'état juste.
- **T03 en entier**
  - Critère : étant donné deux joueurs A et B du même club, quand A ouvre l'adresse de la
    fiche de B, alors la base ne lui rend rien — pas seulement l'écran.
- **Matrice des permissions du PRD §2**, les quatre lignes que ce palier peut tenir :
  | Action | Responsable | Entraîneur | Joueur |
  |---|---|---|---|
  | Créer / modifier fiches joueurs | Oui | Ses équipes | Non |
  | Voir fiches joueurs | Toutes | Ses équipes | La sienne |
  | Voir le journal d'audit | Oui | Non | Non |

  L'export de données (PRD §2) n'est **pas** de ce palier : il arrive avec les
  rapports d'évaluation (EVAL-F05, Palier 5). Rien n'exporte ici.
- **Journal d'audit des ACCÈS** (PRD §3, transverse) : ouvrir la fiche de quelqu'un
  d'autre écrit une ligne `acces` dans `audit_log`. C'est ce palier qui l'apporte ; le
  Palier 2 ne journalisait que les modifications.
- **RGPD (TRD §9)** : consentements enregistrés **avec leur date** — consentement au
  traitement des données, et consentement au partage de la carte de résultats (XI-02).
  Un joueur mineur porte en plus le nom et le contact de son représentant légal, et la
  date de son consentement.
- **Règle L1** : tous les textes nouveaux dans `src/textes/fr.ts`.

## Hors périmètre de ce palier

Entraînements (Palier 4 ; la présence prévue alors est supprimée par D74) · temps de
jeu et feuille de match
(Palier 4b) · protocoles, journées d'évaluation, tentatives, mesures, rangs, progression,
vidéos (Palier 5) · carte partageable XI-02 (après la semaine 0 ; ici on enregistre
seulement le consentement) · rôle parent (hors V1) · import d'un effectif depuis un
fichier · photo de joueur · accueils définitifs E03 et E04 · barre latérale et onglets du
bas de `DESIGN.md`.

**La fiche de ce palier montre donc l'identité, les équipes, les consentements et
« non évalué ».** Les résultats et le temps de jeu y entreront aux paliers suivants. La maquette reste consultable pour voir à quoi la fiche ressemblera une fois
tout en place.

## Fichiers et interfaces concernés

### Migration SQL — `supabase/migrations/0003_joueurs.sql`

| Table | Champs | Notes |
|---|---|---|
| `joueurs` | `id`, `club_id`, `user_id?`, `prenom`, `nom`, `date_naissance`, `postes[]`, `pied_fort`, `numero?`, `consentement_donnees_le?`, `consentement_partage_le?`, `representant_legal_nom?`, `representant_legal_contact?`, `consentement_representant_le?`, `cree_le`, `modifie_le` | `user_id` facultatif : un joueur existe avant d'avoir un compte |
| `joueurs_equipes` | `joueur_id`, `equipe_id`, `club_id`, `depuis`, `jusqu?` | un joueur peut jouer en seniors **et** en réserve |

Contraintes tenues par la base :

- `postes` : au moins un, au plus quatre, tous dans la liste fermée du PRD ;
- `pied_fort` dans `droit`, `gauche`, `les_deux` ; `numero` entre 1 et 99 ;
- `date_naissance` dans le passé et pas plus de 100 ans en arrière ;
- l'équipe d'un rattachement appartient **au même club** que le joueur (clé étrangère
  composite, comme au Palier 2) ;
- un joueur n'est pas rattaché deux fois à la même équipe en même temps ;
- un compte (`user_id`) n'est pas rattaché à deux fiches joueur dans le même club ;
- supprimer une équipe encore rattachée à un joueur est **refusé** : l'écran détache
  d'abord et le dit (même règle qu'au Palier 2).

### Fonctions d'aide — `SECURITY DEFINER`, `search_path` vide

- `voit_le_joueur(joueur_id)` — responsable du club, entraîneur d'une de ses équipes, ou
  le joueur lui-même.
- `modifie_le_joueur(joueur_id)` — responsable du club, ou entraîneur d'une de ses
  équipes. **Jamais le joueur** : la matrice dit « Non ».
- `journaliser_acces(table_cible, ligne_id)` — écrit une ligne `acces` dans `audit_log`.
  Elle vérifie elle-même que l'appelant a le droit de voir la ligne, sinon elle n'écrit
  rien : sans cela, elle deviendrait un moyen d'écrire dans le journal à volonté.

### Politiques RLS

| Table | Lecture | Écriture |
|---|---|---|
| `joueurs` | `voit_le_joueur()` | `modifie_le_joueur()` ; création par le responsable ou l'entraîneur, dans son club |
| `joueurs_equipes` | le joueur est visible | responsable, et entraîneur pour ses équipes |

### Routes et écrans

- `src/app/effectif/` → **E06** sur la vraie base : filtres par équipe et par poste,
  recherche par nom, compte, état « non évalué », bouton « Ajouter un joueur ».
- `src/app/joueurs/[id]/` → **E07** sur la vraie base : identité, équipes, consentements,
  « non évalué », modification de tous les champs, et — pour un responsable — les
  dernières lignes d'audit de cette fiche.
- ~~`src/app/joueurs/nouveau/` → création d'une fiche.~~ Retirée par D76 : on crée une fiche par la fenêtre de l'Effectif.
- Sur E07, pour le responsable seul, un bloc **« Compte du joueur »** : lier la fiche au
  compte d'un membre du club, ou l'en détacher. Sans lui, aucun joueur ne pourrait voir
  sa fiche, et T03 ne serait pas vérifiable (étape 5 de la recette).
- Sur E07, pour le **titulaire seul**, le consentement au partage de sa carte de
  résultats : lui seul peut le donner, et le retirer (D36).
- `src/app/demo/effectif/` et `src/app/demo/joueurs/[id]/` → **la maquette déménage là**,
  avec son bandeau orange. Elle garde le temps de jeu et les résultats (et, jusqu'à D74,
  la présence), que la vraie fiche n'a pas encore : elle sert de référence pour les
  paliers 4 et 5.

### Effectif de démonstration

L'écran d'un effectif **vide** propose, au responsable seulement, de le remplir avec les
**40 joueurs fictifs** de la maquette (22 en seniors R3, 18 en réserve) : noms inventés,
dates de naissance d'adultes, postes et pieds forts cohérents. Un bandeau orange le dit,
et le bouton ne s'affiche que tant que le club n'a aucun joueur.

Pourquoi c'est là : le vrai effectif du club pilote n'est pas connu (**À COMPLÉTER** dans
le PRD), et sans joueurs il n'y a rien à regarder. C'est une aide au développement,
assumée et notée en décision, pas une fonction du produit.

## Cas limites

- **Joueur sans compte** (`user_id` vide) : c'est le cas normal au début. Sa fiche existe,
  personne ne s'y connecte.
- **Joueur sans équipe** : autorisé — on saisit la fiche avant de décider de l'équipe.
  Il apparaît dans l'effectif sous « sans équipe », jamais perdu.
- **Joueur dans deux équipes** : autorisé, et les deux apparaissent sur la fiche.
- **Joueur mineur** : la fiche affiche en orange « consentement du représentant légal
  manquant » tant que le nom, le contact et la date ne sont pas renseignés. Rien n'est
  bloqué : le pilote est un club de seniors, et bloquer la saisie ne protégerait personne.
- **Deux joueurs avec le même numéro** : accepté par la base (deux équipes peuvent avoir
  chacune leur n° 10), mais la fiche et la liste le signalent en orange quand c'est dans
  la **même** équipe. Question ouverte.
- **Un joueur ouvre la fiche d'un autre** : la base ne rend rien, l'écran affiche
  « cette fiche n'existe pas » — jamais « vous n'avez pas le droit », qui révélerait
  qu'elle existe.
- **Un entraîneur ouvre la fiche d'un joueur d'une autre équipe** : pareil.
- **Fiche ouverte par son propre titulaire** : aucune ligne d'audit. On journalise les
  accès des AUTRES ; un joueur qui relit sa fiche n'a pas à remplir le journal.
- **La même personne rouvre la même fiche** : une seule ligne d'audit par tranche de
  dix minutes, sinon un rafraîchissement d'écran noierait le journal.
- **Migration 0003 pas encore jouée** : même traitement qu'au Palier 2 — bandeau orange,
  et les tests concernés se mettent en attente au lieu d'échouer.
- **Aucun club actif** : renvoi vers l'accueil (E02 supprimé par D74), avec le message
  qui dit pourquoi.

## Tests à écrire

### Unitaires
- Âge et statut mineur à partir d'une date de naissance et d'une date du jour, y compris
  le jour exact des 18 ans.
- Doublon de numéro détecté dans la même équipe, pas entre deux équipes.
- Consentements : un consentement absent, un consentement daté, et l'ordre d'affichage.
- Conversion du formulaire vers les champs de la base : postes multiples, numéro vide,
  date invalide — une valeur refusée laisse l'ancienne en place.

### RLS, positif **et** négatif
Deux clubs, et dans le club 1 : un responsable, deux entraîneurs d'équipes différentes,
deux joueurs rattachés chacun à une équipe.

- Responsable : lit et modifie tous les joueurs de son club, aucun de l'autre club.
- Entraîneur 1 : lit et modifie les joueurs de **son** équipe ; ne lit ni ne modifie ceux
  de l'équipe de l'entraîneur 2.
- **T03** : le joueur A lit sa fiche, et **rien** de celle de B — ni par identifiant, ni
  en listant la table, ni par `joueurs_equipes`.
- Un joueur ne modifie **pas** sa propre fiche (la matrice dit « Non »).
- Visiteur non connecté : aucune ligne, aucune écriture, sur les deux tables.
- Isolement : aucun joueur de l'autre club, en lecture comme en écriture ; impossible de
  rattacher un joueur à une équipe d'un autre club.
- `journaliser_acces` : écrit pour qui a le droit de voir, n'écrit **rien** pour les
  autres, et ne permet pas d'écrire une ligne d'audit choisie.
- Le journal des accès est lisible par le responsable, et par lui seul.

### Parcours (Playwright)
- Créer un joueur, le retrouver dans l'effectif, ouvrir sa fiche, modifier chaque champ.
- Filtrer par équipe et par poste ; rechercher par nom.
- Effectif vide → remplir avec les 40 joueurs fictifs → l'effectif les montre.
- La fiche d'un joueur sans test affiche « non évalué ».
- Un joueur connecté ne voit que sa fiche ; l'adresse de la fiche d'un autre donne
  « cette fiche n'existe pas ».
- La maquette répond toujours sur `/demo/effectif`.

## Vérification de bout en bout

1. Jouer `0003_joueurs.sql` dans l'éditeur SQL de Supabase (après `0002`).
2. `npm test` : les tests de permissions des paliers 2 **et** 3 passent.
3. `npm run dev`, se connecter, ouvrir l'effectif : il est vide, et propose de le remplir
   avec des joueurs fictifs. Accepter.
4. Ouvrir une fiche, modifier le numéro et les postes, enregistrer. Rouvrir : c'est gardé.
5. Créer une invitation « joueur », la rejoindre depuis une fenêtre privée, rattacher ce
   compte à une fiche, puis se connecter avec : il ne voit que la sienne. Taper l'adresse
   d'une autre fiche : « cette fiche n'existe pas ».
6. Avec le compte responsable, ouvrir le journal d'audit : la consultation de l'étape 5 y
   est, avec l'heure et l'auteur.
7. Remplacer les joueurs fictifs par les vrais, quand la liste du club sera connue.

## Questions ouvertes

- **Le numéro de maillot est-il unique dans le club, ou dans l'équipe ?** Ce palier ne
  bloque rien et signale seulement les doublons dans une même équipe.
- Un entraîneur peut-il **créer** une fiche, ou seulement modifier celles de ses équipes ?
  Ce palier dit : il peut créer, dans son club. À confirmer.
- Faut-il garder la trace des accès d'un entraîneur aux fiches de ses propres joueurs, ou
  seulement des accès « inhabituels » ? Ce palier garde tout, sauf l'accès à sa propre
  fiche.
- L'effectif réel du club pilote (question 12) : rien d'autre n'attend.
