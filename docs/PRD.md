# CLUB XI — PRD (exigences produit) V1

Source : Document de cadrage V2 du 24 novembre 2026. Référence détaillée : *Cahier des
charges fonctionnel et technique v1.0* du 18 novembre 2026 (à déposer dans
`docs/reference/`). Les identifiants M02-F01, EVAL-F03… renvoient à ce cahier ;
les exigences nouvelles portent le préfixe XI.

> Les mentions **À COMPLÉTER** signalent une information absente du cadrage.
> Claude ne doit pas l'inventer : il demande à Nassim.

## 1. Objet

La V1 mesure l'effectif d'un club, organise ses évaluations, suit la présence et tient
la feuille de match. Elle sert de point de départ chiffré au pilote du club R3 :
prouver, chiffres à l'appui, que CLUB XI fait progresser un club.

- Pilote : club de Régional 3 en France, équipes **seniors R3** et **réserve**.
  Nom, ville, effectif : **À COMPLÉTER**.
- Lancement commercial visé : Algérie, d'abord les académies privées (hors V1).
- Caméras et capteurs : hors périmètre. La vidéo du téléphone entre dans la V1
  uniquement pour mesurer les tests.

## 2. Utilisateurs et rôles

| Rôle | Qui | Besoin principal |
|---|---|---|
| Responsable club | Dirigeant ou coordinateur | Gérer club, équipes, saison, invitations, tout voir |
| Entraîneur | 3 éducateurs ou plus | Convoquer, pointer, évaluer son atelier, feuille de match |
| Joueur | Seniors (18 ans et +) | Répondre aux convocations, voir ses résultats et sa progression |

Une personne peut cumuler plusieurs rôles et plusieurs clubs ; elle choisit son contexte
actif. Rôle parent : hors V1 (obligatoire avant toute vente aux académies).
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
| Créer séance, convoquer | Oui | Ses équipes | Non |
| Régler la règle de sélection | Oui | Ses équipes | Non |
| Répondre à une convocation | Non | Non | Les siennes |
| Pointer la présence | Oui | Ses équipes | Non |
| Remplir la feuille de match | Oui | Ses équipes | Non |
| Partager sa carte de résultats | Non | Non | La sienne, s'il y consent |
| Exporter des données | Oui | Ses équipes | Ses propres données |

## 3. Exigences et critères de recette

Format : *Étant donné… quand… alors…*. Chaque critère doit pouvoir devenir un test.

### Socle
- **S-01 Compte** : création par e-mail, puis invitation au club par lien.
  - Étant donné un lien d'invitation valide, quand une personne crée son compte avec,
    alors elle rejoint le club avec le rôle prévu par l'invitation.
- **S-02 Structure** : club, équipes (seniors R3, réserve), saison active (une seule active).
- **S-03 Contexte** : changement explicite de club et de rôle actif (E02).
  - Étant donné un utilisateur entraîneur dans le club A et joueur dans le club B, quand
    il choisit le club B, alors il ne voit plus aucune donnée du club A.

### Tableau de bord (M01, partie)
- **M01-F01** : accueil différent pour le staff (E03) et pour le joueur (E04).
- **M01-F03** : alertes sur échéances et données manquantes.
  - Alerte « joueur jamais évalué » ; alerte « convocation sans réponse ».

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

Bibliothèque de départ (à valider et signer par les trois éducateurs) : sprint 10 m et
30 m, agilité T-test, détente verticale, conduite de balle chronométrée, passes sur
cible, puis ateliers par poste. **Liste définitive : À COMPLÉTER.**

### Entraînements et présence (M05)
- **M05-F01 à F03** : séance ou match ; convocation ; réponse avec motif ; pointage réel ;
  bilan ; calendrier synchronisé.
- Taux de présence par joueur et par équipe, sur 4 semaines glissantes et sur la saison.
- Motifs d'absence (liste fermée) : travail ou horaires, blessé, transport, raison
  personnelle, autre.
- **XI-04 Notifications web** en plus de l'e-mail.
  - Étant donné un iPhone sans l'app sur l'écran d'accueil, alors E01 affiche l'aide
    « ajouter à l'écran d'accueil ». Recette : notification reçue sur iPhone ET Android.
- **XI-05 Lien WhatsApp** : chaque convocation produit un message prêt à partager avec
  le lien de réponse (lien `wa.me`, gratuit). API WhatsApp Business : hors V1.
- **XI-06 Séries de présence** : nombre de séances suivies d'affilée, visible par le
  joueur et l'équipe. Une absence justifiée « blessé » ne casse pas la série.
- **XI-07 Règle de sélection** : l'entraîneur fixe un seuil (ex. 70 % sur 4 semaines).
  Chaque joueur voit où il en est. La décision finale reste à l'entraîneur
  (l'app n'empêche jamais une convocation). Seuil réel : **À COMPLÉTER**.

### Feuille de match
- **XI-08** : composition (titulaires, remplaçants), minutes jouées (entrée/sortie),
  buts, passes décisives, cartons, score. Saisie sur téléphone pendant ou après le match.
  Temps de jeu cumulé visible sur la fiche joueur.

### Transverse
- **T03** : un joueur ne peut pas ouvrir les données d'un autre (test automatique).
- Isolement entre deux clubs vérifié par tests automatiques.
- Journal d'audit des accès aux fiches, aux vidéos et des modifications sensibles.
- Interface intégralement en français (règle L1).

## 4. Protocole de preuve (pilote R3)

| Date | Journée | Rôle |
|---|---|---|
| ~24 janv. 2027 | Mise en service | Consentements, suivi de présence réel |
| 24 févr. 2027 | Essai à blanc | Rodage + 1re mesure du test-retest (≥ 4 joueurs) |
| 3 mars 2027 | Semaine 0 | Référence de chaque joueur |
| 14 avr. 2027 | Retest 1 | Première mesure de progression |
| 26 mai 2027 | Retest 2 | Bilan de fin de saison |

Indicateurs : taux de présence (objectif 75 % au 26 mai), réponses aux convocations
(objectif ≥ 80 %), résultats des tests (progrès > erreur), temps de jeu, points par
match, buts encaissés, classement (suivis sans objectif).

Règles de lecture : progrès si écart > 2 × erreur type, sinon « incertain » (orange).
Résultats d'équipe en **médiane**, avec le nombre de joueurs mesurés aux deux dates.
L'erreur type de chaque test = variation entre essai à blanc et semaine 0.

## 5. Hors périmètre V1 (ne pas coder)

Arabe et RTL · rôle parent · caméras et capteurs · import de vidéos de match (V1.1) ·
M06 analyse vidéo IA · M03 tactique · M04 performance physique · M09 missions/XP
(seules les séries entrent en V1) · API WhatsApp Business · P01 Shorts et espace
supporter · M07 administration/finances · M08 santé/nutrition · propositions de
protocoles par IA · application installée (stores) · autres rôles (préparateur, santé,
communication, visiteur).

Règle : aucun ajout de fonction pendant les paliers sans retirer une fonction de même taille.
