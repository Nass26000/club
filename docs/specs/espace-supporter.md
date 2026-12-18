# Espace supporter (D86, D87, D88, D89, D92, D93, D94)

Demandes de Nassim du 3 décembre 2026, avec une maquette. Décisions : `docs/DECISIONS.md`,
D86 (contenu, accord des joueurs), D87 (compte obligatoire, interface à lui, vidéos,
notifications), D88 (actus qui se font toutes seules) et D89 (Shorts du club).
Migrations : `0017_espace_supporter.sql` (après la 0016), `0018_supporter_compte.sql`,
`0019_actus_automatiques.sql`, puis `0020_shorts_du_club.sql`.

## Le compte supporter (D87)

- **Compte obligatoire**, par e-mail et mot de passe, sur `/supporter/connexion` (aux
  couleurs de l'espace supporter ; un lien y mène depuis `/connexion`).
- **15 ans et plus** : une case « J'ai 15 ans ou plus », datée par la base. Sans elle,
  pas d'espace supporter. Elle est déclarative (pas de pièce d'identité).
- Un compte qui existe déjà (un joueur, par exemple) peut aussi devenir supporter : la
  même case lui est demandée à sa première visite.
- Le supporter **choisit librement** son club parmi les clubs publiés (`/supporter/choisir`,
  avec une recherche), et en change quand il veut. Le choix est gardé en base, plus dans
  un cookie.
- **Mon compte** (`/supporter/compte`) : son e-mail, son club, se déconnecter, supprimer
  son compte (une case à cocher pour confirmer). Seul un compte qui n'est que supporter se
  supprime par là ; un membre d'un club garde son compte.
- **Un supporter n'est pas membre du club** : il n'a aucune adhésion et ne lit aucune
  table du club. Il lit par des fonctions qui ne rendent que des colonnes listées, d'un
  club publié.

## Son interface

Un compte sans club mais supporter a son propre menu, dans le cercle XI (D90, le ☰ a
disparu) : Mon club, Actus, Résultats, Calendrier, Classement, Le club, Mon compte, et
Déconnexion (8 tuiles, en cercle). « Changer de club » n'y est plus (demande de Nassim) :
le bouton **Changer** de la carte « Mon club » y mène.

Un membre d'un club (joueur ou staff) garde sa barre, même s'il suit aussi un club.

## Ce qu'on y trouve

En haut, la carte « Mon club » avec « Changer ». Puis les onglets :

| Onglet | Contenu |
|---|---|
| Accueil | dernier match (score, buteurs), prochain match (date, heure, compétition, lieu), le classement autour du club |
| Actus | deux parties : **Actu club** et **Actu football**. ~~Shorts~~ : ils ont leur page depuis D92 (voir plus bas) |
| Résultats | les matchs joués, du plus récent au plus ancien |
| Calendrier | les matchs à venir |
| Classement | la poule de chaque équipe (une puce par équipe), recopiée de la FFF par le club |
| Club | ville, ligue, district, couleurs, équipes engagées, stades ; l'effectif public |

À venir (D87) : les **notifications** de match (étape 3 : une cloche dans l'application,
puis le push sur téléphone après accord de Nassim sur les clés).

## Les actus (D88)

~~Personne n'écrit d'actu : il n'y a plus de module pour ça.~~ D96 : le staff (responsable,
entraîneurs) écrit des actus dans « Actus du club » (`/club/actus`) ; publiées, elles
viennent en tête de l'Actu club, avant les actus calculées.

- **Actu club** : calculée à la volée à partir de ce que l'espace lit déjà (rien n'est
  stocké) :
  - d'abord les matchs des 14 prochains jours (date, heure, domicile ou extérieur) ;
  - puis, du plus récent au plus ancien : les 10 derniers résultats (« Victoire 3-0
    contre X », buteurs nommés seulement s'ils l'ont accepté), les matchs annulés du
    dernier mois, la place de chaque équipe dans sa poule (recopiée de la FFF, avec la
    journée et la date du relevé).
- **Actu football** (D93, remplace « des liens seulement » de D88), de haut en bas :
  1. **À la une** : les 3 derniers articles football du **flux officiel** de L'Équipe
     (RSS) : photo (affichée depuis leur serveur, jamais copiée ; pas de logo), titre,
     heure ; un toucher ouvre l'article sur leur site. Le site lui-même refuse la lecture
     automatique : on ne le lit pas.
  2. **Classements** (football-data.org) : Ligue 1, Premier League, Liga, Serie A,
     Bundesliga, Ligue des champions ; les 3 premiers (place, équipe, matchs joués,
     points), le reste dans « Voir tout le classement ». Europa League : un lien vers le
     site de l'UEFA (hors de l'offre gratuite du service).
  3. **Résultats et prochains matchs** : en tête, **« Mon équipe »** (D94) : le
     supporter choisit son équipe (menu par championnat, retenue par son téléphone, rien
     dans la base) ; un tableau d'affichage coupé par une diagonale verte montre son
     dernier match (score dans un hexagone plein, Victoire/Nul/Défaite) et le prochain
     (heure dans un hexagone vide), Ligue des champions comprise. Puis un rectangle par
     grand championnat, la dernière
     journée jouée (scores) et la prochaine (jour et heure de Paris), 3 matchs visibles,
     le reste dans un menu ; « en cours » quand la journée a commencé.
  4. **Sites officiels** : des liens qui s'ouvrent dans un nouvel onglet ; rien n'est
     recopié, aucun logo. La FFF toujours ; la Ligue et le District quand la fiche du
     club en nomme un que l'on connaît. Les sites de la FFF refusent la lecture
     automatique (vérifié le 3 décembre 2026) : on ne la contourne pas.
  Aucun logo d'équipe ni de compétition. Une source muette n'efface que sa partie
  (« momentanément indisponible »).

## Les Shorts (D89, puis D92)

**D92 (4 déc.)** : les Shorts ont leur page, `/shorts`, ouverte par une **icône en haut à
droite de tous les écrans** (un clap blanc dans un rond de verre, à la place de l'ancien
☰), pour qui a un club ou suit un club.
- En haut, deux pilules transparentes arrondies : **Club** (les Shorts de mon club :
  vus par tous ses membres, et par ses supporters s'il est publié) et **Shorts** (ceux de
  tous les clubs publiés : supporters, staff, joueurs de 15 ans et plus ; fermé aux moins
  de 15 ans, avec un message). Le nom du club est écrit sur chaque vidéo.
- En bas au centre, pour le **responsable seul** : le **« + »** blanc (deux ombres
  décalées, verte et blanche). Il ouvre un panneau : **« Importer depuis l'appareil »**
  (photothèque ou fichiers sur iPhone, explorateur sur ordinateur), la durée, la case
  d'accord, Publier.
- `/club/shorts` (tuile « Shorts du club ») garde la liste, les « j'aime » et Retirer.
- Le lien de Partager devient `/shorts?fil=…&short=…` ; un ancien lien Actus y mène.
- Base : `0021_shorts_pour_tous.sql`.

**D99 (5 déc.)** : **un Short va dans UN onglet, jamais les deux.** En publiant, le
responsable choisit « Club » (son club et ses supporters qui le suivent) ou « Shorts »
(le fil de tous les clubs publiés) ; rien n'est coché d'avance. Après la publication,
l'écran va à l'onglet choisi. Dans `/club/shorts`, chaque Short dit son onglet
(« Dans l'onglet Club ») et un bouton le change (« Mettre dans Shorts »). La vidéo et le
« j'aime » suivent l'onglet : un Short « Club » n'est jamais lu hors du club et de ses
supporters ; un Short « Shorts » ne l'est que par qui peut voir le fil de tous (pas un
joueur de moins de 15 ans, même du club). Les Shorts déjà en ligne passent dans « Club ».
Base : `0023_shorts_destination.sql`.

**D133 (17 déc.)** : en haut de `/shorts`, le **logo SOCIAL XI** (`public/marque/social-xi.webp`, affiché par sa copie à 600 px `social-xi-ecran.webp`,
transparent, proportions d'origine, `object-fit: contain`, sans fond) remplace les pastilles
« Club » et « Shorts ». La page s'ouvre sur « Club » ; « Shorts » s'ouvre par son adresse
(`/shorts?fil=tous`, lien partagé, ou l'écran qui suit une publication dans cet onglet).

**D138 (18 déc.), demandé par Nassim** : **un seul fil.** Plus d'onglet « Club » ni
d'onglet « Shorts » : `/shorts` montre sur le même écran, du plus récent au plus ancien,
les vidéos de mon club (celui que je suis, pour un supporter) et celles des autres clubs
publiés. **Toutes les vidéos vont à tous les clubs** : plus de choix à la publication (une
phrase dit qui verra la vidéo), plus de « Mettre dans … » dans `/club/shorts`. Qui voit :
les membres du club voient toutes ses vidéos (de tout âge, club publié ou non) ; ses
supporters, s'il est publié ; les autres clubs (supporters, staff, joueurs de 15 ans et
plus) s'il est publié. Une vidéo d'avant encore réservée au club le dit (« Encore réservé
à ton club ») et s'ouvre à tous d'un bouton. Les extraits de matchs pros (D132) vont
désormais à tous les clubs : droits télé à la charge du club. Le lien de Partager devient
`/shorts?short=…` ; un ancien lien `?fil=…` mène au même fil. Base :
`0035_shorts_un_seul_fil.sql`. D99 et l'onglet de D133 sont remplacés (le logo reste).

Ce qui suit (D89) reste vrai, sauf ce qui est barré.

- **Le responsable seul** envoie un Short (~~page « Shorts du club », `/club/shorts`~~ le
  « + » de la page Shorts, D92) : une
  vidéo de 60 secondes et 50 Mo au plus (MP4, MOV ou WebM, vertical de préférence), avec
  la case obligatoire « J'ai l'accord des personnes filmées (et de leurs parents pour les
  mineurs) ». Il voit le nombre de « j'aime » de chacun et peut le retirer.
- ~~**Le supporter** voit les Shorts en ligne d'un club publié~~ (D92 : voir plus haut),
  une vidéo par écran. Sur la
  vidéo, deux boutons seulement :
  - **J'aime** : avec le nombre ; on ne voit jamais qui a aimé ; un second appui retire ;
  - **Partager** : le partage du téléphone (sinon le lien est copié), avec un lien qui
    ramène dans l'application, sur ce Short (~~`?onglet=actus&fil=shorts&short=…`~~
    `/shorts?fil=…&short=…`, D92).
- Ni titre, ni commentaire, ni compteur de vues.
- **Façon TikTok** (Nassim, 4 déc.) : les Shorts s'ouvrent en plein écran sur fond noir ;
  on glisse vers le haut pour la vidéo suivante (arrêt net sur chacune). La vidéo visible
  se lance seule, en boucle ; les autres se mettent en pause. Une vidéo verticale remplit
  l'écran, une horizontale est montrée entière, centrée.
  - **Son** : on lance avec le son ; si le téléphone le refuse, la vidéo part muette avec
    « Touchez pour le son » (un texte, pas un bouton). Toucher la vidéo met le son, puis
    la met en pause ou la relance.
  - Une flèche en haut à gauche ramène ~~à Actus~~ à l'écran d'avant (D92) : c'est la
    sortie du plein écran, pas un bouton de la vidéo.

## Ce qu'on n'y trouve pas, exprès

- Vidéos, résumés ou « édits » des grands championnats et des grands joueurs : ces images
  appartiennent aux diffuseurs.
- Logos de ligues, de compétitions ou de clubs tiers : interdits par la charte.
- Résultats en temps réel des grands championnats : il faudrait un fournisseur payant.
- Rien de privé : fiches des joueurs, évaluations, XI Quête, santé, vidéos de validation,
  notes, bureau, e-mail, siège, bilans des matchs, photos, dates de naissance.

## Qui fait quoi

| Qui | Ce qu'il peut faire |
|---|---|
| Responsable | publier ou retirer l'espace (Paramètres → Espace supporter), **seulement si le club a son numéro d'affiliation** (contre les faux clubs) ; envoyer et retirer les Shorts du club |
| Joueur, 15 ans et plus, membre du club | accepter ou retirer que son nom apparaisse dans **ce** club (XI Évolution → Profil) |
| Joueur de moins de 15 ans | rien : son nom n'apparaît jamais |
| Staff | voit l'accord du joueur sur sa fiche, sans pouvoir le changer |
| Supporter (compte, 15 ans et plus) | suivre un club publié, lire son espace, aimer un Short et le partager, supprimer son compte ; rien d'un club non publié, aucune table d'un club |
| Visiteur sans compte | rien : il est renvoyé vers la connexion |

La base le garantit : aucune table ouverte sans compte, et les fonctions de lecture
(`supporter_*`) refusent un visiteur sans compte ; elles ne rendent que des colonnes
listées, d'un club publié ; un club non publié répond comme un club inexistant. La ligne
`supporters` d'un compte n'est lisible que par lui et ne s'écrit que par trois fonctions
(`devenir_supporter`, `suivre_club`, `supprimer_mon_compte_supporter`). Un nom ne paraît
que si : le joueur a accepté lui-même, il est membre actif du club, sa fiche n'est pas
archivée, il a 15 ans révolus aujourd'hui et, pour un but, le jour du match. L'accord tombe
si la fiche change de compte, de date de naissance ou de nom (sinon le staff pourrait
accepter à la place d'un enfant). Les buteurs sans accord sont regroupés (« 2 autres
buts ») sans dire qui.

## Critères de recette

1. Sans compte, `/supporter` renvoie vers la connexion de l'espace supporter ; aucune
   fonction de lecture ne répond sans compte.
2. On ne crée pas de compte supporter sans cocher « J'ai 15 ans ou plus ».
3. Un supporter connecté liste les clubs publiés, et seulement eux ; il en suit un, en
   change ; suivre un club non publié est refusé.
4. Le responsable publie : l'espace s'ouvre ; il retire : la page du club devient
   introuvable aussitôt.
5. Un joueur, un entraîneur, un autre club, un supporter ne peuvent pas publier ; un club
   sans numéro d'affiliation non plus.
6. Personne n'écrit d'actu, pas même le responsable (0019).
7. Actu club : les prochains matchs, les résultats, les matchs annulés et la place au
   classement apparaissent tout seuls ; un buteur sans accord n'y est pas nommé.
   Actu football (D93) : 3 actus de L'Équipe (photo, titre, lien vers leur site), les 6
   classements (3 premiers et menu), un rectangle par grand championnat (dernière
   journée, prochaine), le lien Europa League, puis les liens FFF (et Ligue, District
   connus). Mon équipe (D94) : il choisit une équipe, la carte montre son dernier match
   et le prochain ; le choix tient après rechargement ; « Aucune équipe » l'efface. Sans clé ou service coupé : « momentanément indisponible », rien d'autre ne
   casse.
8. Un joueur adulte accepte : son nom apparaît dans l'effectif et parmi les buteurs ; il
   retire : il disparaît aussitôt.
9. Un joueur de moins de 15 ans ne peut pas accepter, et n'apparaît jamais.
10. Personne d'autre que le joueur ne peut écrire son accord ; il tombe si le staff change
    la date de naissance ou le compte de la fiche ; un joueur parti n'est plus nommé.
11. Un supporter supprime son compte : il ne peut plus se connecter ; un membre d'un club
    ne peut pas supprimer son compte par là.
12. Aucune donnée privée n'apparaît dans l'espace supporter.
13. Shorts (0020) : seul le responsable envoie, case d'accord cochée, 60 s et 50 Mo au
    plus ; entraîneur, joueur, autre club : refusés. Le supporter voit les Shorts en
    ligne d'un club publié, avec J'aime et Partager seulement ; il aime, n'aime plus ;
    personne ne lit qui a aimé ; le club se retire : plus rien ; un compte supprimé
    emporte ses « j'aime ».
15. Shorts (0035, D138) : un seul fil ; une vidéo « tous » est vue par tous les membres de son
    club (même de moins de 15 ans, même club non publié), par ses supporters et par les autres
    clubs s'il est publié (15 ans et plus, D92) ; une vidéo encore « club » reste au club ;
    rien pour `anon`, un compte sans club ou un membre parti.
14. Shorts (0021, D92) : onglet Club vu par tous les membres du club (même non publié) et
    par ses supporters (publié) ; onglet Shorts : clubs publiés seulement, pour les
    supporters, le staff, les joueurs de 15 ans et plus ; ni un joueur de moins de 15 ans
    (ou sans fiche reliée), ni un compte sans club, ni une adhésion finie ou pas encore
    commencée, ni `anon` ; la vidéo et le « j'aime » suivent les mêmes règles ; publier
    et retirer restent au responsable.
