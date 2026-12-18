/**
 * Les bulles ⓘ des indicateurs (D106) : un nom et une explication courte par
 * indicateur, en français simple. Textes de l'interface (règle L1), branchés
 * dans `fr.ts` sous `textes.indicateurs`.
 *
 * Règles de rédaction (vérifiées par `tests/unit/indicateurs.test.ts`) :
 *  - 1 à 3 phrases, 300 signes au plus ;
 *  - jamais « sur 100 » ni « radar » (CLAUDE.md) ;
 *  - la note sur 99 est « saisie par le staff », jamais calculée (D67) ;
 *  - « incertain » = écart inférieur à 2 × l'erreur type du protocole.
 *
 * Un concept = un identifiant : le même ⓘ sert partout où l'indicateur paraît.
 * Textes relus contre le code qui calcule chaque indicateur (10 déc. 2026).
 */

export type TexteIndicateur = { readonly nom: string; readonly texte: string };

export const indicateurs = {
  /** Le début de l'étiquette du bouton : « En savoir plus : <nom> ». */
  aide: "En savoir plus",
  fermer: "Fermer",

  entrees: {
    // --- Statistiques du club (bilan et classements internes) : vouvoiement du staff
    "stats.joues": {
      nom: "Matchs joués",
      texte:
        "Les matchs du club, toutes équipes confondues, dont le score final est saisi. Un match annulé ou sans score n'est pas compté : ce n'est pas un 0-0, il n'est pas encore renseigné.",
    },
    "stats.gagnes": {
      nom: "Victoires (G)",
      texte:
        "Les matchs joués où le club a marqué plus de buts qu'il n'en a encaissé, d'après les scores saisis.",
    },
    "stats.nuls": {
      nom: "Nuls (N)",
      texte: "Les matchs joués terminés sur un score d'égalité, 0-0 compris, d'après les scores saisis.",
    },
    "stats.perdus": {
      nom: "Défaites (P)",
      texte:
        "Les matchs joués où le club a encaissé plus de buts qu'il n'en a marqué, d'après les scores saisis.",
    },
    "stats.butsPour": {
      nom: "Buts pour (BP)",
      texte:
        "Le total des buts marqués par le club dans les matchs joués, additionnés depuis les scores saisis.",
    },
    "stats.butsContre": {
      nom: "Buts contre (BC)",
      texte:
        "Le total des buts encaissés par le club dans les matchs joués, additionnés depuis les scores saisis.",
    },
    "stats.difference": {
      nom: "Différence de buts (DB)",
      texte:
        "Les buts pour moins les buts contre. Positive, le club a marqué plus qu'il n'a encaissé ; négative, c'est l'inverse.",
    },
    "stats.points": {
      nom: "Points (Pts)",
      texte:
        "3 points par victoire, 1 par nul, 0 par défaite, sur les matchs joués de toutes les équipes du club. C'est un bilan du club, pas sa place en championnat : celle-ci se lit dans le Classement, recopié de la FFF.",
    },
    "stats.seriesSans": {
      nom: "Matchs sans encaisser, sans marquer",
      texte:
        "Deux totaux : les matchs joués sans but encaissé, et ceux sans but marqué. Ce ne sont pas des séries d'affilée : ces matchs peuvent être éloignés dans la saison.",
    },
    "stats.buteurs": {
      nom: "Buteurs",
      texte:
        "Les joueurs qui ont marqué, d'après les feuilles de match ; ceux à zéro n'apparaissent pas. À égalité, celui qui a joué le moins de matchs passe devant, puis l'ordre alphabétique. Les matchs annulés ne comptent pas.",
    },
    "stats.passeurs": {
      nom: "Passeurs",
      texte:
        "Les joueurs qui ont fait au moins une passe décisive, d'après les feuilles de match. À égalité, celui qui a joué le moins de matchs passe devant, puis l'ordre alphabétique. Les matchs annulés ne comptent pas.",
    },
    "stats.tempsDeJeu": {
      nom: "Temps de jeu",
      texte:
        "Les minutes jouées, de la minute d'entrée à la minute de sortie notées sur la feuille de match. Sans sortie notée, on compte jusqu'à la 90e : les arrêts de jeu ne sont pas comptés. Sur la feuille sans entrer en jeu : 0 minute.",
    },
    "stats.cartons": {
      nom: "Cartons",
      texte:
        "Les cartons jaunes et rouges notés sur les feuilles de match, additionnés. À égalité, celui qui a le plus de rouges passe devant, puis l'ordre alphabétique.",
    },
    "stats.totalVu": {
      nom: "Total de ce que vous voyez",
      texte:
        "La somme des lignes que vous avez le droit de voir. Un entraîneur ne voit que les joueurs de ses équipes : son total est celui de ses équipes, pas forcément celui du club.",
    },

    // --- Classement de la poule (D85)
    "classement.tableau": {
      nom: "Classement de la poule",
      texte:
        "Le classement officiel de la poule, relevé sur le site de la FFF à la date indiquée : recopié à la main par le responsable du club, ou lu par l'IA d'Anthropic quand il appuie sur « Actualiser depuis la FFF ». CLUB XI ne le calcule pas : en cas d'écart, la FFF fait foi. La ligne du club est en vert.",
    },

    // --- Effectif (D67, D100)
    "effectif.noteGenerale": {
      nom: "Note générale",
      texte:
        "Une note de 1 à 99 saisie par le staff, datée du jour et signée de son auteur. Elle n'est jamais calculée depuis les mesures des tests. Chaque nouvelle note s'ajoute à l'historique sans effacer l'ancienne.",
    },
    "effectif.noteQualite": {
      nom: "Note d'une qualité",
      texte:
        "Une note de 1 à 99 pour une qualité (rapidité, tirs, passes…), saisie par le staff et datée. Le « +1 » ou « −2 » à côté la compare à la note d'avant. Elle n'est jamais calculée : les mesures des tests s'affichent à part, avec leur marge.",
    },
    "effectif.forme": {
      nom: "Forme",
      texte:
        "Une observation du staff en cinq niveaux, de « Très mauvais » à « Excellent ». La date « Observé le » est celle du dernier changement de l'état du joueur. En gris « non renseigné » si personne ne l'a notée.",
    },
    "effectif.moral": {
      nom: "Moral",
      texte:
        "Une observation du staff en cinq niveaux, de « Très mauvais » à « Excellent ». La date « Observé le » est celle du dernier changement de l'état du joueur. En gris « non renseigné » si personne ne l'a noté.",
    },
    "effectif.disponibilite": {
      nom: "Disponibilité",
      texte:
        "L'état noté par le staff : disponible, blessé, malade, suspendu, absent ou en reprise, avec la date de reprise prévue s'il y en a une. Aucun diagnostic ni antécédent médical n'est enregistré.",
    },
    "effectif.scoreComportement": {
      nom: "Score comportemental",
      texte:
        "La somme des points des faits notés par le staff sur les 12 derniers mois : absence non prévenue 2, comportement inadapté 3, carton jaune 1, carton rouge 3. Plus il est bas, mieux c'est ; 0 veut dire aucun fait. Ce n'est ni une note ni un classement.",
    },

    // --- Évaluations (mesures brutes)
    "evaluation.mesure": {
      nom: "Mesure",
      texte:
        "La valeur brute du test, avec son unité et sa marge d'erreur (±). S'il y a plusieurs essais, c'est le meilleur essai valide qui compte ; un essai écarté ne compte pas. Sans mesure valide, le test reste « non évalué » (gris).",
    },
    "evaluation.erreurType": {
      nom: "Marge d'erreur",
      texte:
        "L'écart normal entre deux mesures de la même chose, relevé entre l'essai à blanc et la semaine 0 (son nom technique : l'erreur type). Elle est arrondie au-dessus, pour ne pas faire paraître la mesure plus sûre. Tant qu'elle est estimée, aucun progrès n'est annoncé.",
    },
    "evaluation.rang": {
      nom: "Rang",
      texte:
        "La place du joueur dans son équipe, sur le même test et la même journée. Seuls passent devant ceux qui font mieux de plus que la marge d'erreur du test ; plus proches, on est ex aequo. Pas de rang à moins de deux joueurs mesurés.",
    },
    "evaluation.lecture": {
      nom: "Progrès, recul ou incertain",
      texte:
        "On compare à la mesure précédente du même test, dans la même version. Progrès (vert) ou recul (rouge) seulement si l'écart dépasse 2 × l'erreur type, la marge d'erreur du test ; en dessous : « incertain » (orange). Rien n'est lu tant que cette marge est estimée.",
    },
    "evaluation.mediane": {
      nom: "Médiane du groupe",
      texte:
        "La valeur du milieu : la moitié des joueurs mesurés fait mieux, l'autre moitié moins bien. Un seul chrono raté ne la tire pas, contrairement à une moyenne. « La fois d'avant » ne compte que les joueurs mesurés aux deux dates.",
    },

    // --- Statistiques d'un joueur (feuilles de match)
    "joueur.minutes": {
      nom: "Minutes jouées",
      texte:
        "Les minutes jouées sur toutes les feuilles de match, de la minute d'entrée à la minute de sortie. Sans sortie notée, on compte jusqu'à la 90e. Les matchs annulés ne comptent pas.",
    },
    "joueur.matchs": {
      nom: "Matchs joués",
      texte:
        "Les matchs où le joueur est entré en jeu, d'après la feuille de match. Être sur la feuille sans entrer ne compte pas, et les matchs annulés non plus.",
    },
    "joueur.buts": {
      nom: "Buts",
      texte:
        "Les buts notés à son nom sur les feuilles de match remplies par le staff, hors matchs annulés.",
    },
    "joueur.passes": {
      nom: "Passes décisives",
      texte:
        "Les passes décisives notées à son nom sur les feuilles de match remplies par le staff, hors matchs annulés.",
    },
    "joueur.titularisations": {
      nom: "Titularisations",
      texte:
        "Les matchs où le joueur est noté titulaire, dans le onze de départ, sur la feuille de match remplie par le staff. Les matchs annulés ne comptent pas.",
    },
    "joueur.cartons": {
      nom: "Cartons",
      texte:
        "Les cartons jaunes et rouges notés à son nom sur les feuilles de match, hors matchs annulés.",
    },

    // --- XI Évolution (espace du joueur, tutoiement)
    "evolution.testsPasses": {
      nom: "Tests mesurés",
      texte:
        "Le nombre de tests où tu as au moins une mesure valide, publiée par le staff. Deux versions d'un même test comptent comme deux tests.",
    },
    "evolution.progres": {
      nom: "En progrès",
      texte:
        "Les tests où ta dernière mesure bat la précédente de plus de 2 × l'erreur type, la marge d'erreur du test. En dessous, l'écart peut venir de la mesure elle-même. Tant que cette marge est estimée, rien n'est compté.",
    },
    "evolution.incertains": {
      nom: "Incertains",
      texte:
        "Les tests où l'écart avec ta mesure précédente ne dépasse pas 2 × l'erreur type, la marge d'erreur du test. Dans un sens ou dans l'autre, on ne peut pas conclure : l'écart peut venir de la mesure elle-même.",
    },
    "evolution.journees": {
      nom: "Journées",
      texte:
        "Le nombre de journées d'évaluation, à des dates différentes, où tu as au moins une mesure valide publiée.",
    },
    "evolution.rangEquipe": {
      nom: "Rang dans l'équipe",
      texte:
        "Ta place dans ton équipe à ta dernière journée, test par test, avec ton meilleur rang en grand. Seuls te passent devant ceux qui font mieux de plus que la marge d'erreur du test ; plus proches, vous êtes ex aequo.",
    },
    "evolution.courbe": {
      nom: "Ma courbe",
      texte:
        "Chaque point est une mesure, avec sa barre de marge d'erreur (±). Le haut, c'est toujours mieux : pour un temps, l'axe est retourné. Une courbe ne mélange jamais deux versions d'un test.",
    },

    // --- XI Quête (D79, D80) : des jours de travail, jamais une note
    "quete.rang": {
      nom: "Rang",
      texte:
        "Le rang suit ton palier : E (paliers 1 et 2), D (3 et 4), C (5 et 6), B (7), A (8 et 9), S (10). Il dit le volume de travail fait, pas ton niveau : ce n'est pas une note.",
    },
    "quete.palier": {
      nom: "Palier",
      texte:
        "De 1 à 10. Tu montes d'un palier après 10 quêtes validées (paliers 1 à 4), 14 (5 à 7), puis 18 (8 et 9) ; à 30 jours de série, un palier est offert si ta barre est à moitié pleine. Un jour manqué ne le fait jamais descendre.",
    },
    "quete.serie": {
      nom: "Série",
      texte:
        "Les jours d'affilée avec une quête validée. Un jour de repos déclaré par semaine la garde ; un jour passé sans rien la remet à zéro, sans toucher au palier. Aujourd'hui ne casse rien tant que la journée n'est pas finie.",
    },
    "quete.xp": {
      nom: "XP",
      texte:
        "Tes points de quête : les XP des exercices faits × (1 + palier × 0,1) × le bonus de série (×1,1 dès 3 jours, jusqu'à ×2,5 dès 100), plus les quêtes bonus. Recalculés à chaque affichage, ils comptent le travail fait, pas ton niveau.",
    },
    "quete.avancement": {
      nom: "Exercices faits",
      texte:
        "Le nombre d'exercices cochés aujourd'hui sur le total de la quête du jour. Il se compte dans ton téléphone et ne part nulle part avant la validation. Ce n'est pas une note : tout cocher, c'est la quête.",
    },
    "quete.bonus": {
      nom: "Quêtes bonus",
      texte:
        "Le nombre de quêtes bonus cochées aujourd'hui. Facultatives : leur XP s'ajoute à celle de la quête du jour quand elle est validée, elles ne la remplacent jamais.",
    },
    "quete.statsXp": {
      nom: "XP gagnée",
      texte:
        "L'XP des quêtes validées sur la période choisie (jour, semaine du lundi au dimanche, ou mois), bonus compris. Elle compte le travail fait, pas ton niveau.",
    },
    "quete.statsValidees": {
      nom: "Quêtes validées",
      texte: "Le nombre de jours de la période où tu as validé ta quête en entier. Un jour de repos n'en est pas un.",
    },
    "quete.statsExercices": {
      nom: "Exercices faits",
      texte: "Le nombre d'exercices cochés dans les quêtes validées de la période.",
    },
    "quete.statsBonus": {
      nom: "Quêtes bonus",
      texte: "Le nombre de quêtes bonus faites avec une quête validée sur la période.",
    },
    "quete.statsAxes": {
      nom: "Axes travaillés",
      texte:
        "La somme des points d'axe (force, explosivité, endurance, vitesse, agilité, mobilité) des exercices faits sur la période. Des barres de volume de travail, pas une note.",
    },
    "quete.decompte": {
      nom: "Temps restant",
      texte:
        "Le temps qui reste avant minuit, heure de Paris : une quête validée compte pour le jour de Paris. Après minuit, une journée sans quête ni repos posé remet la série à zéro.",
    },
    "course.duree": {
      nom: "Durée",
      texte:
        "Le chrono de la course, depuis le départ, sans les pauses. Il continue tant que la page est ouverte ; il est gardé dans ton téléphone si Safari recharge la page.",
    },
    "course.distance": {
      nom: "Distance",
      texte:
        "Mesurée par le GPS du téléphone, point par point. Les points moins précis que 25 m et les sauts impossibles sont écartés. Une partie faite sans GPS (téléphone verrouillé) est comptée en ligne droite et dite estimée.",
    },
    "course.allure": {
      nom: "Allure",
      texte:
        "Le temps pour faire un kilomètre : sur les 30 dernières secondes pendant la course, la durée de déplacement divisée par la distance au bilan. Plus le chiffre est petit, plus tu vas vite.",
    },
    "course.deplacement": {
      nom: "Durée de déplacement",
      texte:
        "Le temps où tu avançais vraiment : sans les pauses, ni les arrêts (feu rouge, lacets). C'est elle qui est comparée au temps de l'objectif du footing.",
    },
    "course.denivele": {
      nom: "Dénivelé positif",
      texte:
        "Le total des montées, d'après l'altitude que donne le téléphone, lissée, en ne comptant une montée qu'au-delà de 3 m. Le GPS mesure l'altitude moins bien que la distance : c'est un ordre de grandeur. « — » si le téléphone ne donne pas l'altitude.",
    },
    "quete.classement": {
      nom: "Classement de la quête",
      texte:
        "Les totaux de chacun dans ton équipe et le club : points, points de la semaine (depuis lundi), série, quêtes validées. À égalité, même place. Nom et photo seulement si le joueur l'accepte ; tes journées et tes tests restent à toi.",
    },

    // --- Santé (D83, D84) : au joueur seul
    "sante.kcalJour": {
      nom: "Kcal du jour",
      texte:
        "La somme des kcal des repas que tu as notés pour aujourd'hui. Toi seul les vois : ni ton entraîneur, ni le club, ni le classement.",
    },
    "sante.estimation": {
      nom: "Estimation par photo",
      texte:
        "Avec ton accord, une intelligence artificielle propose les kcal du repas d'après la photo, avec une fourchette de ± 30 %. Ce n'est pas une mesure : corrige-la si tu sais mieux. La photo n'est gardée ni par le club ni par l'application.",
    },
    "sante.poids": {
      nom: "Poids",
      texte:
        "Ta dernière pesée, en kg, telle que tu l'as saisie (une par jour). La courbe montre tes 10 dernières pesées. Toi seul la vois.",
    },
    "sante.imc": {
      nom: "IMC",
      texte:
        "Ton poids (kg) divisé par ta taille (m) au carré : une valeur brute, sans catégorie. Chez un sportif, il ne sépare pas le muscle de la graisse.",
    },
    "sante.eau": {
      nom: "Eau du jour",
      texte:
        "La somme des verres que tu as notés aujourd'hui, en litres, face à l'objectif que tu as choisi. Ce que tu as bu sans le noter n'y est pas.",
    },
    "sante.sommeil": {
      nom: "Durée de la nuit",
      texte:
        "Le temps entre ton heure de coucher et ton heure de lever, telles que tu les as notées. Ce n'est pas le temps endormi : l'endormissement et les réveils n'y sont pas retirés.",
    },
    "sante.pouls": {
      nom: "Pouls au doigt",
      texte:
        "Les battements par minute comptés par la caméra pendant 30 secondes, doigt sur l'objectif et le flash. La marge (±) dit de combien la mesure peut se tromper ; un signal irrégulier est dit « incertain », sans chiffre. Ce n'est pas un appareil médical.",
    },

    // --- Labo vidéo
    "labo.hauteur": {
      nom: "Hauteur de détente",
      texte:
        "Calculée depuis le temps passé en l'air, compté image par image entre le décollage et l'atterrissage. Chaque marque peut se tromper d'une image : d'où la marge (±), plus petite quand la vidéo a plus d'images par seconde. En dessous de 120 images par seconde, la vidéo est refusée.",
    },

    // --- Entraînement
    "entrainement.intensite": {
      nom: "Intensité",
      texte:
        "Basse, moyenne ou haute : l'effort demandé par l'exercice, indiqué dans la fiche de l'exercice. Elle sert aussi de filtre pour choisir les exercices de la séance.",
    },
    "entrainement.dureeTotale": {
      nom: "Durée totale",
      texte:
        "La somme des durées des exercices gardés dans la séance, en minutes. Chaque exercice a une durée fixe, récupérations comprises ; un exercice n'est compté qu'une fois.",
    },
  },
} as const satisfies {
  aide: string;
  fermer: string;
  entrees: Record<string, TexteIndicateur>;
};

/** L'identifiant d'un indicateur : `<KpiInfo id="stats.points" />`. */
export type IdIndicateur = keyof typeof indicateurs.entrees;
