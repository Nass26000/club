# CLUB XI — PRD (exigences produit) V1

Source : Document de cadrage V2 du 24 novembre 2026. Référence détaillée : *Cahier des
charges fonctionnel et technique v1.0* du 18 novembre 2026 (à déposer dans
`docs/reference/`). Les identifiants M02-F01, EVAL-F03… renvoient à ce cahier ;
les exigences nouvelles portent le préfixe XI.

> Les mentions **À COMPLÉTER** signalent une information absente du cadrage.
> Claude ne doit pas l'inventer : il demande à Nassim.

## 1. Objet

La V1 mesure l'effectif d'un club, organise ses évaluations et ses entraînements, et
tient la feuille de match. Elle sert de point de départ chiffré au pilote du club R3 :
prouver, chiffres à l'appui, que CLUB XI fait progresser un club.

- Pilote : club de Régional 3 en France, une seule équipe, les **seniors R3** (la réserve est retirée : D114).
  Nom, ville, effectif : **À COMPLÉTER**.
- Lancement commercial visé : Algérie, d'abord les académies privées (hors V1).
- Caméras et capteurs : hors périmètre. La vidéo du téléphone entre dans la V1
  uniquement pour mesurer les tests.

## 2. Utilisateurs et rôles

| Rôle | Qui | Besoin principal |
|---|---|---|
| Responsable club | Dirigeant ou coordinateur | Gérer club, équipes, saison, invitations, tout voir |
| Entraîneur | 3 éducateurs ou plus | Programmer les entraînements, évaluer son atelier, feuille de match |
| Joueur | Seniors (18 ans et +) | Voir ses entraînements, ses résultats et sa progression |

Une personne peut cumuler plusieurs rôles et plusieurs clubs. Il n'y a pas d'écran de
choix (D74) : l'application ouvre le club rejoint le plus récemment, avec le rôle le plus
élevé que la personne y tient (responsable > entraîneur > joueur). Rôle parent : hors V1 (obligatoire avant toute vente aux académies).
Joueur mineur inscrit : consentement d'un représentant légal, compte en lecture seule.

### Matrice des permissions (vérifiées par le serveur)

| Action | Responsable | Entraîneur | Joueur |
|---|---|---|---|
| Gérer club, équipes, saison | Oui | Non | Non |
| Inviter, attribuer des rôles | Oui | Non | Non |
| Créer / modifier fiches joueurs | Oui | Ses équipes | Non |
| Voir fiches joueurs | Toutes | Ses équipes | La sienne |
| Créer une journée d'évaluation | Oui | Oui | Non |
| Saisir résultats et vidéos | Non | Son atelier | Non |
| Voir résultats d'évaluation | Tous | Ses équipes | Les siens, une fois publiés |
| Voir classement interne | Tous | Ses équipes | Son rang et la liste, une fois publiés |
| Programmer un entraînement ou un match, écrire le bilan, annuler | Oui | Ses équipes | Non |
| Voir les entraînements et les matchs | Tous | Ses équipes | Ceux de ses équipes |
| Remplir la feuille de match | Oui | Ses équipes | Non |
| Voir le catalogue d'exercices, créer et supprimer **ses** exercices (D75) | Les siens | Les siens | Non |
| Partager sa carte de résultats | Non | Non | La sienne, s'il y consent |
| Exporter des données | Oui | Ses équipes | Ses propres données |

## 3. Exigences et critères de recette

Format : *Étant donné… quand… alors…*. Chaque critère doit pouvoir devenir un test.

### Socle
- **S-01 Compte** : création par e-mail, puis invitation au club par lien.
  - Étant donné un lien d'invitation valide, quand une personne crée son compte avec,
    alors elle rejoint le club avec le rôle prévu par l'invitation.
- **S-02 Structure** : club, équipes (seniors R3, réserve), saison active (une seule active).
- **S-03 Club et rôle actifs** : pris automatiquement, sans écran de choix (D74 ; l'écran
  E02 est supprimé). Club = le plus récemment rejoint ; rôle = le plus élevé dans ce club
  (responsable > entraîneur > joueur).
  - Étant donné une personne entraîneur dans le club A, puis devenue joueur dans le
    club B, quand elle se connecte, alors elle est dans le club B en joueur et ne voit
    aucune donnée du club A.
  - Étant donné une personne responsable et joueur du même club, quand elle se connecte,
    alors elle a le menu et les droits du responsable.

### Tableau de bord (M01, partie)
- **M01-F01** : accueil différent pour le staff (E03) et pour le joueur (E04).
- **M01-F03** : alertes sur échéances et données manquantes.
  - Alerte « joueur jamais évalué ».

### Joueurs et fiches (M02)
- **M02-F01 à F04** : fiche avec historique ; résultats par dimension, test et date ;
  état « non évalué » ; le joueur n'accède qu'à ses données. *(Détail : cahier v1.0.)*
- Affichage : mesure brute + unité + marge d'erreur (ex. *sprint 30 m : 4,21 s ± 0,05 s*).
  Jamais de note globale.
- **T07** : étant donné un joueur sans test validé, alors sa fiche affiche « non évalué »
  en gris, jamais une note inventée.
- **XI-01 Classement interne** : rang du joueur dans son équipe pour chaque test
  (« 3e sur 22 au sprint 30 m »).
  - Ne compare que des mesures du même protocole (même version) et de la même journée.
  - Écart entre deux joueurs inférieur à la marge d'erreur → ex aequo.
  - Visible par le joueur seulement une fois la journée publiée.
- **XI-02 Carte partageable** : image aux couleurs de la charte avec mesures brutes et rangs.
  - Partage uniquement à l'initiative du joueur, après consentement explicite enregistré.
  - Aucun logo tiers. Livrée dans les 2 semaines suivant la semaine 0.

### Centre d'évaluation (EVAL)
- **EVAL-F01** : créer une journée et affecter trois groupes. Entraîneur 1 : gardiens et
  défenseurs ; entraîneur 2 : milieux ; entraîneur 3 : attaquants.
- **EVAL-F02** : protocoles versionnés (matériel, dimensions, consignes, tentatives,
  unité, sens « plus haut / plus bas = meilleur », méthode de mesure, erreur type).
  Un protocole utilisé n'est plus modifiable : on crée une nouvelle version.
  Les tests se créent et se versionnent dans l'onglet **« Tests »** de l'écran Évaluations
  (E08, `/evaluations/tests`, D74).
- **EVAL-F03** : saisie sur téléphone avec réseau faible ou coupé, puis synchronisation.
  - Étant donné un téléphone en mode avion, quand l'entraîneur saisit 10 tentatives et
    filme 2 vidéos, puis retrouve le réseau, alors tout est synchronisé sans doublon
    ni perte.
- **EVAL-F04** : dans un duel, chacun des deux joueurs reçoit son propre résultat (E11).
- **EVAL-F05** : rapport individuel et collectif, historique, export (E12).
- **EVAL-F06** : aucun score brut présenté comme étalonné.
- **XI-03 Mesure par vidéo** : sprint et détente mesurés sur vidéo au ralenti (E17).
  Chronométrage à la main refusé pour ces tests. Détails : `TRD.md` §6.
- **T05, T06** : scénarios du cahier v1.0 — **À COMPLÉTER** (recopier ici).

Tests de départ (à valider et signer par les trois éducateurs) : sprint 10 m et
30 m, agilité T-test, détente verticale, conduite de balle chronométrée, passes sur
cible, puis ateliers par poste. **Liste définitive : À COMPLÉTER.**

### Entraînements et calendrier (M05)
- **M05-F01 à F03** : entraînement ou match (date, heure, lieu, objectif ; adversaire et
  domicile pour un match) ; bilan ; annulation ; calendrier de l'équipe (E13).
  Calendrier synchronisé (export iCal) : à préciser.
- Dans l'interface, le mot est **« Entraînement »**, jamais « Séance » (en base, le type
  reste `seance`, D74).
- **XI-09 Écran Entraînement (E16, `/entrainement`, D74)** : la liste des entraînements de
  l'équipe, **à venir** puis **passés** : date, heure, lieu, objectif, bilan, mention
  « annulé ». Le staff a un bouton **« Programmer un entraînement »** ; le joueur voit la
  même liste, en lecture.
  - Étant donné un entraîneur de la réserve, quand il programme un entraînement jeudi
    à 19 h, alors il apparaît dans « À venir » de la réserve et dans son calendrier.
  - Étant donné un joueur de la réserve, alors il voit ces entraînements, sans bouton
    « Programmer un entraînement », et la base refuse qu'il en crée un ; il ne voit pas
    ceux d'une équipe dont il n'est pas, ni ceux d'un autre club.
  - Étant donné un entraînement annulé, alors il reste dans la liste, marqué « annulé ».
  - Étant donné un entraînement passé avec un bilan, alors le bilan s'affiche ; sans
    bilan, la ligne le dit, sans texte inventé.
- **XI-10 Exercices d'entraînement (D75, onglet « Exercices » de E16,
  `/entrainement/exercices`, staff seulement)** : un catalogue d'exercices à durée fixe
  (joueurs min–max, intensité, organisation, déroulement, points de coaching), filtrable
  par catégorie ; le coach indique au départ le nombre de joueurs et l'intensité, la liste
  et un entraînement proposé s'y adaptent ; il crée ses propres exercices.
  - Étant donné 14 joueurs et l'intensité haute, quand l'entraîneur touche « Tactique »,
    alors seuls des exercices tactiques jouables à 14 en intensité haute s'affichent, et
    l'écran dit combien d'autres sont masqués.
  - Étant donné un exercice créé par un entraîneur, alors il apparaît dans « Mes
    exercices » et dans sa catégorie ; aucun autre compte ne le voit (autre entraîneur,
    responsable, joueur, autre club), et la base refuse qu'un joueur en crée un.
  - Étant donné un toucher sur un filtre, l'intensité ou le nombre de joueurs, alors
    l'écran est à jour sans aller-retour au serveur.
- **Supprimé par D74** (29 nov. 2026) : convocations, réponses et motifs d'absence,
  pointage, taux et séries de présence, règle de sélection, message WhatsApp
  (anciennes XI-05, XI-06, XI-07, écrans E14 à E16 de présence). Les données déjà en
  base sont conservées, invisibles.

### Feuille de match
- **XI-08** : composition (titulaires, remplaçants), minutes jouées (entrée/sortie),
  buts, passes décisives, cartons, score. Saisie sur téléphone pendant ou après le match.
  Temps de jeu cumulé visible sur la fiche joueur.

### Transverse
- **XI-04 Notifications web** en plus de l'e-mail.
  - Étant donné un iPhone sans l'app sur l'écran d'accueil, alors E01 affiche l'aide
    « ajouter à l'écran d'accueil ». Recette : notification reçue sur iPhone ET Android.
  - Ce qu'elles annoncent, maintenant qu'il n'y a plus de convocation (D74) :
    **À COMPLÉTER** (question à Nassim).
- **T03** : un joueur ne peut pas ouvrir les données d'un autre (test automatique).
- Isolement entre deux clubs vérifié par tests automatiques.
- Journal d'audit des accès aux fiches, aux vidéos et des modifications sensibles.
- Interface intégralement en français (règle L1).

## 4. Protocole de preuve (pilote R3)

| Date | Journée | Rôle |
|---|---|---|
| ~24 janv. 2027 | Mise en service | Consentements, premiers entraînements programmés |
| 24 févr. 2027 | Essai à blanc | Rodage + 1re mesure du test-retest (≥ 4 joueurs) |
| 3 mars 2027 | Semaine 0 | Référence de chaque joueur |
| 14 avr. 2027 | Retest 1 | Première mesure de progression |
| 26 mai 2027 | Retest 2 | Bilan de fin de saison |

Indicateurs : résultats des tests (progrès > erreur), temps de jeu, points par match,
buts encaissés, classement (suivis sans objectif). Le taux de présence et les réponses
aux convocations ne sont plus mesurés : supprimés par D74.

Règles de lecture : progrès si écart > 2 × erreur type, sinon « incertain » (orange).
Résultats d'équipe en **médiane**, avec le nombre de joueurs mesurés aux deux dates.
L'erreur type de chaque test = variation entre essai à blanc et semaine 0.

## 5. Hors périmètre V1 (ne pas coder)

Arabe et RTL · rôle parent · caméras et capteurs · import de vidéos de match (V1.1) ·
M06 analyse vidéo IA · M03 tactique · M04 performance physique · M09 missions/XP ·
suivi de présence (convocations, pointage, taux, séries, sélection : supprimé par D74) ·
messages WhatsApp · P01 Shorts hors du club (l'espace supporter est entré, D86, avec un compte supporter, les vidéos et notifications du club : D87 ; ses actus se font toutes seules : D88 ; l'Actu football montre 3 actus de L'Équipe, les classements et les journées des grands championnats : D93, et « Mon équipe », le dernier match et le prochain de l'équipe choisie : D94 ; ses Shorts, envoyés par le responsable, avec J'aime et Partager : D89 ; les Shorts des clubs publiés vus des autres clubs, sur leur page à onglets Club et Shorts : D92) · M07 administration/finances ·
M08 santé/nutrition (sauf le module Santé du joueur, `/sante`, au joueur seul : D83, D84, D122, D124 ; pouls au doigt : D137) · propositions de protocoles par IA · application installée (stores) · autres rôles (préparateur, santé,
communication ; le visiteur sans compte : D87 lui préfère un compte supporter, qui n'est pas membre du club).

Règle : aucun ajout de fonction pendant les paliers sans retirer une fonction de même taille.
