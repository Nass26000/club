# Jouer une migration dans la base « dev » (pour Nassim)

Cinq minutes. À refaire à chaque fois qu'un fichier nouveau apparaît dans
`supabase/migrations/`. Tant que ce n'est pas fait, les écrans concernés affichent en
orange « la base de données n'est pas à jour », et les tests correspondants se mettent en
attente au lieu d'échouer.

> **Pourquoi à la main.** L'outil en ligne de commande de Supabase a besoin du mot de
> passe de la base, que Claude n'a pas et ne doit pas avoir. Une fois le projet relié à ta
> machine (`npx supabase link`), les migrations suivantes pourront être poussées
> automatiquement. On verra ça quand tu auras une demi-heure.

---

## 1. Couper la traduction automatique — à faire AVANT de coller

C'est le piège n° 1, déjà rencontré le 25 novembre. Google Translate traduit le SQL
lui-même : `revoke all on function` devient « révoquer tout sur la fonction publique »,
`authenticated` devient « authentifié ». La migration échoue alors avec un message
incompréhensible.

Dans Chrome : clic droit sur la page de Supabase → **Traduire en français** doit être
**décoché**. Ou, plus sûr : clic droit → **Jamais traduire ce site**.

## 2. Copier la migration

Dans le Terminal, depuis le dossier `clubxi` :

```bash
pbcopy < supabase/migrations/0002_club_et_roles.sql
```

(Remplace le nom du fichier par celui de la migration à jouer. La commande ne dit rien
quand elle réussit : c'est normal, le contenu est dans le presse-papier.)

## 3. Coller et exécuter

1. Ouvre **https://supabase.com**, puis le projet **clubxi-dev**.
2. Menu de gauche : **SQL Editor**, puis **New query**.
3. Colle **tout le fichier d'un seul coup** (⌘V).
4. Clique sur **Run** (ou ⌘Entrée).

Tu dois voir **Success. No rows returned**.

> **Colle le fichier entier, jamais morceau par morceau.** Il contient des blocs
> `$$ … $$` qui ne doivent pas être coupés. Et si une migration échouait au milieu, ne la
> rejoue pas par morceaux : préviens, on repart d'un schéma propre.

## 4. Vérifier

```bash
npm test
```

Les tests de permissions du palier ne doivent plus être « skipped » mais verts. Puis :

```bash
npm run test:e2e
```

Les parcours du palier doivent passer aussi.

---

## État des migrations

| Fichier | Ce qu'elle crée | Jouée ? |
|---|---|---|
| `0001_profiles.sql` | table des comptes, RLS, déclencheur d'inscription | **oui**, 25 nov. 2026 |
| `0002_club_et_roles.sql` | clubs, saisons, équipes, adhésions, invitations, journal d'audit, RLS partout | **oui**, 26 nov. 2026 |
| `0003_joueurs.sql` | fiches joueurs, rattachement aux équipes, T03, journal des accès | **oui**, 26 nov. 2026 |
| `0004_lecture_fiche.sql` | corrige la politique de lecture : `insert … returning` se refusait lui-même | **oui**, 26 nov. 2026 |
| `0005_presence.sql` | entraînements et matchs, convocations, pointage, séries, seuil de sélection (présence supprimée de l'application par D74 ; tables conservées en base) | **oui**, 27 nov. 2026 |
| `0006_feuille_match.sql` | feuille de match et temps de jeu cumulé | **oui**, 27 nov. 2026 |
| `0007_evaluation.sql` | protocoles, journées, ateliers, tentatives, vidéos, classement interne | **oui**, 27 nov. 2026 |
| `0008_taille_joueur.sql` | la taille du joueur, et domicile ou extérieur | **oui**, 28 nov. 2026 |
| `0009_photo_nationalite.sql` | la photo et la nationalité du joueur (D65) | **oui**, 29 nov. 2026 |
| `0010_effectif_refonte.sql` | refonte de l'Effectif : composition, notes, état du joueur, archivage (D67 à D71) | **oui**, 29 nov. 2026 |
| `0011_tactiques.sql` | onglets Tactique et Consignes : tactiques nommées, consignes, rôles (D72) | **oui**, 30 nov. 2026 (après la 0012 ; un premier essai refusé par Postgres n'avait rien créé) |
| `0012_exercices.sql` | les exercices créés par le coach, privés à leur auteur (D75) ; ne dépend que de 0001 et 0002 ; son retour en arrière efface les exercices créés | **oui**, 30 nov. 2026 |
| `0013_quete.sql` | XI Quête (D79) : profil de départ, tests d'entrée, journées validées ou repos, **privés au joueur seul** ; ne dépend que de 0001 et 0002 ; son retour en arrière efface ce que les joueurs ont enregistré | **oui**, 2 déc. 2026 (rejouée d'abord en entier sur un Postgres local) |
| `0014_quete_classement.sql` | XI Quête, le classement (D80) : le choix d'apparaître nommé, la fonction du classement, l'XP des 100 exercices, la photo lisible par le club pour qui a accepté | **oui**, 3 déc. 2026 (rejouée d'abord en entier sur un Postgres local) |
| `0015_sante.sql` | Le module Santé (D83, D84 ; page `/sante` depuis D124) : l'accord du joueur, ses repas (kcal, jamais la photo), son poids, ses pas, **privés au joueur seul** ; fermé aux moins de 15 ans ; effacé après 12 mois (tâche de nuit pg_cron) et au départ du club ; accord photo et plafond de 8 estimations par jour ; suppose 0003, 0010 et 0013 ; son retour en arrière efface ce que les joueurs ont enregistré | **non — à NE PAS jouer avant l'avis demandé sur l'hébergement** (question 27, A.2 ; rejouée en entier sur un Postgres local le 3 déc., droits vérifiés) |
| `0016_club_fff.sql` | La fiche du club (affiliation, ligue, district, siège, couleurs, e-mail officiel), ses stades, son bureau (noms et rôles seulement), la compétition d'un match, le classement de la poule de chaque équipe (D85) ; lecture : membres du club ; écriture : responsable ; **puis joue le fichier de données `supabase/donnees/fcm-2026-2027.sql`** | **jouée le 3 déc.** (tests de droits `classement.test.ts` verts sur la base, 7 sur 7) ; fichier de données joué le 3 déc. (5 stades, 7 lignes de bureau, 50 matchs, 2 classements) |
| `0017_espace_supporter.sql` | L'espace supporter, lisible sans compte si le club le publie (D86) : deux colonnes (date de publication du club, accord du joueur pour son nom) et des fonctions de lecture ; aucune table ouverte sans compte. **À jouer après la 0016**, dont elle lit les tables | **jouée le 3 déc.** (tests de droits `supporter.test.ts` 6 sur 6 et parcours 2 sur 2 verts sur la base) |
| `0018_supporter_compte.sql` | L'espace supporter avec un compte (D87) : la table `supporters` (le club suivi, la case 15 ans), trois fonctions (devenir supporter, suivre un club, supprimer son compte), les actus du club ; les fonctions de lecture de la 0017 sont **retirées aux visiteurs sans compte**. Non destructive ; son retour en arrière (en tête du fichier) efface les supporters et les actus. **À jouer après la 0017** | **jouée le 3 déc.** (tests de droits `supporter.test.ts` et `supporter-compte.test.ts` 16 sur 16, dont la suppression d'un compte, et parcours 2 sur 2 verts sur la base) |
| `0019_actus_automatiques.sql` | Plus personne n'écrit d'actu (D88) : l'écriture dans `actualites` et la lecture `supporter_actualites` sont fermées ; la table et ses lignes restent. Non destructive, retour en arrière en tête du fichier. **À jouer après la 0018** | **jouée le 3 déc.** (tests de droits `supporter.test.ts` et `supporter-compte.test.ts` 15 sur 15 et parcours 2 sur 2 verts sur la base) |
| `0020_shorts_du_club.sql` | Les Shorts du club (D89) : deux tables (`shorts`, `shorts_jaime`), le stockage privé `shorts-club` (50 Mo, MP4, MOV, WebM) et ses règles, les fonctions du responsable (préparer, mettre en ligne, retirer) et du supporter (lire, aimer). Rien d'existant n'est modifié. Non destructive ; son retour en arrière (en tête du fichier) efface les Shorts. **À jouer après la 0019** | **jouée le 4 déc.** (tests de droits `shorts.test.ts`, `supporter.test.ts` et `supporter-compte.test.ts` 22 sur 22 et parcours 2 sur 2 verts sur la base) |
| `0021_shorts_pour_tous.sql` | La page Shorts (D92) : trois fonctions de lecture (`peut_voir_les_shorts`, `shorts_de_mon_club`, `shorts_de_tous`), et deux fonctions élargies (`peut_lire_short` pour la vidéo, `aimer_short`). Aucune table touchée, rien à `anon`. Non destructive, retour en arrière en tête du fichier. **À jouer après la 0020** | **jouée le 4 déc.** (tests de droits `shorts.test.ts` et `shorts-pour-tous.test.ts` 13 sur 13, `supporter.test.ts` et `supporter-compte.test.ts` 15 sur 15, parcours `supporter.spec.ts` 2 sur 2 verts sur la base, avec une vraie vidéo) |
| `0022_actus_ecrites.sql` | Le staff peut de nouveau écrire une actu (D96) : rouvre ce que la 0019 avait fermé (écriture du responsable et des entraîneurs dans `actualites`, lecture `supporter_actualites`). Aucune table créée ; les anciennes actus d'essai sont archivées (`archive_le`), pas effacées. Non destructive, retour en arrière : rejouer la 0019. **À jouer après la 0021** | **jouée le 5 déc. 2026** (droits `supporter-compte.test.ts` 10 sur 10, dont les 3 de D96) |
| `0023_shorts_destination.sql` | Un Short va dans l'onglet « Club » OU « Shorts », jamais les deux (D99) : colonne `shorts.destination` (les Shorts déjà en ligne passent en « Club »), `publier_short` et `deplacer_short` (responsable seul, journalisées), les deux fils, la lecture de la vidéo et le « j'aime » suivent l'onglet. Aucune ligne effacée. Retour en arrière : en tête du fichier. **À jouer après la 0022.** Avant elle, publier un Short affiche « migration pas jouée » | **jouée le 5 déc. 2026** (droits `shorts-destination` 10 sur 10 et `shorts` 7 sur 7 ; parcours `supporter.spec.ts` 2 sur 2) |
| `0024_evenements_comportement.sql` | Les événements de comportement d'un joueur (D100) : nouvelle table `evenements_comportement` (absence non prévenue, comportement inadapté, cartons), lue, ajoutée et effacée par le staff du joueur seulement, journalisée, gardée 12 mois. Aucune autre table touchée. Non destructive, retour en arrière : en tête du fichier (efface les événements saisis). **À jouer après la 0023.** Avant elle, l'onglet « Événements » affiche « migration pas jouée » | **jouée le 5 déc. 2026** (droits `comportement.test.ts` 5 sur 5 ; parcours Événements de `effectif.spec.ts` vert) |
| `0025_autorisations_modules.sql` | Le module Autorisations (D104) : table `modules_fermes` (une ligne = une case décochée par le responsable), fonctions `module_ouvert`, `module_ferme`, `mes_modules_fermes` ; recrée avec le contrôle de l'onglet les lectures du supporter (`supporter_matchs`, `supporter_classements`, `supporter_joueurs`, `supporter_buteurs`, `supporter_actualites`, `supporter_club`), `classement_quete`, `enregistrer_tactique` et `supprimer_tactique` ; règles « restrictive » sur `exercices`, `actualites`, `tactiques` et, en écriture, les tables de la Quête. Aucune ligne effacée. Non destructive ; retour en arrière exact : `supabase/retours/0025_autorisations_modules.sql`. Relue deux fois par `revue-securite`, rejouée en entier (0001 → 0025, deux fois) sur un Postgres local. **À jouer après la 0024.** Avant elle, rien ne casse : l'écran Autorisations s'affiche en lecture seule et aucune case ne ferme rien | **oui, le 10 décembre 2026** (droits `autorisations.test.ts` 16/16, parcours `autorisations.spec.ts` 2/2) |
| `0026_logo_du_club.sql` | Le logo du club (D110) : colonne `clubs.logo_le` (date du dépôt), compartiment PRIVÉ `logos-clubs` (WebP ou JPEG, 512 Ko, jamais de SVG), chemin imposé `{club_id}/logo.webp` (`club_du_logo`), lecture aux membres du club, dépôt, remplacement et retrait au responsable seul. Aucune ligne effacée. Non destructive ; retour en arrière : `supabase/retours/0026_logo_du_club.sql`. Relue par `revue-securite`. **À jouer après la 0025.** Avant elle, rien ne casse : la fiche du club dit que le logo arrive avec la prochaine mise à jour | **oui, le 10 décembre 2026** (droits `logo-club.test.ts` 7/7) |
| `0027_effacement_validation_journal.sql` | Les corrections de la question 34 (D112) : `effacer_joueur()` et `apercu_effacement_joueur()` (responsable seul ; l'effacement direct de la ligne est fermé) ; table `validateurs` (fermée à l'application), colonnes `clubs.validation_demandee_le` et `clubs.valide_le`, fonctions de demande, de liste et de décision, publication réservée aux clubs validés ; journal lu et gardé 12 mois (tâche de nuit `journal-menage`). **Le code d'abord, la migration ensuite.** Rien n'est effacé en la jouant ; la tâche de nuit, elle, effacera le journal de plus de 12 mois. Retour en arrière : `supabase/retours/`. À jouer après la 0026. | **oui, le 12 décembre 2026** (droits 108/108, parcours de validation joué à l'écran) |
| `0029_sante_estimations_telephone.sql` | L'estimation des kcal par photo quand le suivi Santé vit dans le téléphone (D122, D123) : **le compteur** (8 par jour et par personne, 400 pour toute l'application), **la date de l'accord photo** (donné, retiré, empreinte du texte lu ; jamais lue par le club), la règle des 15 ans, les fonctions qui notent l'accord et réservent une estimation. **Aucune donnée de santé**, rien d'ouvert à `anon`, aucun droit direct sur les tables. Compatible avec la 0015 jouée avant ou après. Retour en arrière : `supabase/retours/0029_sante_estimations_telephone.sql` (garde les dates d'accord si la table n'est pas vide) | **non** — à jouer quand tu veux l'estimation par photo (essayée en local le 15 déc. : sans accord refusé, accord daté, plafond, 15 ans, staff refusé, anon refusé, retrait, ménage des 12 mois, retour propre) |
| `0030_classement_source_fff.sql` | Le bouton « Actualiser depuis la FFF » du classement (D125) : **deux colonnes** sur `classements` (l'adresse de la page FFF, seulement `https://epreuves.fff.fr/competition/engagement/…/classement` ; « relevé automatiquement »), la table `classement_essais_fff` (les dates des essais, aucun droit pour personne) et la fonction qui réserve un essai (responsable d'un club validé, un par club toutes les 10 minutes, 200 par jour pour toute l'application). Rien d'ouvert à `anon`, rien de nouveau pour les supporters. Retour en arrière : `supabase/retours/0030_classement_source_fff.sql` (garde le classement) | **non** — à jouer pour avoir le bouton ; sans elle, l'écran reste comme avant |
| `0031_staff_hors_de_sa_fiche.sql` | Audit de sécurité du 16 décembre (D128) : un entraîneur ou un responsable qui est **aussi joueur** ne lit, n'ajoute ni n'efface plus aucun fait de comportement sur **sa** fiche (même au journal), ne se note plus lui-même et n'efface plus ses notes. Une fonction (`mes_joueurs_encadres_hors_moi`) et six règles réécrites ; **aucune donnée touchée**, rien d'ouvert à `anon`. Suppose 0024, 0027 et 0028 jouées. Relue par `revue-securite` (« bonne à jouer »). Retour en arrière : `supabase/retours/0031_staff_hors_de_sa_fiche.sql` (à jouer AVANT un retour de la 0028) | **oui** — jouée le 17 décembre 2026 sur « clubxi-dev » (test `tests/rls/staff-sa-fiche.test.ts` : 3 réussis) |
| `0032_quete_maison.sql` | XI Quête à la maison (D130) : la base accepte les numéros d'exercice **1 à 120** (au lieu de 1 à 100) et connaît l'**XP des 10 exercices de ballon** (n° 101 à 110) pour le classement ; les 100 premières valeurs ne changent pas. **Aucune donnée touchée**, rien d'ouvert à `anon`, aucun droit nouveau. Relue par `revue-securite` (« bonne à jouer »). Retour en arrière : `supabase/retours/0032_quete_maison.sql` (refuse sans rien effacer si une journée porte déjà un exercice de ballon) | **oui** — jouée le 17 décembre 2026 sur « clubxi-dev » (parcours `tests/e2e/quete.spec.ts` en vraie base : 6 réussis) |
| `0033_joueur_choisit_sa_fiche.sql` | « Qui es-tu ? » (D135) : **deux fonctions**, `fiches_a_choisir()` (les fiches libres du club du joueur : id, club, prénom, nom, postes, numéro) et `choisir_ma_fiche()` (relie le compte du joueur à la fiche choisie, une seule fois, journalisé). **Aucune donnée touchée**, aucune règle RLS changée, rien d'ouvert à `anon`. Suppose 0002, 0003, 0010 et 0028 jouées. Retour en arrière : `supabase/retours/0033_joueur_choisit_sa_fiche.sql` (les fiches déjà choisies restent reliées) | **oui** — jouée le 18 décembre 2026 sur « clubxi-dev » (`tests/rls/fiche-choisie.test.ts` : 8 réussis ; parcours `tests/e2e/qui-es-tu.spec.ts` : réussi) |
| `0034_journal_lecture_rapide.sql` | Lire le journal vite (D136) : la règle de lecture de `audit_log` est réécrite `club_id = any (array(select …))` pour que la base passe par l'index du club au lieu de parcourir tout le journal (6,2 s mesurées). **Droits inchangés** (ceux de la 0031), aucune donnée touchée, rien d'ouvert à `anon`. Suppose 0028 et 0031 jouées. Retour en arrière : `supabase/retours/0034_journal_lecture_rapide.sql` | **oui** — jouée le 18 décembre 2026 sur « clubxi-dev » (`lectures-rapides`, `staff-sa-fiche`, `comportement` : 16 réussis) |
| `0035_shorts_un_seul_fil.sql` | Shorts : un seul fil, toutes les vidéos à tous les clubs (D138). `peut_voir_short('tous')` = la règle du club (membres de tout âge, supporters du club publié) OU celle des clubs publiés (15 ans et plus, D92) ; `shorts_de_mon_club` rend toutes les vidéos du club ; défaut `'tous'` ; les vidéos `'club'` passent en `'tous'`, journalisées (`decision: D138`). Rien d'effacé, rien d'ouvert à `anon`. Suppose 0021 et 0023 jouées. Retour en arrière : `supabase/retours/0035_shorts_un_seul_fil.sql` (remet en `'club'` les vidéos déplacées, si elles n'ont pas bougé depuis) | **oui** — jouée le 18 décembre 2026 sur « clubxi-dev », avec le ménage des vidéos des clubs d'essai (`shorts-destination` : 4 cas D138 réussis ; Shorts et supporters : 29 réussis) |
| `0028_lectures_rapides.sql` | Les lectures rapides (D119) : la vue des notes ne lit plus que le club demandé ; 30 règles de **lecture** demandent une seule fois « mes clubs », « mes équipes », « mes joueurs » (11 fonctions `mes_…`) au lieu de le refaire à chaque ligne ; des index. Mêmes droits, aucune donnée touchée, aucun ordre à respecter avec le code ; rejouable. Retour en arrière : `supabase/retours/0028_lectures_rapides.sql` | **oui**, 14 déc. 2026 |

**Toutes les migrations sont jouées, sauf la 0015, la 0029 et la 0030.** La 0035 affiche « OK : la 0035 est jouée ; les Shorts sont sur un seul fil, pour tous les clubs ». La 0034 affiche « OK : la 0034 est jouée ; le journal se lit vite ». La 0033 affiche « OK : la 0033 est jouée ; le joueur peut choisir sa fiche ». La 0032 affiche « OK : la 0032 est jouée ; la quête accepte le ballon à la maison ». La 0031 affiche « OK : la 0031 est jouée ; le staff ne voit ni ne note plus sa propre fiche ». Si un jour il fallait défaire la 0028, défaire d'abord la 0031. La 0029 s'enregistre en affichant « OK : la 0029 est enregistrée » ; sans elle, le suivi Santé marche, mais la photo ne donne pas les kcal. La 0030 affiche « OK : la 0030 est enregistrée » ; sans elle, le classement se met à jour à la main seulement. Pour rejouer la 0028 (sur la base du club), l'éditeur affiche une ligne : « OK : la 0028 est enregistrée ». Si elle affiche plutôt *lock timeout* ou *deadlock*, rien n'est enregistré : relancer le fichier entier à un moment calme. Après la 0027, jouer (fait le 12 décembre sur « dev ») `supabase/donnees/prive/validateurs.sql` (fichier local, hors de git) : il nomme les validateurs et montre la tâche de nuit. Sur la **base du club**, n'en jouer que les parties 1 et 3 (la 2 est un compte d'essai) : sans validateur, aucun nouveau club ne pourrait publier. (0022, 0023 et 0024 l'ont été le 5 décembre 2026 ; la 0025 et la 0026 le 10 décembre.) (La 0012 a été jouée avant la 0011, sans conséquence : elle n'en dépend pas.)

**Le jour où tu joues la 0015**, une vérification de plus : dans l'éditeur SQL de
Supabase, lance `select jobname, schedule from cron.job;`. Tu dois voir la ligne
`sante-menage` (`17 3 * * *`) : c'est la tâche de nuit qui efface ce qui a plus de 12 mois.
Si elle manque (le message « Tâche de nuit sante-menage NON planifiée » s'affiche en
jouant la migration), active l'extension **pg_cron** (Database → Extensions), puis lance
`select cron.schedule('sante-menage', '17 3 * * *', 'select public.sante_menage()');`.
Pour l'estimation des kcal par photo, ajoute aussi ta clé dans `.env.local` (et dans
Vercel le jour de la mise en ligne) : `ANTHROPIC_API_KEY=…`.

**Pour copier un fichier, Claude utilise toujours `LANG=en_US.UTF-8 pbcopy`** : sans
cela, les accents arrivent abîmés (« √© ») dans Supabase.

**Si Supabase affiche « Potential issue detected… destructive operation »**, rien ne
s'exécute tant qu'on ne confirme pas (« Run this query »). Le 3 décembre, la 0017 a
semblé jouée alors qu'elle ne l'était pas. Après chaque migration, Claude vérifie sur la
base (tests de droits du fichier) au lieu de se fier à l'écran.

**Le jour où tu joues la 0016** : ouvre d'abord l'application, Paramètres → Fiche du
club, tape le numéro d'affiliation **528941** et enregistre. Puis joue, de la même façon
(copier, coller, Run), le fichier des données du FCM :

```bash
pbcopy < supabase/donnees/fcm-2026-2027.sql
```

Tu dois voir, sous l'éditeur (« Results »), une ligne : ton club, **5** stades, **7**
lignes de bureau, **50** matchs (plus ceux que tu avais déjà créés), **2** classements.
Il vise **le** club qui porte le numéro 528941 (s'il est le seul à le porter), avec une
équipe « Seniors R3 » et une équipe « Réserve » ; la première colonne du bilan montre son
nom, pour vérifier que c'est bien le tien. S'il ne le trouve pas, il
s'arrête sans rien écrire et te dit quoi faire. Tu peux le rejouer sans rien écraser :
il ne remplit que les cases vides de la fiche, n'ajoute les stades et le bureau que s'il
n'y en a aucun, ne crée aucun match en double, et garde un classement que tu as déjà mis
à jour après la 8e journée.

**Ensuite, la 0017** (espace supporter), de la même façon. Tu dois voir **Success. No
rows returned**. Puis, dans l'application : Paramètres → Espace supporter → « Publier
l'espace supporter » (il faut que le numéro d'affiliation 528941 soit déjà enregistré dans
la fiche du club : c'est le cas si tu as suivi l'étape de la 0016). Le lien à partager s'affiche juste dessous. Tant que tu n'as pas
publié, rien n'est visible sans compte.

**Ensuite, la 0018** (compte supporter, D87), de la même façon. Tu dois voir **Success. No
rows returned**. Dès qu'elle est jouée, l'espace supporter demande un compte : le lien
« Espace supporter » de la page de connexion mène à sa propre connexion, avec la case
« J'ai 15 ans ou plus ». Claude lance ensuite les tests de droits
`supporter-compte.test.ts` sur la base, dont la suppression d'un compte supporter.

Pour savoir si une migration est passée sans ouvrir Supabase : **ouvre l'écran
concerné**. S'il affiche « cette partie attend une migration », elle manque ; s'il
affiche ses données, elle est là. C'est la seule vérification fiable depuis l'extérieur
— interroger l'API avec la clé publique se heurte d'abord aux droits (RLS) et répond
« accès refusé », ce qui ne dit rien sur la colonne.

---

## Nettoyer les données d'essai (quand tu veux)

Les tests de permissions créent de vrais clubs dans la base « dev », reconnaissables :
leur nom commence par `ESSAI`. L'application ne sait pas supprimer un club (ce n'est pas
dans le périmètre du palier 2), donc ils s'accumulent sans gêner personne.

Pour faire le ménage, dans le **SQL Editor** :

```sql
delete from public.clubs where nom like 'ESSAI%';
```

Les saisons, équipes, adhésions, invitations et lignes de journal de ces clubs partent
avec eux. Les comptes d'essai (`@clubxi-test.fr`) se suppriment depuis
**Authentication › Users**, en filtrant sur `clubxi-test.fr`.

**Si un essai s'arrête en route** (un parcours qui échoue), il peut laisser un club
`ESSAI…` **publié**, avec un Short en ligne que tout le monde voit dans l'onglet Shorts.
Pour les retirer de la vue sans rien supprimer (joué par Nassim le 5 décembre 2026, deux fois : la seconde après les essais de D94) :

```sql
update public.shorts
   set en_ligne_le = null
 where en_ligne_le is not null
   and club_id in (select id from public.clubs where nom like 'ESSAI%');

update public.clubs
   set supporter_publie_le = null
 where supporter_publie_le is not null
   and nom like 'ESSAI%';
```

---

## Si les tests disent « Request rate limit reached »

Supabase limite le nombre d'inscriptions par tranche de temps, et la suite complète crée
une quarantaine de comptes jetables. Les tests patientent et recommencent tout seuls,
mais au-delà d'un certain point ils abandonnent.

Deux façons de régler ça, au choix :

**La plus simple**, dans le tableau de bord Supabase : **Authentication › Rate Limits**,
et monter « Sign ups and sign ins » de 30 à 150 par heure. C'est une base de
développement, personne d'autre ne s'y inscrit.

**Ou simplement relancer plus tard** : `npm test` seul relance tout, et la limite se
relâche d'elle-même au bout de quelques minutes.

Pour faire le ménage des comptes d'essai, dans **Authentication › Users**, filtre sur
`clubxi-test.fr`.
