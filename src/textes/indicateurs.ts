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
 * Textes provisoires, justes sur le fond, à polir par la relecture.
 */

export type TexteIndicateur = { readonly nom: string; readonly texte: string };

export const indicateurs = {
  /** Le début de l'étiquette du bouton : « En savoir plus : <nom> ». */
  aide: "En savoir plus",
  fermer: "Fermer",

  entrees: {
    // --- Statistiques du club (bilan et classements internes)
    "stats.joues": {
      nom: "Matchs joués",
      texte:
        "Les matchs terminés dont le score est saisi. Un match sans score n'est pas compté : il n'est pas encore renseigné.",
    },
    "stats.gagnes": {
      nom: "Victoires (G)",
      texte: "Les matchs joués où le club a marqué plus de buts qu'il n'en a encaissé.",
    },
    "stats.nuls": {
      nom: "Nuls (N)",
      texte: "Les matchs joués terminés sur un score d'égalité.",
    },
    "stats.perdus": {
      nom: "Défaites (P)",
      texte: "Les matchs joués où le club a encaissé plus de buts qu'il n'en a marqué.",
    },
    "stats.butsPour": {
      nom: "Buts pour (BP)",
      texte: "Le total des buts marqués par le club dans les matchs joués, d'après les scores saisis.",
    },
    "stats.butsContre": {
      nom: "Buts contre (BC)",
      texte: "Le total des buts encaissés par le club dans les matchs joués, d'après les scores saisis.",
    },
    "stats.difference": {
      nom: "Différence de buts (DB)",
      texte:
        "Les buts pour moins les buts contre. Positive, le club a marqué plus qu'il n'a encaissé.",
    },
    "stats.points": {
      nom: "Points (Pts)",
      texte:
        "3 points par victoire, 1 par nul, 0 par défaite, comme en championnat. C'est le bilan du club seul, pas sa place dans la poule.",
    },
    "stats.seriesSans": {
      nom: "Matchs sans encaisser, sans marquer",
      texte:
        "Le nombre de matchs joués terminés sans but encaissé, et sans but marqué. Ce sont des totaux, pas des séries de matchs d'affilée.",
    },
    "stats.buteurs": {
      nom: "Buteurs",
      texte:
        "Les joueurs qui ont marqué, d'après les feuilles de match remplies par le staff. À égalité, celui qui a joué le moins de matchs passe devant.",
    },
    "stats.passeurs": {
      nom: "Passeurs",
      texte:
        "Les joueurs qui ont fait une passe décisive, d'après les feuilles de match. À égalité, celui qui a joué le moins de matchs passe devant.",
    },
    "stats.tempsDeJeu": {
      nom: "Temps de jeu",
      texte:
        "Les minutes jouées, de la minute d'entrée à la minute de sortie notées sur la feuille de match. Sans sortie notée, on compte jusqu'à la 90e : les arrêts de jeu ne sont pas notés.",
    },
    "stats.cartons": {
      nom: "Cartons",
      texte:
        "Les cartons jaunes et rouges notés sur les feuilles de match. À égalité, celui qui a le plus de rouges passe devant.",
    },
    "stats.totalVu": {
      nom: "Total de ce que vous voyez",
      texte:
        "La somme des lignes affichées. Un entraîneur voit les joueurs de ses équipes : ce total peut être plus petit que celui du club.",
    },

    // --- Classement de la poule (D85)
    "classement.tableau": {
      nom: "Classement de la poule",
      texte:
        "Le classement officiel, recopié à la main du site de la FFF par le responsable, à la date du relevé. CLUB XI ne le calcule pas : en cas d'écart, la FFF fait foi.",
    },

    // --- Effectif (D67, D100)
    "effectif.noteGenerale": {
      nom: "Note générale",
      texte:
        "Une note de 1 à 99 saisie par le staff, datée et signée. Elle n'est jamais calculée depuis les mesures, et les anciennes restent dans l'historique.",
    },
    "effectif.noteQualite": {
      nom: "Note d'une qualité",
      texte:
        "Une note de 1 à 99 pour une qualité observée, saisie par le staff et datée. Elle n'est jamais calculée : les mesures des tests s'affichent à part, avec leur marge.",
    },
    "effectif.forme": {
      nom: "Forme",
      texte:
        "Une observation du staff, de 1 (très mauvaise) à 5 (excellente), datée du jour de la saisie. Vide si personne ne l'a observée.",
    },
    "effectif.moral": {
      nom: "Moral",
      texte:
        "Une observation du staff, de 1 (très mauvais) à 5 (excellent), datée du jour de la saisie. Vide si personne ne l'a observé.",
    },
    "effectif.disponibilite": {
      nom: "Disponibilité",
      texte:
        "Disponible, blessé, malade, suspendu, absent ou en reprise, avec la date de reprise prévue. Aucun diagnostic ni antécédent médical n'est enregistré.",
    },
    "effectif.scoreComportement": {
      nom: "Score comportemental",
      texte:
        "La somme des points des faits notés sur 12 mois : absence non prévenue 2, comportement inadapté 3, carton jaune 1, carton rouge 3. 0 veut dire aucun fait ; ce n'est ni une note ni un classement.",
    },

    // --- Évaluations (mesures brutes)
    "evaluation.mesure": {
      nom: "Mesure",
      texte:
        "La valeur brute du test, avec son unité et sa marge d'erreur (±). Quand il y a plusieurs essais, c'est le meilleur essai valide qui compte.",
    },
    "evaluation.erreurType": {
      nom: "Marge d'erreur",
      texte:
        "L'erreur type du protocole : l'écart qu'on trouve en mesurant deux fois la même chose. Elle est arrondie au-dessus, pour ne jamais faire croire la mesure plus sûre qu'elle n'est.",
    },
    "evaluation.rang": {
      nom: "Rang",
      texte:
        "La place parmi les joueurs mesurés le même jour sur le même test. Si l'écart tient dans la marge d'erreur, ils sont ex aequo ; il faut au moins deux joueurs mesurés.",
    },
    "evaluation.lecture": {
      nom: "Progrès, recul ou incertain",
      texte:
        "On compare à la mesure précédente du même test, dans la même version. Progrès ou recul seulement si l'écart dépasse 2 × l'erreur type ; en dessous, c'est incertain.",
    },
    "evaluation.mediane": {
      nom: "Médiane du groupe",
      texte:
        "La moitié du groupe fait mieux que cette valeur. C'est la médiane, pas la moyenne : un seul chrono raté ne la tire pas.",
    },

    // --- Statistiques d'un joueur (feuilles de match)
    "joueur.minutes": {
      nom: "Minutes jouées",
      texte:
        "De la minute d'entrée à la minute de sortie, sur chaque feuille de match. Sans sortie notée, on compte jusqu'à la 90e.",
    },
    "joueur.matchs": {
      nom: "Matchs joués",
      texte:
        "Les matchs où le joueur est entré en jeu, d'après la feuille de match. Être sur la feuille sans entrer ne compte pas.",
    },
    "joueur.buts": {
      nom: "Buts",
      texte: "Les buts notés à son nom sur les feuilles de match remplies par le staff.",
    },
    "joueur.passes": {
      nom: "Passes décisives",
      texte: "Les passes décisives notées à son nom sur les feuilles de match remplies par le staff.",
    },
    "joueur.cartons": {
      nom: "Cartons",
      texte: "Les cartons jaunes et rouges notés à son nom sur les feuilles de match.",
    },

    // --- XI Évolution (espace du joueur, tutoiement)
    "evolution.testsPasses": {
      nom: "Tests mesurés",
      texte: "Le nombre de tests différents où tu as au moins une mesure publiée par le staff.",
    },
    "evolution.progres": {
      nom: "En progrès",
      texte:
        "Les tests où ta dernière mesure est meilleure que la précédente de plus de 2 × l'erreur type. En dessous, l'écart peut venir du bruit de mesure.",
    },
    "evolution.incertains": {
      nom: "Incertains",
      texte:
        "Les tests où l'écart avec ta mesure précédente est inférieur à 2 × l'erreur type : on ne peut pas le distinguer du bruit de mesure.",
    },
    "evolution.journees": {
      nom: "Journées",
      texte: "Le nombre de journées d'évaluation, à des dates différentes, où tu as au moins une mesure publiée.",
    },
    "evolution.rangEquipe": {
      nom: "Rang dans l'équipe",
      texte:
        "Ta place à la dernière journée, test par test, parmi les joueurs mesurés. Trop proches pour être départagés, vous êtes ex aequo.",
    },
    "evolution.courbe": {
      nom: "Ma courbe",
      texte:
        "Chaque point est une mesure, avec sa marge (± l'erreur type). Plus haut, c'est mieux : pour un temps, l'axe est retourné. Une courbe ne mélange jamais deux versions d'un test.",
    },

    // --- XI Quête (D79, D80) : des jours de travail, jamais une note
    "quete.rang": {
      nom: "Rang",
      texte:
        "Le rang suit ton palier : E (paliers 1 et 2), D (3 et 4), C (5 et 6), B (7), A (8 et 9), S (10). Il compte le travail fait, ce n'est pas une note.",
    },
    "quete.palier": {
      nom: "Palier",
      texte:
        "De 1 à 10. Tu montes d'un palier après 10 quêtes validées, puis 14, puis 18 aux paliers hauts. Un jour manqué ne le fait jamais descendre.",
    },
    "quete.serie": {
      nom: "Série",
      texte:
        "Les jours d'affilée avec une quête validée. Un jour de repos déclaré par semaine la garde ; un jour sans rien la remet à zéro, sans toucher au palier.",
    },
    "quete.xp": {
      nom: "XP",
      texte:
        "Les XP des exercices faits × (1 + palier × 0,1) × le bonus de série (×1,1 dès 3 jours, jusqu'à ×2,5 dès 100), plus les quêtes bonus. Recalculée à chaque affichage.",
    },
    "quete.classement": {
      nom: "Classement de la quête",
      texte:
        "Les totaux de chacun dans l'équipe et le club : points, points de la semaine, série, quêtes validées. Il compte les jours de travail, jamais une note ; nom et photo seulement avec l'accord du joueur.",
    },

    // --- Santé (D83, D84) : au joueur seul
    "sante.kcalJour": {
      nom: "Kcal du jour",
      texte: "La somme des kcal des repas que tu as notés pour ce jour. Toi seul les vois.",
    },
    "sante.estimation": {
      nom: "Estimation par photo",
      texte:
        "Une estimation des kcal d'après la photo du repas, en fourchette (± 30 %). Ce n'est pas une mesure : corrige-la si besoin. La photo n'est pas gardée.",
    },
    "sante.poids": {
      nom: "Poids",
      texte: "Ta dernière pesée, en kg, telle que tu l'as saisie. La courbe montre tes dernières pesées.",
    },
    "sante.imc": {
      nom: "IMC",
      texte:
        "Le poids (kg) divisé par la taille (m) au carré : une valeur brute, sans catégorie. Chez un sportif, il ne sépare pas le muscle de la graisse.",
    },
    "sante.pas": {
      nom: "Pas",
      texte: "Le nombre de pas que tu as déclarés pour ce jour.",
    },

    // --- Labo vidéo
    "labo.hauteur": {
      nom: "Hauteur de détente",
      texte:
        "Calculée depuis le temps de vol, compté image par image : h = g × t² / 8. La marge vient d'une image d'incertitude à chaque marque, selon la cadence réelle de la vidéo.",
    },

    // --- Entraînement
    "entrainement.intensite": {
      nom: "Intensité",
      texte:
        "Basse, moyenne ou haute, fixée pour chaque exercice. Dans un jeu réduit, moins de joueurs et plus d'espace par joueur le rendent plus intense.",
    },
    "entrainement.dureeTotale": {
      nom: "Durée totale",
      texte: "La somme des durées fixes des exercices choisis, récupérations comprises, en minutes.",
    },
  },
} as const satisfies {
  aide: string;
  fermer: string;
  entrees: Record<string, TexteIndicateur>;
};

/** L'identifiant d'un indicateur : `<KpiInfo id="stats.points" />`. */
export type IdIndicateur = keyof typeof indicateurs.entrees;
