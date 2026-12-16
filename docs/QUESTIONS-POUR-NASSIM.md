# Questions pour Nassim

Écrit par Claude quand il travaille seul. Une question par point, avec ce qu'il a fait
en attendant la réponse. Rien ici n'est bloquant pour voir la maquette tourner.

> Relis ce fichier au réveil : les réponses orientent les paliers suivants.

---

## 1. L'ordre des paliers — la plus importante

Tu m'as demandé cette nuit la liste de l'effectif (E06), la fiche joueur (E07), la
présence (supprimée depuis par D74), la feuille de match et les évaluations. Ces
fonctions appartiennent aux **paliers 2 à 5**, pas au palier en cours.

Je les ai donc faites en **maquette** : écrans réels, données fictives, aucune base de
données, aucun rôle, aucune permission (décision D19). C'est l'option réversible : on
peut tout jeter sans rien casser.

**Ce que j'ai besoin de savoir :**
- Est-ce bien une maquette pour décider à quoi doivent ressembler ces écrans, ou
  attendais-tu la vraie fonction ?
- Si c'est la vraie fonction, il faut d'abord le Palier 2 (club, équipes, rôles,
  permissions) : sans lui, il n'existe aucune règle disant qui a le droit de voir quoi.
  Les écrans d'aujourd'hui montrent tout à tout le monde, ce qui est acceptable pour une
  maquette et inacceptable en vrai.
- Garde-t-on le plan (`docs/PLAN.md`) tel quel, ou le réécrit-on autour de ce que tu
  viens de voir ?

## 2. Le club pilote — bloque le Palier 2

Toujours **À COMPLÉTER** dans le PRD : **nom, ville et effectif réel** du club de
Régional 3 (combien de joueurs en seniors R3, combien en réserve).

En attendant, la maquette utilise « CLUB DÉMO », 22 joueurs en seniors R3 et 18 en
réserve, comme tu l'as indiqué. Aucun nom réel.

## 3. Les erreurs types des tests — je les ai inventées

L'erreur type d'un protocole décide de tout : ex aequo au classement, et surtout
« progrès » contre « incertain » (écart > 2 × erreur type). Le PRD dit qu'elle se mesure
entre l'essai à blanc et la semaine 0, donc on ne l'aura pas avant février.

Valeurs provisoires utilisées dans la maquette, à remplacer :

| Test | Unité | Erreur type provisoire |
|---|---|---|
| Sprint 10 m | s | 0,03 |
| Sprint 30 m | s | 0,05 |
| Détente verticale | cm | 1,5 |
| Agilité T-test | s | 0,15 |

**Question :** connais-tu des valeurs publiées pour ces tests chez des seniors amateurs ?
Sinon on garde celles-ci jusqu'à l'essai à blanc du 24 février, et on les remplace par les
vraies — c'est prévu.

## 4. La liste définitive des tests — bloque le Palier 5

Le PRD attend la liste signée par les trois éducateurs. La maquette en montre quatre
(sprint 10 m, sprint 30 m, détente verticale, T-test). Le cadrage en évoque d'autres :
conduite de balle chronométrée, passes sur cible, ateliers par poste.

**Question :** peux-tu obtenir la liste signée avant début février ?

## 5. Le seuil de la règle de sélection — sans objet (D74)

> **Sans objet depuis D74 (29 nov. 2026)** : la règle de sélection est supprimée avec le
> reste du suivi de présence. La question est gardée pour l'historique.

Le PRD donne « ex. 70 % sur 4 semaines » comme exemple, pas comme décision.

**Question :** quel seuil, sur quelle durée ? Et est-ce le même pour les seniors R3 et
pour la réserve ?

## 6. Les téléphones Android des éducateurs — bloque le Palier 5

Marques et modèles exacts. Le piège connu : certains Android exportent un ralenti à
30 images/s de lecture alors qu'il a été filmé à 240. L'application sait déjà lire les
deux cadences et les affiche toutes les deux, mais il faut vérifier sur de vrais appareils.

## 7. Ton réseau Wi-Fi à la maison

Vérifié cette nuit : l'ordinateur est en `192.168.1.x` et l'iPhone en `192.168.0.x`.
Deux réseaux séparés, sans doute un répéteur ou une seconde box. Ce n'est pas un défaut
de l'application, mais ça reviendra au Palier 4 quand les notifications devront arriver
sur les téléphones des éducateurs.

**Question :** as-tu un répéteur Wi-Fi ou deux box à la maison ? Si oui, on pourra
brancher le téléphone sur le même réseau que l'ordinateur une bonne fois pour toutes.

## 8. Le classement ne peut pas suivre la règle du PRD à la lettre — décision à prendre

Le PRD dit : « écart entre deux joueurs inférieur à la marge d'erreur → ex aequo ».
C'est impossible à appliquer tel quel, et ce n'est pas un problème de code.

Imagine trois joueurs au T-test : 9,80 s, 9,90 s et 10,00 s, avec une erreur type de
0,15 s. Le premier et le deuxième sont trop proches pour être départagés. Le deuxième et
le troisième aussi. Mais le premier et le troisième sont séparés de 0,20 s, donc bien
départagés. Impossible de donner trois rangs qui respectent les trois règles à la fois.

**Ce que j'ai fait en attendant** (décision D22) : on n'est devancé que par ceux dont on
est sûr qu'ils font mieux. Le rang est donc « 1 + le nombre de joueurs qui font mieux de
plus d'une erreur type ». C'est stable, explicable, et deux mesures identiques sont
toujours ex aequo.

**La question** : est-ce ce que tu veux montrer aux joueurs ? Deux autres options :
- afficher un intervalle : « entre 4e et 9e sur 22 » — plus honnête, moins parlant ;
- ne pas afficher de rang du tout quand l'erreur type est trop grande devant les écarts
  réels — c'est le cas du T-test aujourd'hui, où presque tout le monde est ex aequo.

Ça se tranche dans la spec du Palier 5. C'est la décision la plus importante du
classement interne (XI-01), celle qui décide de ce qu'un joueur lit sur sa carte.

## 9. Le taux de présence compte-t-il les matchs ? — sans objet (D74)

> **Sans objet depuis D74 (29 nov. 2026)** : il n'y a plus de taux de présence. La
> question est gardée pour l'historique.

J'ai décidé que **non** (décision D23) : être retenu pour un match est une sélection de
l'entraîneur, pas une présence du joueur. Un joueur assidu mais peu sélectionné ne doit
pas être puni par le chiffre.

À confirmer au Palier 4, parce que ce taux sert ensuite à la règle de sélection (XI-07).

## 10. La maquette ne demande pas de se connecter

`/effectif` et `/joueurs/…` s'ouvrent sans compte, et montrent tout à tout le monde.
C'est volontaire pour une maquette sur données fictives : rien de réel n'y est exposé,
et protéger ces écrans aurait demandé d'inventer des rôles avant le Palier 2.

**À ne pas oublier** : dans la vraie version, la matrice du PRD §2 s'applique — un
joueur ne voit que sa propre fiche (T03), un entraîneur seulement ses équipes, et chaque
accès à une fiche est journalisé. Rien de tout cela n'existe dans la maquette.

## 11. Ce que je n'ai pas eu le temps de faire cette nuit

La consigne « tous les champs modifiables » est faite pour les **joueurs** (chaque
information de la fiche se modifie depuis l'écran). Pas encore pour les équipes, les
entraînements ni les feuilles de match : elles s'affichent mais ne se modifient pas encore.

**Question :** c'est à faire en priorité, ou on attend la vraie base de données du
Palier 2 pour ne pas construire deux fois ?

---

# Palier 2 (26 novembre, après-midi)

## 12. Le nom, la ville et l'effectif du club pilote — répondue en partie (D85, 3 déc.)

> **Réponse** : le club pilote est le **Football Club Montélimar** (FCM, affiliation
> 528941), Seniors 1 en Régional 3 poule G et réserve en District 3 poule C. Sa fiche,
> ses stades, son bureau, ses 50 matchs de la saison et ses classements sont dans
> `supabase/donnees/fcm-2026-2027.sql`, à jouer après la migration 0016. **L'effectif
> (les joueurs) reste à saisir** : la FFF ne le publie pas.


C'est la question n° 2, qui revient parce qu'elle bloque maintenant quelque chose de
concret. Le formulaire de création d'un club est **prérempli de valeurs inventées**
(« CLUB DÉMO », « Villeneuve-sur-Exemple ») pour que tu puisses essayer tout de suite.

Tu remplaces ces valeurs par les vraies dans l'écran, quand tu les as. Rien d'autre n'en
dépend : aucune donnée fictive n'est écrite en base sans un clic de ta part.

## 13. Un entraîneur doit-il voir toute la liste des membres du club ?

J'ai retenu l'option la plus stricte : **ses équipes seulement** (décision D29). Un
entraîneur voit les membres rattachés aux équipes qu'il entraîne, et personne d'autre.

Conséquence à connaître : au palier 2, les joueurs invités arrivent rattachés à « tout le
club », donc un entraîneur ne voit **personne** tant qu'on ne les rattache pas à une
équipe. Ça se règle au Palier 3, où chaque joueur appartient à une ou plusieurs équipes.

**La question** : quand ce sera en place, un entraîneur doit-il aussi voir les autres
membres du staff (les autres éducateurs, le responsable) ? Ou seulement ses joueurs ?

## 14. Supprimer son compte peut rendre un club inadministrable — à traiter

Si la personne qui a créé le club supprime son compte, le club reste en base **sans
aucun responsable**, et plus personne ne peut l'administrer : ni invitation, ni rôle, ni
suppression. Vérifié en base.

J'ai laissé passer l'effacement du compte, parce que c'est un droit (RGPD) et qu'il passe
avant la commodité (décision D27). Mais il faut une issue avant la mise en service du
24 janvier. Trois possibilités :

- demander de nommer un successeur avant d'effacer son compte (le plus clair) ;
- un transfert de club entre responsables (une fonction de plus) ;
- une reprise de club réservée au support, c'est-à-dire à toi.

**La question** : laquelle ? La première me paraît la plus honnête, et c'est la seule qui
n'ajoute pas de pouvoir caché.

## 15. Combien de temps garde-t-on le journal des modifications ?

Le journal d'audit garde, pour chaque modification, la ligne avant et après — donc
l'identifiant de l'auteur, et pour une invitation l'adresse e-mail saisie. Y compris après
l'effacement du compte concerné. Le jeton d'invitation, lui, est bien retiré.

Le RGPD demande une durée de conservation décidée, pas infinie.

**La question** : deux ans ? Un an ? Et accepte-t-on d'effacer l'identifiant de l'auteur
quand son compte est supprimé, en gardant la trace de l'action ? C'est à trancher avant la
mise en service.

## 16. La migration 0002 attend d'être jouée par toi

Je ne peux pas l'appliquer moi-même : il n'y a pas de CLI Supabase installée, le projet
n'est pas relié à la machine, et le mot de passe de la base ne doit pas me passer entre les
mains. Cinq minutes, marche à suivre dans `docs/APPLIQUER-UNE-MIGRATION.md`.

Je l'ai quand même **vérifiée pour de vrai** : montée sur un PostgreSQL 15 jetable, avec
une imitation du socle Supabase, et une cinquantaine de scénarios de permissions joués
dessus. Elle passe, elle est rejouable, et les six défauts trouvés en relecture sont
corrigés et vérifiés. Mais une base jetable n'est pas ta base : les 52 tests de
permissions du palier 2 restent en attente jusqu'à ce que tu la joues.

**Si tu veux qu'on relie le projet une bonne fois** (`npx supabase link`), les migrations
suivantes partiront toutes seules. Il faudra le mot de passe de la base, que tu as rangé
dans ton gestionnaire de mots de passe le 25 novembre, et que tu saisiras toi-même.

---

# Palier 3 (26 novembre, soir)

## 17. Un entraîneur invité « sans équipe » voit tout le club

Quand tu crées une invitation « entraîneur », tu peux choisir une équipe ou laisser
« tout le club ». Si tu laisses « tout le club », cet entraîneur voit et modifie **toutes
les fiches du club**, pas seulement celles de ses joueurs (décision D38).

Ce n'est pas un défaut de code : « ses équipes », pour quelqu'un rattaché à tout le club,
veut dire toutes les équipes. Mais c'est à savoir au moment de cliquer.

**La question** : veux-tu que ce soit impossible — un entraîneur devrait alors toujours
être rattaché à une équipe précise — ou gardes-tu la souplesse pour un coordinateur ?

## 18. Le numéro de maillot : unique dans le club, ou dans l'équipe ?

La base accepte deux joueurs avec le même numéro (les seniors et la réserve ont chacune
leur n° 10). L'écran signale en orange un doublon **dans la même équipe**, sans rien
bloquer.

**La question** : est-ce le bon comportement, ou veux-tu que ce soit refusé ?

## 19. Le journal des accès n'est pas une preuve

Il enregistre qui ouvre une fiche depuis l'application. Mais quelqu'un qui appellerait
l'API directement, avec la clé publique et son propre compte, lirait les fiches de son
club sans laisser de trace (décision D37). Fermer cette porte est faisable, mais demande
de changer la façon dont l'effectif est lu.

**La question** : est-ce acceptable pour le pilote ? Je propose de le rouvrir au Palier 5,
quand les vidéos arriveront — là, la trace compte vraiment.

## 20. Le journal d'audit garde une copie complète de chaque fiche joueur

Chaque création, modification ou suppression d'une fiche recopie la ligne entière dans le
journal : prénom, nom, date de naissance, et pour un mineur le nom et le contact du
représentant légal. Une fiche supprimée à la demande de la personne **survit donc dans le
journal** (décision D40).

C'est la même famille que la question 15, mais en plus sensible : là, ce sont des données
de joueurs.

**La question** : on filtre les colonnes sensibles du journal pour les fiches, ou on purge
le journal au-delà d'une durée que tu fixes ? À régler avant la mise en service du
24 janvier, dans les deux cas.

## 21. Le classement interne : le joueur voit-il seulement son rang, ou toute la liste ?

Le PRD dit, dans le tableau des rôles : « Voir classement interne · Joueur = **son rang
et la liste**, une fois publiés ». Mais le critère T03 dit qu'un joueur ne voit pas les
résultats d'un autre, et c'est ce qui a été construit : il reçoit « 3e sur 22 », sans les
noms ni les mesures des autres.

Les deux phrases ne se contredisent pas forcément — « la liste » peut vouloir dire la
liste des **rangs** (les noms, dans l'ordre, sans les chiffres) plutôt que la liste des
mesures. Mais ce n'est pas la même chose pour un vestiaire.

**La question** : un joueur peut-il voir le classement nominatif de son équipe (qui est
1er, 2e, 3e), ou seulement sa propre place dedans ? J'ai construit la version la plus
discrète, parce qu'elle se desserre facilement et que l'inverse ne se rattrape pas.

> **Réponse de Nassim, 27 nov. 2026 : oui, le joueur voit le classement de son équipe.
> À faire plus tard.** Noté en D63. Ce qui est en service aujourd'hui reste la version
> discrète — le joueur voit « 3e sur 22 » et rien d'autre. Le desserrage est un travail
> à part, parce qu'il touche la règle de lecture des mesures dans la base, pas seulement
> un écran.

## 22. La carte de résultats : un texte, pas une image

Le PRD demande « une image aux couleurs de la charte avec mesures brutes et rangs »
(XI-02). J'ai livré un **texte** à copier, pas une image, et **sans les rangs**. Deux
choix, deux raisons :

- une image se recadre, et un recadrage fait sauter la marge d'erreur avant la mesure.
  Le texte, lui, part entier — et la marge est la moitié de l'information ;
- un rang n'a de sens que dans son club. La carte, elle, sort du club : « 3e sur 22 »
  envoyé à un recruteur ne dit rien sans savoir qui sont les 22.

**La question** : est-ce que ça te va, ou veux-tu l'image, avec les rangs ? L'image est
faisable, c'est une demi-journée.

## 23. Le rôle actif ne protège rien côté serveur — sans objet (D74)

> **Sans objet depuis D74 (29 nov. 2026)** : l'écran E02 est supprimé. L'application
> prend d'elle-même le rôle le plus élevé, c'est-à-dire celui que la base reconnaît : ce
> qu'on voit et ce qu'on a le droit de faire ne peuvent plus diverger. Conséquence à
> connaître : un éducateur qui est aussi joueur du même club voit l'application en
> éducateur, jamais sa vue de joueur.

Quand un responsable choisit sa ligne « Joueur » dans E02, l'application lui montre
l'écran d'un joueur — mais la base, elle, le reconnaît toujours comme responsable. S'il
appelle l'API directement, il a tous ses droits.

C'est voulu pour l'instant (le rôle actif sert à choisir ce qu'on affiche, jamais à
protéger), et c'est sans danger tant que personne n'est à la fois responsable et joueur
du même club. Mais c'est exactement le cas d'un entraîneur-joueur.

**La question** : y a-t-il, au club, quelqu'un qui est à la fois éducateur et joueur ? Si
oui, il faudra que le rôle actif descende jusqu'à la base, et c'est un vrai chantier.

## 24. Le dossier médical du joueur (blessures, antécédents)

Demandé dans la refonte de l'Effectif. **Pas fait** (D70) : ce sont des données de santé
(RGPD, article 9). Avant de les stocker, il faut trancher :

1. **Le consentement** : écrit, explicite, retirable, et celui du représentant légal pour
   un mineur. Qui le recueille, sur quel document ?
2. **Qui y a accès** : le médecin ou le kiné du club seulement, ou aussi l'entraîneur ?
3. **Combien de temps** on les garde après le départ du joueur.
4. **L'hébergement** : Supabase n'est pas certifié « hébergeur de données de santé »
   (HDS). Il faut l'avis de quelqu'un de compétent (la ligue, un juriste, la CNIL) pour
   savoir si un club amateur y est tenu.

En attendant, l'application tient la **disponibilité** (disponible, blessé, malade,
suspendu, absent, en reprise) et la **date de reprise prévue**, sans aucun diagnostic.

## 25. Les notifications annoncent quoi, maintenant qu'il n'y a plus de convocation ?

D74 a supprimé les convocations, qui étaient la raison d'être des notifications web
(XI-04) : prévenir un joueur qu'il est convoqué. Les notifications restent dans le PRD,
mais sans sujet.

**La question** : veux-tu qu'elles annoncent un entraînement programmé ou annulé, la
publication d'une journée d'évaluation, autre chose — ou les retire-t-on aussi ? Rien
n'est codé en attendant (elles demandent de toute façon la mise en ligne).

## 26. La mesure vidéo : faut-il la recalculer sur le serveur ? — faite selon la recommandation (D111)

La revue de sécurité de l'audit D76 a relevé deux points sur le marquage vidéo :

- **La valeur vient du téléphone.** Le serveur enregistre le temps calculé par le
  téléphone, `(image d'arrivée − image de départ) / cadence`, sans le refaire lui-même.
  La base vérifie bien la cadence (120 images/s au minimum) et la présence de la vidéo.
  Mais un appel fabriqué à la main pourrait envoyer un autre temps que celui des images
  marquées. Ce n'est pas une fuite, seulement une mesure moins sûre. Le recalculer sur
  le serveur tiendrait en quelques lignes.
- **L'unité.** Le marquage envoie toujours un **temps en secondes**. C'est juste pour un
  sprint. Pour une détente mesurée en vidéo et exprimée en **cm**, il faudrait convertir
  le temps de vol en hauteur, comme le fait déjà le labo.

**La question** : on recalcule sur le serveur, et on convertit pour la détente ? Je le
recommande, avec un test pour chacun des deux points. Rien n'est changé en attendant.

## 27. L'onglet Santé (D83) : trois choses à trancher avant de l'ouvrir aux joueurs — répondue (D84), sauf l'hébergement

**Tes réponses du 3 décembre (D84)** : conservation **12 mois**, et tout est effacé au
départ du club (ce qui règle C) ; onglet **fermé aux moins de 15 ans** ; **oui** pour
l'estimation des kcal par photo (second accord du joueur, 8 par jour, photo jamais
gardée). **Reste ouvert : l'hébergement (A.2).** Tu demandes d'abord l'avis de quelqu'un
de compétent (ligue, juriste, CNIL) ; **la migration 0015 attend cet avis.** Il te restera
aussi à créer la clé API Anthropic et à la poser toi-même dans `.env.local`
(`ANTHROPIC_API_KEY=…`), puis à citer Anthropic dans la notice de confidentialité.

*Le texte de la question, tel qu'il était posé :*

L'onglet Santé de XI Quête est construit et se voit dans la maquette
(`/demo/quete?onglet=sante`). **La migration 0015 n'est pas à jouer tout de suite** : repas,
poids et pas sont des données de santé, et la règle D70 (question 24) dit qu'on ne les
stocke pas avant d'avoir tranché ce qui suit. Je ne peux pas le décider à ta place : c'est
du droit.

**A. Le cadre légal (bloque la migration 0015)**

1. **Combien de temps on garde** repas, pesées et pas. Je propose : 12 mois glissants, et
   tout est effacé quand le joueur quitte le club. (Aujourd'hui : sans limite.)
2. **L'hébergement** : Supabase n'est pas certifié « hébergeur de données de santé »
   (HDS). Pour un suivi que le joueur tient lui-même, pour son sport, ce n'est
   probablement pas exigé, mais il faut l'avis de quelqu'un de compétent (ligue, juriste,
   CNIL).
3. **Les mineurs** : la réserve compte-t-elle des moins de 15 ans ? Leur accord ne suffit
   pas, il faut celui d'un parent. Aujourd'hui, l'onglet ne vérifie pas l'âge.

**Une autre route**, si tu veux l'onglet tout de suite : tout garder **sur le téléphone
seulement** (rien sur le serveur). Plus rien à trancher pour l'hébergement ni la
conservation, mais les données sont perdues si le joueur change de téléphone ou vide son
navigateur.

**B. Lire les kcal sur la photo** Pour
ça, il faut envoyer chaque photo de repas à une intelligence artificielle qui regarde
l'assiette et estime les calories. Ce n'est pas une mesure : c'est une estimation, qui
peut se tromper de 20 à 30 %.

Trois choses dépendent de toi :

- **Les données partent hors de l'Union européenne.** La photo irait chez Anthropic
  (États-Unis). Une photo de repas dit peu de choses, mais elle part quand même : il
  faut l'écrire dans la notice de confidentialité, et le joueur doit l'accepter.
- **Une clé et un coût.** Il faut une clé API Anthropic (un compte à ton nom), que tu
  mets toi-même dans `.env.local`. Compter de l'ordre d'un centime par photo avec le
  modèle le plus précis, beaucoup moins avec un modèle plus léger.
- **Le kit officiel d'Anthropic** à installer dans le projet (`npm install
  @anthropic-ai/sdk`). Je ne l'ai pas installé sans ton accord.

**La question** : on branche ? Si oui, dis-moi « oui pour le calcul des kcal par photo » :
j'installe le kit, j'écris l'appel (photo réduite, sans ses données de position), je
préremplis les kcal que le joueur peut corriger, et je limite à quelques photos par
jour et par joueur. Tu n'auras qu'à créer la clé. Sinon, on garde la saisie à la main.

**C. Le joueur qui quitte le club** n'a plus accès à l'onglet, donc plus de bouton pour
effacer ses données (la base le lui permet, l'écran non). Avec l'effacement automatique au
départ proposé en A.1, le problème disparaît.


## 28. Les Shorts (D89) : faut-il noter chaque visionnage dans le journal ?

La règle du projet dit : « les accès aux vidéos sont journalisés ». Elle a été écrite pour
les vidéos **privées** (fiches, validation des exercices). Pour les Shorts, qui sont faits
pour être vus, je ne note **pas** chaque visionnage : ce serait garder la trace de ce que
regarde chaque supporter, une donnée personnelle de plus, sans utilité pour le club.
L'envoi, la mise en ligne et le retrait d'un Short, eux, sont bien journalisés.

**La question** : tu es d'accord pour que les visionnages des Shorts ne soient pas notés ?
Si oui, je l'écris comme exception dans `CLAUDE.md`. Sinon, je les journalise (qui a vu
quel Short, et quand), et il faudra l'inscrire au registre RGPD avec une durée de
conservation.

> **Réponse de Nassim, 4 déc. 2026 : oui, on ne note pas les visionnages** (« si ça
> allège l'application et qu'elle rame moins, faisons-le »). Noté dans D89 et dans
> `CLAUDE.md`. C'est déjà ainsi dans la 0020 : rien à changer dans la base.


## 29. Les Shorts des autres clubs (D92) : ouverts aux joueurs de moins de 15 ans ?

Avec la nouvelle page Shorts, l'onglet **Club** (les vidéos de ton club) est ouvert à
**tous** les membres du club, quel que soit leur âge. L'onglet **Shorts** montre les
vidéos de **tous les autres clubs** publiés. L'espace supporter est réservé aux 15 ans et
plus (D87), et l'onglet Santé aussi (D84) : par prudence, j'ai fait pareil ici. Un joueur
de moins de 15 ans (âge lu sur sa fiche) ne voit pas les vidéos des autres clubs et ne
peut pas y mettre de « j'aime » ; la page le lui dit. Le staff et les supporters y ont
accès.

**La question** : on garde cette limite des 15 ans pour l'onglet Shorts, ou on l'ouvre à
tous les joueurs ? L'ouvrir ne demande qu'une petite migration (une condition à retirer).

> **Réponse de Nassim, 4 déc. 2026 : garder 15 ans.** L'onglet Shorts (les autres clubs)
> reste fermé aux joueurs de moins de 15 ans ; l'onglet Club reste ouvert à tous les
> membres. Rien à changer : la 0021 jouée le 4 déc. applique déjà cette règle (D92).

## 30. Actu football (D93) : que montre le rectangle de chaque grand championnat ? — répondue (D94)

Tu as demandé « le résultat du dernier match et la prochaine rencontre » des 5 grands
championnats. J'ai fait, pour chacun (Ligue 1, Premier League, Liga, Serie A,
Bundesliga), **la dernière journée jouée** (tous ses scores) et **la prochaine journée**
(jour et heure de Paris) : 3 matchs visibles, le reste dans un menu déroulant. Quand la
journée a commencé (vendredi soir), elle s'affiche « en cours » tout le week-end.

**La question** : ça te va, ou tu préfères que chaque supporter choisisse **une équipe**
(par exemple l'OM) et ne voie que son dernier match et le prochain ?

> **Réponse de Nassim, 5 déc. 2026 : les deux.** Les 5 rectangles restent, et une carte
> « Mon équipe » s'ajoute au-dessus : il choisit son équipe, et voit son dernier match et
> le prochain sur un tableau d'affichage (diagonale verte, score et heure dans un
> hexagone). L'équipe est retenue par le téléphone, rien dans la base (D94).

## 31. Évaluations (D97) : comment saisir une mesure, maintenant qu'il n'y a plus de journées ? — répondue (D101)

Tu m'as demandé de supprimer l'onglet « Journées » et de ne garder que « Tests ». C'est
fait. Mais une mesure (un sprint, une détente…) se saisissait **dans l'atelier d'une
journée** : sans journées, le staff ne peut plus entrer de nouvelle mesure, et
l'Évolution des joueurs n'avance plus. Rien n'est perdu : les mesures déjà saisies
restent.

**La question**, trois réponses possibles :
1. **Un bouton « Mesurer » sur chaque test** : on choisit les joueurs, on saisit,
   l'application crée la journée toute seule, sans la montrer (ma recommandation).
2. **Remettre l'onglet « Journées »** tel qu'il était (une ligne à remettre).
3. **Ne plus mesurer pour l'instant** : on laisse comme c'est.

> **Réponse de Nassim, 5 déc. 2026 : « mesurer sur chaque test ».** Le responsable choisit
> l'entraîneur qui mesure et appuie sur « Mesurer » ; l'entraîneur saisit depuis « Mesures
> en cours » et publie les résultats (D101).


## 32. Événements de comportement (D100) : reprendre les cartons de la feuille de match ?

L'onglet « Événements » d'Effectif est fait. Les cartons jaunes et rouges s'y saisissent
**à la main**, comme les absences et les comportements inadaptés. Or la feuille de match
connaît déjà les cartons d'un match.

**La question**, deux réponses possibles :
1. **Garder la saisie à la main** : le staff choisit ce qui compte (un carton pour une
   faute de jeu n'est pas forcément un souci de comportement). C'est ma recommandation
   pour commencer.
2. **Reprendre tout seul chaque carton de la feuille de match** comme événement, avec une
   description à compléter.

Et une question liée : **le barème** (absence non prévenue 2 points, comportement
inadapté 3, carton jaune 1, carton rouge 3) te convient-il ?


## 33. Actus du club : les reprendre de la page Facebook du club ? (proposition, hors PRD)

Tu as demandé si les actus du club pouvaient partir **toutes seules** de la page Facebook
du club. Je n'ai pas accès à Facebook, et lire la page en la copiant est interdit par
Meta. La seule route propre :
- un **administrateur de la page Facebook du FCM** la relie à l'application (Meta Graph
  API) ; il faut une application Meta validée par Meta, et la clé reste dans
  `.env.local` ;
- les publications arrivent **en brouillon** dans « Actus du club », et le responsable
  valide chacune avant qu'elle soit lue par les supporters (photos de personnes
  comprises).

C'est hors du périmètre du PRD : **rien n'est codé**. **La question** : veux-tu qu'on
l'ajoute après la V1 ? Si oui, il faudra que tu sois administrateur de la page du club.

## 34. Ce que l'audit du 12 décembre te laisse à décider (D111)

**Répondu le 12 décembre : « Oui, prépare-les »** (D112). Tout est fait, migration 0027
jouée. Il te reste, avant l'ouverture au club, à suivre `docs/VERIFIER-LES-EMAILS.md`.

Quatre points demandaient une migration ou un choix.

1. **Supprimer un joueur déjà évalué échoue.** La base protège ses mesures, sa vidéo et ses
   duels : la fiche reste, mais sa photo est déjà partie. Faut-il tout effacer d'un coup
   (droit à l'effacement) ? *Je recommande oui*, avec une confirmation qui liste ce qui part.
2. **N'importe quel compte peut créer un club et publier des Shorts**, vus par tous les clubs
   publiés. *Je recommande* qu'un club soit validé par toi avant de pouvoir publier.
3. **Le journal garde tout, sans limite**, y compris des copies de données personnelles.
   *Je recommande 12 mois*, comme la Santé et les événements de comportement.
4. **L'adresse e-mail n'est pas vérifiée à l'inscription (D15).** À rallumer avant l'ouverture
   au club : sinon, quelqu'un peut prendre l'adresse d'un autre.

## 35. Le module Santé du supporter (D121) — répondue, puis remplacée par D122 (joueurs seuls)

Tes réponses du 15 décembre sont dans D121. Deux questions sont restées sans réponse :

1. ~~**Où le placer ?**~~ **Répondu le 15 décembre : « Un onglet de plus »** (D121), après Club.
2. ~~**À la déconnexion, que deviennent ses données ?**~~ **Répondu le 15 décembre :
   « Gardées, effaçables »** (D121). *Je recommande* de les garder,
   rattachées à son compte dans ce téléphone (un autre compte sur le même téléphone ne les
   voit pas), avec un bouton pour tout effacer et un effacement seul après 12 mois.
   L'autre choix : tout effacer à chaque déconnexion (plus sûr sur un téléphone prêté, mais
   il perd son historique).

## 36. Une « quête urgente », comme dans Solo Leveling ? (proposition, hors PRD)

Ta dernière capture montre une « Urgent Quest » : une petite quête (20 burpees) qui surgit à
n'importe quel moment, avec une notification et quelques minutes pour la faire. Ce serait une
**règle nouvelle** de la Quête (XP en plus, et peut-être une pénalité si on la rate), et elle
a besoin des notifications, qui ne sont pas encore faites (question 25). **Rien n'est codé.**
**La question** : veux-tu qu'on l'ajoute ? Si oui : combien de fois par semaine au plus,
jamais la veille ni le jour du match, à quelles heures, et que se passe-t-il si elle est
ratée (rien, ou seulement l'XP perdue — je déconseille une pénalité sur une quête imposée
par surprise).

## 37. Un membre du staff qui est aussi joueur : peut-il modifier ou effacer SA fiche ? (audit du 16 déc.)

Depuis la 0031 (D128), un entraîneur ou un responsable qui joue aussi ne voit plus ses propres
faits de comportement et ne se note plus lui-même. Deux choses restent permises, à toi de dire :
1. **Modifier sa propre fiche** (nom, poste, numéro, équipe). *Je recommande* : oui pour le
   responsable (c'est souvent lui qui tient les fiches), non pour un entraîneur.
2. **Effacer sa propre fiche** (« Effacer le joueur », D112) : cela emporte aussi ses faits de
   comportement. *Je recommande* : non par ce bouton ; il passe par la demande d'effacement
   RGPD, traitée par un autre responsable.

## 38. Quatre réglages de sécurité à décider (audit du 16 déc.)

1. **La démo hors de Vercel.** L'accès rapide de démo n'est refusé que sur Vercel en production.
   Si un jour l'application est mise en ligne ailleurs (ou sur une préversion Vercel publique),
   avec l'interrupteur allumé, les comptes de démo s'ouvriraient. *Je recommande* : ne
   l'autoriser que sur ton ordinateur et sur les préversions, jamais ailleurs.
2. **Le contenu des fichiers envoyés** (Shorts, photos, logo) : leur type est celui annoncé par
   le téléphone, pas vérifié dans le fichier. *Je recommande* : vérifier les premiers octets
   côté serveur (petit travail, aucun changement pour toi).
3. **Une protection contre les scripts injectés (CSP)** : aujourd'hui seule l'interdiction
   d'afficher l'application dans un autre site est posée. *Je recommande* : l'ajouter avant la
   mise en ligne, en la testant écran par écran.
4. **Les fermetures de modules (D104)** ne sont tenues par la base que pour la Quête, les
   exercices, les actus et les tactiques ; pour les autres modules, c'est l'application qui
   ferme. Les données restent dans les droits de chacun. *Je recommande* : étendre à la base
   module par module, après la saison pilote.
