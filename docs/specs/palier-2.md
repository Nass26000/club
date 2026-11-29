# Spécification — Palier 2 · Club et rôles

> Rédigée le 26 novembre 2026. Nassim n'était pas devant l'ordinateur : il a demandé de
> passer au Palier 2 et d'approuver sans lui, en inventant les informations manquantes
> (le club pilote est toujours **À COMPLÉTER** dans le PRD). Les valeurs inventées sont
> listées au bas de ce document et sont toutes modifiables depuis l'interface.
>
> **Mise à jour du 29 novembre 2026 (D74)** : l'écran E02 de choix du club et du rôle est
> supprimé. Le club actif est celui rejoint le plus récemment, le rôle actif le plus élevé
> dans ce club (responsable > entraîneur > joueur). Les passages qui suivent sont corrigés
> en conséquence ; le récit des relectures, en bas, garde l'état d'alors.

## Objectif

Une personne crée un club, lui donne une saison et deux équipes, invite quelqu'un par
lien, et travaille dans le club rejoint le plus récemment, avec son rôle le plus élevé
(D74). À partir
de ce palier, **c'est la base de données qui décide qui voit quoi** : plus aucun écran
n'est protégé par l'affichage seul.

## Exigences couvertes

- **S-01 Compte et invitation**
  - Étant donné un lien d'invitation valide, quand une personne crée son compte avec,
    alors elle rejoint le club avec le rôle prévu par l'invitation.
  - Un lien déjà utilisé, révoqué ou périmé est refusé avec un message clair.
- **S-02 Structure** : club, équipes (seniors R3, réserve), saison — **une seule active
  par club**, garantie par la base et pas par l'écran.
- **S-03 Club et rôle actifs, pris automatiquement (D74)**
  - Étant donné une personne entraîneur dans le club A, puis joueuse dans le club B,
    quand elle se connecte, alors elle est dans le club B en joueuse et ne voit aucune
    donnée du club A.
- **E05 Paramètres du club** (responsable) : équipes, saison, invitations, rôles.
  Tous les champs modifiables depuis l'écran.
- **Matrice des permissions du PRD §2**, pour les trois lignes que ce palier peut tenir :
  | Action | Responsable | Entraîneur | Joueur |
  |---|---|---|---|
  | Gérer club, équipes, saison | Oui | Non | Non |
  | Inviter, attribuer des rôles | Oui | Non | Non |
  | Voir le journal d'audit | Oui | Non | Non |
- **T03, fondation** : un membre au rôle joueur ne lit que sa propre adhésion et son
  propre profil. La version complète de T03 (fiches joueurs) arrive au Palier 3, quand
  la table `joueurs` existera.
- **Isolement entre deux clubs** : vérifié par des tests automatiques qui montent eux-mêmes
  deux clubs et quatre comptes.
- **Journal d'audit** (PRD §3 transverse) : toute modification sensible de ce palier
  (club, saison, équipe, adhésion, invitation) écrit une ligne dans `audit_log`.
  Le journal des **accès** aux fiches et aux vidéos arrive avec elles (Paliers 3 et 5).
- **Règle L1** : tous les textes nouveaux dans `src/textes/fr.ts`.

## Hors périmètre de ce palier

Fiches joueurs, table `joueurs`, `joueurs_equipes` (Palier 3) · entraînements et
notifications (Palier 4 ; la présence prévue alors est supprimée par D74) · feuille de
match (Palier 4b) · protocoles, journées d'évaluation, vidéos (Palier 5) · accueils définitifs E03 et E04 : l'accueil reste
provisoire, enrichi du club actif · rôle parent, joueur mineur, consentement d'un
représentant légal (hors V1 pour le parent ; le mineur arrive avec la fiche joueur) ·
envoi d'e-mail d'invitation : le lien se copie et se partage à la main, l'e-mail
demande un fournisseur (Palier 4) · suppression d'un club · transfert de club ·
mise en ligne Vercel · la maquette `/effectif` et `/joueurs/…` reste inchangée et
toujours sur ses données fictives en mémoire (D19 à D21).

## Fichiers et interfaces concernés

### Migration SQL — `supabase/migrations/0002_club_et_roles.sql`

Une seule migration, qui crée les tables **et** leurs politiques (règle non négociable).

| Table | Champs | Notes |
|---|---|---|
| `clubs` | `id`, `nom`, `ville`, `pays`, `cree_le`, `modifie_le` | pas de `club_id` : c'est la racine |
| `saisons` | `id`, `club_id`, `libelle`, `debut`, `fin`, `active` | index unique partiel : une seule active par club |
| `equipes` | `id`, `club_id`, `saison_id`, `nom`, `categorie` | `categorie` ∈ `seniors_r3`, `reserve` |
| `adhesions` | `id`, `club_id`, `user_id`, `role`, `perimetre`, `equipe_id`, `debut`, `fin` | `role` ∈ `responsable`, `entraineur`, `joueur` |
| `invitations` | `id`, `club_id`, `jeton`, `role`, `perimetre`, `equipe_id`, `email`, `cree_par`, `cree_le`, `expire_le`, `utilisee_le`, `utilisee_par`, `revoquee_le` | jeton = uuid tiré par la base |
| `audit_log` | `id`, `club_id`, `user_id`, `action`, `table_cible`, `ligne_id`, `details`, `horodatage` | écrit par déclencheur, jamais par le navigateur |

Contraintes qui font le travail à la place de l'écran :

- une seule saison active par club (index unique partiel sur `active`) ;
- `perimetre = 'equipe'` ⟺ `equipe_id` renseigné ;
- un rôle `responsable` est toujours au périmètre `club` ;
- l'équipe d'une adhésion ou d'une invitation appartient au même club (clé étrangère
  composite `(club_id, equipe_id)`) ;
- une personne n'a pas deux fois le même rôle actif sur le même périmètre ;
- le dernier responsable d'un club reste responsable et sans date de fin (déclencheur,
  décision D25) ;
- un lien d'invitation est valable 14 jours par défaut, 60 au maximum ;
- supprimer une saison qui porte encore des équipes, ou une équipe qui porte encore le
  rôle de quelqu'un, est **refusé** : l'écran demande de détacher d'abord. Une cascade
  effacerait le rôle d'un entraîneur sans qu'il le sache.

### Fonctions d'aide — `SECURITY DEFINER`, `search_path` vide (TRD §4)

- `est_membre(club_id)` — adhésion active dans ce club.
- `a_role(club_id, role)` — adhésion active avec ce rôle.
- `entraine_equipe(equipe_id)` — entraîneur de cette équipe, ou entraîneur au périmètre club.
- `est_membre_du_club(club_id, personne)` — empêche un responsable d'enrôler un compte
  qui n'a rien demandé (décision D26).
- `est_staff_de_la_personne(personne)` — qui a le droit de lire son **nom** : le
  responsable pour tout son club, l'entraîneur pour ses équipes seulement (décision D29).
- Elles sont `security definer` parce que les politiques de `adhesions` les appellent :
  sans cela la lecture d'`adhesions` s'appellerait elle-même (récursion).
- Conséquence assumée, déjà rencontrée au Palier 0-1 : **pas de
  `force row level security`**, sinon les déclencheurs et ces fonctions seraient bloqués.

### Fonctions d'écriture — `SECURITY DEFINER`, seule porte d'entrée

- `creer_club(nom, ville, pays, avec_structure)` → crée le club, l'adhésion
  `responsable` de la personne connectée, et si demandé la saison en cours et les deux
  équipes. Atomique : impossible d'obtenir un club sans responsable.
- `lire_invitation(jeton)` → nom du club, rôle proposé, équipe, validité. Ne rend jamais
  rien d'autre : c'est la seule chose qu'une personne non encore membre peut voir.
- `rejoindre_club(jeton)` → vérifie le jeton (non périmé, non utilisé, non révoqué),
  crée l'adhésion, marque l'invitation utilisée, journalise. Idempotent : rejoindre deux
  fois ne crée pas deux adhésions.

Aucun droit d'écriture direct sur `invitations` pour la personne invitée : elle n'a
jamais le droit de lire la table, seulement d'appeler ces deux fonctions.

### Politiques RLS — traduction exacte de la matrice

| Table | Lecture | Écriture |
|---|---|---|
| `clubs` | membre du club | responsable (modification) ; création par `creer_club` seulement ; aucune suppression |
| `saisons` | membre du club | responsable |
| `equipes` | membre du club | responsable |
| `adhesions` | la sienne ; toutes celles du club si responsable ; celles de ses équipes si entraîneur | responsable, et seulement pour un membre déjà présent (D26) |
| `invitations` | responsable du club | responsable (création, et révocation **à sens unique**) |
| `audit_log` | responsable du club | personne : seuls les déclencheurs écrivent |
| `profiles` | sa propre ligne ; les membres qu'on encadre (D29) | sa propre ligne (palier 0-1) |

### Routes et écrans

- `src/app/club/nouveau/` → création d'un club. Formulaire **prérempli de valeurs
  fictives** (voir plus bas) et case « créer la saison et les deux équipes ».
- ~~`src/app/contexte/` → E02~~ : supprimé par D74 (plus d'écran de choix).
- `src/app/club/parametres/` → **E05**, responsable seulement : nom / ville / pays du
  club, saisons (créer, renommer, dates, activer), équipes (créer, renommer, catégorie,
  saison), membres et rôles (changer le rôle, l'équipe, mettre fin), invitations (créer
  un lien, le copier, le révoquer), et les 20 dernières lignes du journal d'audit.
- `src/app/invitation/[jeton]/` → **S-01** : nom du club et rôle proposé ; bouton
  « rejoindre » si connecté, renvoi vers E01 sinon, puis retour automatique sur le lien.
- `src/app/accueil/` → affiche le club et le rôle actifs, avec, pour un responsable, un
  lien vers E05. Reste l'accueil provisoire : E03 et E04 arrivent plus tard.

### Club et rôle actifs (D74)

Calculés à chaque requête depuis les adhésions actives : le club rejoint le plus
récemment, puis le rôle le plus élevé dans ce club (responsable > entraîneur > joueur).
Plus de choix à garder : la base refait de toute façon la vérification d'appartenance à
chaque requête. Une adhésion terminée ou commençant à une date future ne compte pas.

### Fichiers

- `src/lib/club/` : lecture des adhésions, club et rôle actifs, actions serveur.
- `src/textes/fr.ts` : textes de E05, invitation, création de club, erreurs.
- `src/lib/donnees/fictif.ts` : les valeurs fictives proposées par défaut (club, ville,
  saison, noms des deux équipes).

## Cas limites

- **Compte sans aucune adhésion** → l'accueil propose de créer un club ou d'ouvrir un
  lien d'invitation ; jamais d'écran vide sans issue.
- **Lien d'invitation périmé, révoqué ou déjà utilisé** → message en français qui dit
  lequel des trois, et propose de demander un nouveau lien.
- **Lien d'invitation ouvert sans être connecté** → E01, puis retour sur le lien après
  inscription ; l'invitation n'est pas consommée en passant.
- **Lien d'invitation ouvert par un membre déjà présent** → aucune adhésion en double ;
  l'écran le dit et renvoie vers l'accueil.
- **Jeton inexistant ou mal formé** → même message qu'un lien invalide, sans révéler si
  le jeton existe.
- **Deuxième saison activée** → la précédente est désactivée dans la même transaction ;
  jamais deux saisons actives, jamais zéro après une activation.
- **Dernier responsable qui se retire** → refusé par la base : un club sans responsable
  ne serait plus administrable par personne.
- **Équipe d'un autre club choisie dans un formulaire** → refusée par la clé étrangère
  composite, pas seulement par la liste déroulante.
- **Entraîneur qui ouvre E05** → renvoyé vers l'accueil ; et même en forçant l'adresse,
  la base refuse l'écriture.
- **Personne qui rejoint un club B après le club A** → elle passe dans le club B, et plus
  une seule donnée du club A à l'écran.
- **Base non configurée** (`.env.local` absent) → message déjà prévu au Palier 0-1,
  aucun écran blanc.
- **Migration 0002 pas encore jouée** → les écrans du palier disent clairement que la
  base n'est pas à jour, et les tests concernés se mettent en attente au lieu d'échouer
  (même principe que D18).

## Tests à écrire

### Unitaires (`tests/unit/`)
- Club et rôle actifs (D74) : club le plus récent, rôle le plus élevé, adhésion
  terminée ou future ignorée, aucune adhésion.
- Libellés des rôles, des périmètres et des catégories d'équipe (aucun identifiant
  technique à l'écran).
- Valeurs fictives : club, saison et deux équipes cohérentes, dates dans le bon ordre.

### RLS, positif **et** négatif (`tests/rls/`)
Deux clubs montés par le test lui-même, quatre comptes : responsable A et entraîneur A
dans le club 1, responsable B dans le club 2, joueur J dans le club 1.

- `creer_club` donne bien une adhésion `responsable` à son auteur.
- Responsable A lit et modifie son club, ses saisons, ses équipes, ses adhésions.
- **Isolement** : responsable A ne lit aucune ligne du club 2 (club, saison, équipe,
  adhésion, invitation, audit) et n'y écrit rien.
- Entraîneur A lit le club et les équipes, **ne** modifie **ni** club, **ni** saison,
  **ni** équipe, **ni** adhésion, et ne lit ni les invitations ni le journal d'audit.
- Joueur J ne lit que sa propre adhésion (fondation de T03).
- Visiteur non connecté : aucune ligne, aucune écriture, sur aucune des six tables.
- Invitations : `lire_invitation` marche sans être membre ; `rejoindre_club` crée
  l'adhésion une seule fois ; jeton révoqué, périmé, déjà utilisé et inconnu refusés ;
  un non-responsable ne crée pas d'invitation.
- Une seule saison active : activer la deuxième désactive la première.
- Le dernier responsable ne peut pas se retirer.
- Chaque modification sensible a écrit une ligne dans `audit_log`, lisible par le
  responsable du club et par lui seul.

### Parcours (Playwright, `tests/e2e/`)
- Création de compte → aucune adhésion → création d'un club prérempli → accueil qui
  affiche le club actif.
- Responsable : renommer le club, créer une saison et l'activer, créer une équipe,
  changer sa catégorie.
- Créer une invitation, copier le lien, le rejoindre avec un second compte, vérifier le
  rôle obtenu.
- Deux clubs pour la même personne : après avoir rejoint le second, l'écran ne montre
  plus le premier club.
- Un entraîneur qui ouvre `/club/parametres` est renvoyé vers l'accueil.

## Vérification de bout en bout

Ce que Nassim fait lui-même pour valider la recette.

1. Jouer la migration `supabase/migrations/0002_club_et_roles.sql` dans l'éditeur SQL de
   Supabase (`docs/APPLIQUER-UNE-MIGRATION.md`), traduction automatique désactivée.
2. `npm test` : les tests de permissions du Palier 2 ne sont plus en attente et passent.
3. `npm run dev`, se connecter, créer le club : le formulaire est prérempli de valeurs
   fictives, qu'il remplace par les vraies quand il les aura.
4. Créer une deuxième saison, l'activer : la première se désactive toute seule.
5. Créer une invitation « entraîneur · seniors R3 », copier le lien, l'ouvrir dans une
   fenêtre de navigation privée, créer un deuxième compte avec : il arrive dans le club
   avec le bon rôle.
6. Avec ce deuxième compte, ouvrir `/club/parametres` à la main : renvoyé vers l'accueil.
7. Avec le compte responsable, ouvrir le journal d'audit en bas de E05 : les
   modifications des étapes 3 à 5 y sont, avec l'heure et l'auteur.
8. Essayer de retirer le dernier responsable : refusé, avec un message compréhensible.

## Valeurs fictives utilisées, à remplacer

Le club pilote est **À COMPLÉTER** dans le PRD (nom, ville, effectif). Pour ne pas
bloquer, le formulaire de création est prérempli avec :

| Champ | Valeur fictive |
|---|---|
| Nom du club | CLUB DÉMO |
| Ville | Villeneuve-sur-Exemple |
| Pays | France |
| Saison | Saison 2026-2027, du 1er juillet 2026 au 30 juin 2027, active |
| Équipe 1 | Seniors R3 (`seniors_r3`) |
| Équipe 2 | Réserve (`reserve`) |

Ce sont des propositions affichées dans un formulaire, pas des données écrites d'office :
rien n'est créé avant que quelqu'un clique. Les joueurs fictifs restent ceux de la
maquette (`src/lib/donnees/demo.ts`) : la table `joueurs` arrive au Palier 3.

## Ce que la relecture de sécurité a changé

La migration a été relue par le sous-agent `revue-securite`, qui l'a **jouée pour de
vrai** sur un PostgreSQL 15 jetable avec une imitation du socle Supabase, puis a joué une
cinquantaine de scénarios de permissions dessus. Aucune fuite de données, mais six défauts
réels, tous corrigés et vérifiés :

1. le dernier responsable pouvait se retirer en se donnant une date de fin : le garde-fou
   se comptait lui-même. Le club devenait inadministrable (D25) ;
2. un responsable pouvait enrôler d'office n'importe quel compte, puis lire son nom (D26) ;
3. supprimer une équipe effaçait en silence le rôle de son entraîneur ;
4. une invitation révoquée pouvait être ressuscitée en remettant `revoquee_le` à `null` ;
5. un lien d'invitation pouvait être créé valable cent ans ;
6. dans `rejoindre_club`, l'ordre des tests laissait un membre brûler le lien de
   quelqu'un d'autre, et affichait « déjà membre » là où le lien était épuisé.

Chacun a son test de non-régression dans `tests/rls/club.test.ts`.

## Ce que la vérification contre cette spec a changé

Le sous-agent `verificateur` a ensuite relu le code livré contre ce document et contre le
PRD. Un défaut bloquant et huit écarts, tous corrigés :

1. **bloquant** : `creer_club()` rend l'identifiant du club créé, et l'action l'ignorait.
   Au deuxième club, le club actif pouvait être le premier — on cliquait « Créer le
   club » et on tombait dans l'ancien ;
2. le rôle actif choisi dans E02 (écran supprimé depuis par D74) ne servait à rien : le
   droit se calculait sur le club (D30) ;
3. rejoindre un club renvoyait à l'accueil sans un mot, alors que cette spec demande que
   l'écran le dise. Les deux phrases prévues étaient du texte mort ;
4. un refus sur l'écran E02 (supprimé depuis par D74) affichait « réservé au
   responsable », ce qui était faux ;
5. trois suppressions (saison, équipe, adhésion) réussissaient en silence quand la RLS
   écartait la ligne : PostgREST ne rend pas d'erreur, il faut demander `.select()` ;
6. l'écran de création de club ne disait pas que la migration n'était pas jouée — et
   c'est l'état dans lequel il s'ouvre aujourd'hui ;
7. six cas annoncés dans « Tests à écrire » n'avaient pas de test ;
8. une adhésion commençant à une date future s'affichait comme club actif, alors que la
   base aurait refusé d'en lire quoi que ce soit ;
9. `docs/PLAN.md` annonçait un nombre de parcours verts qui n'était pas reproductible.

## Questions ouvertes

- Nom, ville et effectif réels du club pilote (question n° 2) : à saisir dans E05 dès
  qu'ils sont connus. Rien d'autre ne dépend d'eux.
- Un entraîneur doit-il voir les autres membres du **staff**, ou seulement ses joueurs ?
  Ce palier a retenu ses équipes seulement (D29) — l'option la plus stricte. Question 13.
- Supprimer son compte peut laisser un club sans responsable (D27). Il faut une issue
  avant la mise en service du 24 janvier. Question 14.
- Durée de conservation du journal d'audit (D28). Question 15.
- L'invitation par e-mail (plutôt que le lien copié à la main) demande un fournisseur
  d'envoi : prévu au Palier 4 avec les notifications.
