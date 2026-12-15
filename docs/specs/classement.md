# Fiche du club, calendrier de l'année et Classement (D85)

Demande de Nassim du 3 décembre 2026. Décision : `docs/DECISIONS.md`, D85. Club pilote :
Football Club Montélimar (FCM).

## D'où viennent les données

Le site de la FFF (epreuves.fff.fr) refuse les programmes (403, protection anti-robots) :
**l'application ne le lit pas**. Les informations du FCM ont été relevées à la main le
3 décembre 2026 et mises dans `supabase/donnees/fcm-2026-2027.sql`, que Nassim joue après la
migration 0016. Ensuite, tout se tient dans l'application :

| Quoi | Qui le met à jour | Où |
|---|---|---|
| Fiche du club, stades, bureau | le responsable | Paramètres |
| Matchs (date, heure, compétition, adversaire) | le staff | Calendrier, « Nouvel événement » |
| Scores | le staff | page du match |
| Classement de la poule | le responsable, après chaque journée | Classement, « Actualiser depuis la FFF » (D125) ou « Mettre à jour le classement » |

**Depuis D125**, le responsable peut aussi appuyer sur « Actualiser depuis la FFF » : le serveur
demande à Claude (API d'Anthropic) de lire la page de classement de la FFF, avec l'outil de
lecture web d'Anthropic limité à `epreuves.fff.fr`. Le serveur de l'application ne lit toujours
pas la FFF, et si elle refuse ce lecteur, rien ne change (voir plus bas).

## Qui voit quoi

| Qui | Ce qu'il voit | Ce qu'il peut faire |
|---|---|---|
| Joueur, entraîneur, responsable du club | le classement de chaque équipe du club | — |
| Responsable | idem, plus la fiche du club dans Paramètres | mettre à jour le classement, la fiche, les stades, le bureau |
| Membre d'un autre club, visiteur | rien | rien |

La base le garantit (RLS), pas l'écran : lecture `est_membre(club_id)`, écriture
`a_role(club_id, 'responsable')`.

## Données personnelles

Le bureau ne garde que le **nom** et le **rôle** de chaque dirigeant. Aucune colonne pour
un téléphone ou un e-mail personnel. L'e-mail de la fiche est l'**adresse officielle du
club**. Un test (`tests/unit/club-fff.test.ts`) vérifie que le fichier de données ne
contient ni téléphone ni autre adresse que l'officielle.

## Écran Classement (`/classement`)

- Une puce par équipe du club (Seniors R3, Réserve).
- En-tête : la compétition et la poule, « après la 8e journée », « relevé le … ».
- Tableau : Pl., Équipe, Pts, J, G, N, P, Bp, Bc, Diff. La ligne du club en vert. Sur un
  téléphone, le tableau défile de côté.
- La source : « recopié à la main, le classement officiel de la FFF fait foi ».
- Les 3 prochains matchs de l'équipe, lus dans le calendrier.
- **Responsable, « Actualiser depuis la FFF » (D125, migration 0030)** : visible quand
  l'adresse FFF de l'équipe est donnée et la clé Anthropic présente (sinon une phrase dit quoi
  faire). Attente de 10 à 40 secondes (« Lecture du classement de la FFF… »). Réussi :
  « Classement actualisé depuis la FFF : après la 11e journée », et la source devient « relevé
  automatiquement par l'IA d'Anthropic ». Refusé, avec un message qui dit pourquoi et
  « rien n'a changé » : FFF qui refuse, page illisible, chiffres incohérents, autre nombre
  d'équipes, journée plus ancienne, club introuvable, moins de 10 minutes depuis l'essai
  précédent du club, plafond du jour atteint, club pas encore validé (D112). Code : `src/lib/classement/fff.ts` (appel et consigne), `releve.ts` (contrôles),
  `actualiser.ts` (étapes).
- Responsable : « Mettre à jour le classement » → une carte par équipe (place, nom, points,
  J, G, N, P, Bp, Bc), deux cartes vides pour ajouter une équipe ; vider le nom retire
  l'équipe. Refusé si G + N + P dépasse J, si deux équipes ont la même place, si deux
  lignes sont « notre club », ou hors bornes. Un champ facultatif y reçoit l'adresse du
  classement sur le site de la FFF (D125), seulement une page de classement de epreuves.fff.fr.

La **place** est celle publiée par la FFF (départage aux confrontations directes), pas un
rang calculé. Le différentiel de buts est calculé à l'affichage.

## Critères de recette

1. Un joueur de la réserve voit le classement des Seniors R3 et celui de la réserve.
2. Un joueur et un entraîneur ne voient pas « Mettre à jour le classement » ; s'ils
   envoyaient le formulaire, la base refuserait.
3. Le responsable met à jour le classement après une journée ; la ligne du club reste en
   vert, la journée et la date changent.
4. Le calendrier de mars 2027 montre les matchs du FCM et du FCM 2, avec leur compétition.
5. Dans Paramètres, la fiche montre l'affiliation 528941, l'e-mail officiel, 5 stades et le
   bureau, sans aucun téléphone.
6. Un membre d'un autre club ne voit rien de tout cela.
7. (D125) Le responsable, adresse FFF donnée, appuie sur « Actualiser depuis la FFF » : le
   classement se met à jour, ou un message dit pourquoi rien n'a changé. Un second appui dans
   les 10 minutes est refusé, même après avoir effacé et ressaisi le classement. Joueur et entraîneur n'ont pas le bouton ; la base refuse leur
   essai et leur changement d'adresse (`tests/rls/classement-fff.test.ts`).
