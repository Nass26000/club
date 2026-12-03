# Espace supporter (D86)

Demande de Nassim du 3 décembre 2026, avec une maquette. Décision : `docs/DECISIONS.md`,
D86. Migration : `supabase/migrations/0017_espace_supporter.sql`, à jouer après la 0016.

## Ce qu'on y trouve

Une page lisible **sans compte**, pour suivre un club qui l'a ouverte :

| Onglet | Contenu |
|---|---|
| Accueil | dernier match (score, buteurs), prochain match (date, heure, compétition, lieu), le classement autour du club |
| Résultats | les matchs joués, du plus récent au plus ancien |
| Calendrier | les matchs à venir |
| Classement | la poule de chaque équipe (une puce par équipe), recopiée de la FFF par le club |
| Club | ville, ligue, district, couleurs, équipes engagées, stades ; l'effectif public |

`/supporter` : « Choisir son club », la liste des clubs publiés, avec une recherche. Le
club choisi est retenu dans un cookie (`club_favori`, un identifiant de club, rien
d'autre) : la visite suivante y mène directement. « Changer de club » l'efface.

## Ce qu'on n'y trouve pas, exprès

- Vidéos, résumés ou « édits » des grands championnats et des grands joueurs : ces images
  appartiennent aux diffuseurs.
- Logos de ligues, de compétitions ou de clubs tiers : interdits par la charte.
- Résultats en temps réel des grands championnats : il faudrait un fournisseur payant.
- Shorts, actualités, notifications : non choisis par Nassim.
- Rien de privé : fiches des joueurs, évaluations, XI Quête, santé, vidéos, notes, bureau,
  e-mail, siège, bilans des matchs, photos, dates de naissance.

## Qui fait quoi

| Qui | Ce qu'il peut faire |
|---|---|
| Responsable | publier ou retirer l'espace (Paramètres → Espace supporter), **seulement si le club a son numéro d'affiliation** (contre les faux clubs) ; le lien à partager y est |
| Joueur, 15 ans et plus, membre du club | accepter ou retirer que son nom apparaisse dans **ce** club (XI Évolution → Profil) |
| Joueur de moins de 15 ans | rien : son nom n'apparaît jamais |
| Staff | voit l'accord du joueur sur sa fiche, sans pouvoir le changer |
| Visiteur sans compte | lire l'espace d'un club publié ; rien d'un club non publié |

La base le garantit : aucune table ouverte sans compte ; six fonctions de lecture
(`supporter_*`) qui ne rendent que des colonnes listées, d'un club publié ; un club non
publié répond comme un club inexistant. Un nom ne paraît que si : le joueur a accepté
lui-même, il est membre actif du club, sa fiche n'est pas archivée, il a 15 ans révolus
aujourd'hui et, pour un but, le jour du match. L'accord tombe si la fiche change de compte,
de date de naissance ou de nom (sinon le staff pourrait accepter à la place d'un enfant). Les
buteurs sans accord sont regroupés (« 2 autres buts ») sans dire qui.

## Critères de recette

1. Sans compte, `/supporter` liste les clubs publiés, et seulement eux.
2. Le responsable publie : l'espace s'ouvre ; il retire : la page du club devient
   introuvable aussitôt.
3. Un joueur, un entraîneur, un autre club, un visiteur ne peuvent pas publier ; un club
   sans numéro d'affiliation non plus.
4. Un joueur adulte accepte : son nom apparaît dans l'effectif et parmi les buteurs ; il
   retire : il disparaît aussitôt.
5. Un joueur de moins de 15 ans ne peut pas accepter, et n'apparaît jamais.
6. Personne d'autre que le joueur ne peut écrire son accord ; il tombe si le staff change
   la date de naissance ou le compte de la fiche ; un joueur parti n'est plus nommé.
7. Aucune donnée privée n'apparaît sur une page publique.
