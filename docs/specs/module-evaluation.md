# Spécification — Centre d'évaluation (EVAL-F01 à F06, XI-01, XI-03)

> Rédigée le 26 novembre 2026. Suppose les migrations 0001 à 0006 jouées.
> C'est le module qui permettra de dire, le 3 mars : « voici ce qu'on a mesuré,
> et voici ce qu'on ne sait pas ».

## Objectif

Le club crée ses tests (onglet « Tests » de l'écran Évaluations, D74). Il organise une journée d'évaluation en trois
ateliers. Chaque éducateur mesure son atelier sur son téléphone. Quand tout est saisi, le
responsable publie la journée : chaque joueur voit alors **ses** mesures, son rang dans
son équipe, et si l'écart avec la fois d'avant veut dire quelque chose.

## Exigences couvertes

- **EVAL-F01** : créer une journée et affecter trois groupes — gardiens et défenseurs,
  milieux, attaquants. Un évaluateur par atelier.
- **EVAL-F02** : protocoles versionnés (matériel, consignes, tentatives, unité, sens,
  méthode, erreur type). **Un protocole utilisé n'est plus modifiable** : on crée une
  nouvelle version. Et on ne compare jamais deux versions entre elles.
- **EVAL-F04** : dans un duel, chacun des deux joueurs reçoit **son** résultat.
- **EVAL-F05** : rapport individuel et collectif, historique, export.
- **EVAL-F06** : aucun score brut présenté comme étalonné.
- **XI-01 Classement interne** : rang du joueur dans son équipe pour chaque test, même
  protocole et même journée. Écart inférieur à la marge → ex aequo (règle D22). Visible
  du joueur **une fois la journée publiée**.
- **XI-03** : la mesure par vidéo rattachée à la tentative. La cadence vient du fichier,
  jamais devinée ; sous 120 images/s, la base refuse.
- **Affichage** : mesure brute + unité + marge d'erreur. Jamais de note globale.
  Progrès seulement si l'écart dépasse **2 × l'erreur type**, sinon « incertain ».
- **E08** onglet « Tests » · **E09** journée · **E10** saisie terrain · **E11** duel ·
  **E12** rapport.

## Hors périmètre

La saisie hors ligne avec file d'attente IndexedDB (TRD §5) : l'écran de saisie est conçu
pour elle — identifiants générés côté téléphone, écritures idempotentes — mais la file
elle-même vient après. · Les propositions de protocoles par IA, les ateliers par poste
au-delà des trois groupes : hors V1. · L'envoi des vidéos vers le stockage : le chemin du
fichier est enregistré, le téléversement arrive avec la mise en ligne.

## Modèle — `supabase/migrations/0007_evaluation.sql`

| Table | Ce qu'elle porte |
|---|---|
| `protocoles` | nom, version, dimension, matériel, consignes, nombre de tentatives, unité, sens, méthode, décimales, **erreur type** et si elle est mesurée ou estimée, verrouillage |
| `journees_eval` | libellé, date, lieu, conditions, type (essai à blanc / référence / retest), statut (brouillon / en cours / publiée) |
| `ateliers` | journée, protocole, **évaluateur**, groupe de postes |
| `tentatives` | atelier, joueur, adversaire (duel), **valeur brute**, validité et motif, source |
| `videos_mesure` | tentative, chemin, **cadence lue**, image de départ, image d'arrivée |

**Aucune colonne « note ».** C'est volontaire et c'est la colonne vertébrale du produit.

Ce que la base refuse :

- modifier un protocole qui a servi — sauf son verrouillage (EVAL-F02) ;
- écrire une tentative sur une journée **publiée** ;
- une vidéo sous **120 images/s**, ou dont l'image d'arrivée précède le départ ;
- une tentative écartée sans motif ;
- un joueur en duel contre lui-même ;
- deux ateliers pour le même protocole et le même groupe sur une journée.

## Qui fait quoi

La matrice du PRD §2, traduite :

| | Responsable | Entraîneur | Joueur |
|---|---|---|---|
| Créer une journée, les ateliers | Oui | Oui | Non |
| **Saisir résultats et vidéos** | **Non** | **Son atelier** | Non |
| Voir les résultats | Tous | Ses équipes | Les siens, **une fois publiés** |
| Publier une journée | Oui | Oui | Non |

Le responsable organise, il ne mesure pas : c'est l'évaluateur de l'atelier qui mesure.
C'est écrit dans le PRD, et c'est une bonne règle — elle rend la mesure attribuable.

## Calculs (jamais stockés)

Tout vit déjà dans `src/lib/metier/` et a ses tests :

- `classer()` — le rang dans l'équipe, sur la même journée et le même protocole, avec
  les ex aequo (D22) ;
- `lireProgression()` — progrès, recul ou **incertain** selon 2 × l'erreur type ;
- `formaterMesure()` — « 4,21 s ± 0,05 s », virgule française, marge arrondie au-dessus.

## Cas limites

- **Aucun test validé** → « non évalué » en gris (T07). C'est l'état de tout l'effectif
  aujourd'hui, et c'est juste.
- **Erreur type estimée** → l'écran le dit. Avant l'essai à blanc du 24 février, aucune
  erreur type n'est mesurée : annoncer un « progrès » reposerait sur une estimation.
- **Une seule mesure** → pas de progression affichée, et ce n'est pas un manque.
- **Deux versions d'un protocole** → on ne les compare jamais, ni en rang ni en progrès.
- **Journée dépubliée pour corriger** → les joueurs reperdent l'accès, et le journal
  garde la trace.
- **Duel** → deux tentatives, une par joueur, chacune visible de son titulaire seulement.
- **Moins de deux joueurs mesurés** → pas de rang : un rang sur un seul joueur ne veut
  rien dire.

## Tests

**Unitaires** : déjà en place pour `classer`, `lireProgression`, `formaterMesure`.
À ajouter : l'agrégation d'une journée, le refus de comparer deux versions, le libellé
« erreur type estimée ».

**Permissions** : un joueur ne lit pas les résultats d'un autre, ni les siens avant
publication ; un responsable ne saisit pas ; un entraîneur ne saisit que son atelier ;
isolement entre clubs ; vidéos qui suivent leur tentative.

**Parcours** : créer un protocole, une journée, trois ateliers, saisir des mesures,
publier, et vérifier qu'un joueur voit alors sa mesure et son rang — et rien d'autre.

**Depuis D97 et D101, le chemin de saisie** : l'écran Tests, sur un test actif, « Qui
mesure ? » puis **Mesurer** (le responsable). L'application crée seule la journée du jour
(« Mesure · <test> ») et un atelier « tous les joueurs » tenu par l'entraîneur choisi.
L'entraîneur la retrouve dans « Mesures en cours », appuie sur **Saisir** (l'écran
`/ateliers/[id]` d'avant), puis **Publier les résultats**. La base ne change pas.

---

## Ce qui a été construit (27 novembre 2026)

| Écran | Adresse | Qui |
|---|---|---|
| E08 onglet « Tests » de l'écran Évaluations | `/evaluations/tests` (anciennes adresses supprimées par D74) | staff |
| E09 journées | ~~`/evaluations`, `/evaluations/nouvelle`~~ (D97 : mènent aux Tests), `/evaluations/[id]` | staff |
| Bouton « Mesurer » et « Mesures en cours » (D101) | `/evaluations/tests` | lancer : le responsable ; saisir : l'évaluateur ; publier : le staff |
| E10, E11 et E17 saisie, duel, marquage vidéo | `/ateliers/[id]` | **l'évaluateur de l'atelier, lui seul** |
| E12 rapport collectif | `/evaluations/[id]/rapport` (+ export `…/rapport/csv`) | staff, joueur (le sien) |
| E12 rapport individuel, E19 carte | bloc « Résultats » de `/joueurs/[id]` | staff, joueur (la sienne) |

Le calcul vit dans `src/lib/evaluation/rapport.ts` (pur, testé) et `carte.ts`. L'accès à
la base vit dans `depot.ts`, les écritures dans `actions.ts`.

### Trois points à retenir

**La tentative qui compte est la meilleure des valides, et la règle est écrite deux
fois** — dans `rang_du_joueur()` côté base, et dans `mesureRetenue()` côté écran. Le
joueur lit un rang calculé par la base (son écran n'a pas les mesures des autres, et ne
doit pas les avoir) ; son éducateur lit un classement calculé à l'écran. Les deux règles
sont vérifiées avec les mêmes chiffres, parce qu'un écart entre elles serait invisible
pendant des mois (D53).

**Une mesure et sa vidéo s'écrivent en un seul appel** (`enregistrer_mesure`), parce que
le garde-fou XI-03 vérifie à la fin de la transaction : deux appels séparés, ce sont deux
transactions, et la première serait refusée faute de vidéo. La fonction est idempotente
sur l'identifiant venu du téléphone, ce qui rend le renvoi hors réseau inoffensif (D55).

**Sur un test mesuré en vidéo, RIEN ne se tape à la main.** L'écran de saisie ouvre le
fichier, lit sa cadence réelle dedans, refuse sous 120 images par seconde, et laisse
avancer image par image pour marquer le départ et l'arrivée. La mesure est alors
`(arrivée − départ) / cadence`, et le champ de saisie libre disparaît.

Le formulaire avait d'abord trois champs libres — images par seconde, image de départ,
image d'arrivée. Un éducateur pressé y aurait tapé « 240 », parce que c'est ce que son
téléphone annonce. Or **un ralenti exporté ne se lit pas à la cadence où il a été
filmé** : la mesure aurait été fausse sans que rien ne le signale. C'est exactement ce
que XI-03 et le TRD §6 interdisent.

**Un rang n'existe pas en dessous de deux joueurs mesurés.** « 1er sur 1 » n'est pas un
classement. L'écran dit alors « pas de rang », et la base aussi.

**Le rang est dans SON équipe ; l'atelier, lui, traverse les équipes.** EVAL-F01 découpe
les ateliers par poste sur tout le club, et D51 l'assume pour la mesure. Le rang, non :
le PRD dit « dans son équipe », et classer un joueur de la réserve parmi les seniors
n'apprendrait rien à personne. Sans équipe active, pas de rang — on ne saurait pas parmi
qui le situer (D58).

### Ce qui reste hors de ce module

La file d'attente hors ligne (IndexedDB) : l'écran de saisie est prêt pour elle —
identifiants générés côté téléphone, écritures idempotentes — mais la file elle-même
n'est pas écrite. · Le téléversement des vidéos vers le stockage : le chemin du fichier
est enregistré et borné au dossier du club, le fichier ne monte pas encore. · La table de
catalogue des tests de référence : la colonne `catalogue_code` existe (D52), la table
viendra avec la liste signée par les trois éducateurs.
