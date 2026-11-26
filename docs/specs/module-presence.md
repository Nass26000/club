# Spécification — Module Présence (Palier 4)

> Rédigée le 26 novembre 2026. Décisions qui s'appliquent : D23 (le taux ne compte que
> les séances), D29 et D30 (ce que voit un entraîneur, et le rôle actif), D43 (ordre
> libre). Suppose les migrations 0001 à 0004 jouées.

## Objectif

Un entraîneur crée une séance ou un match, convoque ses joueurs, et chacun répond.
Le jour venu, il pointe qui est là. Le club voit les taux de présence, les séries, et
qui s'approche du seuil de sélection. Tout se fait depuis un téléphone, au bord du
terrain.

## Exigences couvertes

- **M05-F01 à F03** : séance ou match ; convocation ; réponse avec motif ; pointage
  réel ; bilan de séance.
- **Taux de présence** par joueur et par équipe, sur **4 semaines glissantes** et sur la
  saison. Calculé à la volée, jamais stocké (règle de `CLAUDE.md`).
- **Motifs d'absence**, liste fermée : `travail_horaires`, `blesse`, `transport`,
  `personnel`, `autre`. Pas de texte libre, pas de détail médical (TRD §9).
- **XI-05 Lien WhatsApp** : chaque convocation produit un message prêt à partager, avec
  le lien de réponse. Lien `wa.me`, gratuit, pas d'API.
- **XI-06 Séries de présence** : séances suivies d'affilée, visibles du joueur et de
  l'équipe. Une absence « blessé » **ne casse pas** la série.
- **XI-07 Règle de sélection** : l'entraîneur fixe un seuil (par exemple 70 % sur
  4 semaines). Chaque joueur voit où il en est. **L'application n'empêche jamais une
  convocation** : la décision reste à l'entraîneur.
- **E13** calendrier · **E14** création et convocations · **E15** pointage et bilan ·
  **E16** tableau de présence de l'équipe.
- Matrice du PRD §2 : créer une séance et convoquer = responsable et entraîneur (ses
  équipes) · pointer = pareil · répondre à une convocation = le joueur concerné, et lui
  seul · régler la règle de sélection = responsable et entraîneur.

## Hors périmètre de ce module

**XI-04 notifications web** : le service worker et l'abonnement sont préparés, mais
l'envoi réel demande une adresse HTTPS et des clés VAPID — donc la mise en ligne. Le
module livre le **lien WhatsApp**, qui marche tout de suite et gratuitement, et laisse la
place aux notifications. · Calendrier synchronisé (export iCal) : après. · Feuille de
match : module suivant. · Charge d'entraînement, santé : hors V1.

## Modèle de données — `supabase/migrations/0005_presence.sql`

| Table | Champs | Notes |
|---|---|---|
| `evenements` | `id`, `club_id`, `equipe_id`, `type` (`seance`/`match`), `date`, `heure`, `lieu`, `objectif`, `bilan`, `adversaire`, `score_pour`, `score_contre`, `annule_le` | un match porte un adversaire et un score |
| `convocations` | `id`, `club_id`, `evenement_id`, `joueur_id`, `reponse` (`oui`/`non`/null), `motif`, `repondu_le`, `present`, `retard_min`, `pointe_le` | une ligne par joueur convoqué |
| `regles_selection` | `id`, `club_id`, `equipe_id`, `seuil_pct`, `periode_semaines`, `active` | une seule active par équipe |

Contraintes tenues par la base :

- un motif n'existe que sur une réponse négative ou une absence ; une réponse `oui` sans
  motif ;
- `retard_min` entre 0 et 120, et seulement si présent ;
- un joueur n'est convoqué qu'une fois au même événement ;
- l'équipe et le joueur appartiennent **au même club** que l'événement (clés étrangères
  composites, comme partout depuis le palier 2) ;
- un score n'existe que sur un match, jamais sur une séance ;
- une seule règle de sélection active par équipe (index unique partiel) ;
- `seuil_pct` entre 0 et 100, `periode_semaines` entre 1 et 52.

### Vues de calcul (jamais stockées)

- `v_taux_presence` : par joueur, sur la saison et sur 4 semaines glissantes.
- `v_series_presence` : séances suivies d'affilée ; `blesse` ne casse pas la série.

Elles sont en SQL plutôt qu'en TypeScript parce que le tableau d'équipe (E16) les lit
pour tout l'effectif d'un coup. Les fonctions pures de `src/lib/metier/presence.ts`
restent la référence du calcul et gardent leurs tests : les vues doivent donner le même
résultat, et un test le vérifie sur un cas monté exprès.

## Écrans

- **E13 `/calendrier`** — les événements à venir et passés de l'équipe active. Un joueur
  y voit **ses** convocations et répond d'un bouton.
- **E14 `/evenements/nouveau`** — créer une séance ou un match : date, heure, lieu,
  objectif, adversaire. Convoquer : toute l'équipe d'un geste, ou joueur par joueur.
  Bouton **« Partager sur WhatsApp »** qui ouvre un message prêt.
- **E15 `/evenements/[id]`** — le jour J : pointer présent / absent / en retard, motif
  pour les absents, minutes de retard. Puis le bilan en texte libre.
- **E16 `/presence`** — tableau de l'équipe : taux saison, taux 4 semaines, série, et le
  seuil de sélection avec qui est au-dessus et qui est en dessous.
- Réglage du seuil dans E16, pour le responsable et l'entraîneur de l'équipe.

## Cas limites

- **Convoquer quelqu'un qui n'est plus dans l'équipe** → refusé par la base.
- **Répondre après l'événement** → accepté, mais l'écran le signale : la réponse ne sert
  plus à préparer la séance.
- **Pointer avant l'événement** → autorisé (on prépare), l'écran dit que c'est à venir.
- **Événement annulé** → ne compte ni en présence ni en absence, pour personne.
- **Joueur sans compte** → il ne peut pas répondre lui-même ; l'entraîneur saisit sa
  réponse. C'est le cas courant au début.
- **Joueur jamais convoqué** → taux à « — », jamais 0 %. Un zéro accuserait à tort.
- **Série et blessure** : une absence `blesse` saute, elle ne casse pas la série. Deux
  séances manquées pour une autre raison la cassent.
- **Seuil non réglé** → aucun joueur n'est « en dessous » ; l'écran invite à le régler
  sans rien imposer.
- **Taux sur 4 semaines quand le club vient de commencer** → calculé sur ce qui existe,
  avec le nombre de séances affiché à côté. « 100 % sur 1 séance » doit se lire comme tel.

## Tests

**Unitaires** : taux (jamais convoqué, zéro séance, fenêtre glissante aux bornes), séries
(blessure qui saute, enchaînement coupé), seuil (au-dessus, en dessous, à l'égalité),
lien WhatsApp (encodage, texte).

**Permissions, positif et négatif** : l'entraîneur crée et pointe pour **ses** équipes
seulement ; un joueur répond à **sa** convocation et à aucune autre ; un joueur ne pointe
personne ; isolement entre deux clubs sur les trois tables ; visiteur non connecté muet.

**Parcours** : créer une séance, convoquer l'équipe, répondre depuis le compte d'un
joueur, pointer, lire le bilan et le tableau de présence.

**Les vues contre les fonctions pures** : un décor monté exprès, et on vérifie que
`v_taux_presence` et `v_series_presence` disent la même chose que `presence.ts`.

## Vérification de bout en bout

1. Jouer `0005_presence.sql`.
2. Créer une séance pour jeudi, convoquer les 22 seniors, partager le lien WhatsApp.
3. Depuis le compte d'un joueur : répondre « non, travail ». Son taux bouge.
4. Le jour J, pointer : 18 présents, 2 en retard, 2 absents. Écrire le bilan.
5. Régler le seuil à 70 % sur 4 semaines : voir qui est en dessous.
6. Vérifier qu'un joueur ne voit que sa propre convocation.
