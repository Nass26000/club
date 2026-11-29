# Spécification — Module Feuille de match (XI-08)

> Rédigée le 26 novembre 2026. Suppose les migrations 0001 à 0005 jouées.

## Objectif

Après un match — ou pendant — l'entraîneur note qui a joué, combien de minutes, qui a
marqué, qui a pris un carton. Le temps de jeu cumulé apparaît ensuite sur la fiche du
joueur. Tout se saisit depuis un téléphone, au bord du terrain.

## Exigences couvertes

- **XI-08** : composition (titulaires, remplaçants), minutes jouées (entrée et sortie),
  buts, passes décisives, cartons, score. Saisie sur téléphone pendant ou après le match.
  **Temps de jeu cumulé visible sur la fiche joueur.**
- **E18** — la feuille de match.
- Matrice du PRD §2 : remplir la feuille = responsable et entraîneur (ses équipes).
  Un joueur lit **sa** ligne, et rien d'autre.
- Le temps de jeu est **calculé, jamais stocké** (règle de `CLAUDE.md`) : vue
  `v_temps_jeu`.

## Hors périmètre

Les statistiques collectives (possession, tirs, zones), l'analyse vidéo du match et les
compositions tactiques : hors V1 (PRD §5, M03 et M06). La feuille note ce qu'un éducateur
note sur son carnet, pas ce qu'une caméra mesure.

## Modèle — `supabase/migrations/0006_feuille_match.sql`

Une table `feuille_match` : une ligne par joueur inscrit sur la feuille.

Ce que la base refuse, pour que l'écran n'ait pas à y penser :

- une feuille sur un **entraînement** : elle n'existe que pour un match (déclencheur, parce
  qu'un `check` ne peut pas regarder une autre table) ;
- sortir avant d'être entré ;
- un titulaire qui entre après le coup d'envoi ;
- des buts, des passes ou des cartons pour quelqu'un **qui n'est jamais entré** ;
- deux lignes pour le même joueur sur le même match ;
- un joueur qui n'est pas rattaché à l'équipe du match ;
- plus de 2 cartons jaunes, plus de 20 buts, une minute au-delà de 120.

### `v_temps_jeu`

Minutes, matchs joués, matchs comme titulaire, buts, passes décisives, cartons.
Une sortie vide veut dire « il a fini le match » : on compte jusqu'à 90. C'est une
convention assumée — le PRD ne demande pas les arrêts de jeu, et personne ne les note
au bord du terrain.

## Écran

**E18 `/evenements/[id]/feuille`**, pour le staff de l'équipe. Sur un match :

- les joueurs rattachés à l'équipe du match (D74 : plus de convocations), plus ceux
  déjà portés sur la feuille, avec pour chacun : titulaire ou non, minute d'entrée,
  minute de sortie, buts, passes décisives, cartons jaunes, carton rouge ;
- tout s'enregistre d'un seul bouton ;
- un rappel du score, saisi avec le bilan.

Le lien vers la feuille n'apparaît que sur un match, et seulement pour le staff.

## Cas limites

- **Feuille demandée sur un entraînement** → la base refuse, et l'écran ne propose pas le lien.
- **Joueur sur la feuille sans être entré** → remplaçant non utilisé : zéro minute, et la
  base interdit de lui compter un but.
- **Match annulé** → ses lignes ne comptent pas dans le temps de jeu.
- **Sortie non renseignée** → compté jusqu'à 90 minutes, et l'écran le dit.
- **Plus de onze titulaires** → **autorisé par la base**, signalé en orange par l'écran.
  Le football se joue à onze, mais une feuille mal saisie ne doit pas bloquer un
  entraîneur qui corrige au fil du match.

## Tests

**Unitaires** : minutes jouées (sortie vide, entrée nulle, prolongations), total d'une
feuille, détection de plus de onze titulaires.

**Permissions** : le staff de l'équipe remplit ; l'entraîneur d'une autre équipe non ;
un joueur lit sa ligne et aucune autre, et n'écrit rien ; isolement entre deux clubs ;
`v_temps_jeu` ne montre à un joueur que ses propres chiffres.

**Parcours** : créer un match, remplir la feuille, vérifier le temps de jeu
sur la fiche du joueur.
