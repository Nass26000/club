/**
 * La palette de CLUB XI (D113, refonte du 13 déc. 2026 ; remplace D4).
 * Source unique : les jetons Tailwind, les variables du design system
 * (`src/app/design/jetons.css`) et les couleurs du manifeste viennent d'ici.
 * Aucune autre couleur n'est autorisée dans l'application.
 */
export const COULEURS = {
  /** Fond principal — noir bleu nuit */
  fond: "#030B10",
  /** Cartes et panneaux — nuit */
  carte: "#0B1920",
  /** Accent : boutons, sélection, progression — vert citron XI */
  accent: "#5AF502",
  /** Titres et texte — blanc */
  texte: "#F4F8FA",
  /** Texte secondaire, « non évalué » — gris */
  secondaire: "#9DABB5",
  /** Deuxième série de données, joueur choisi sur le terrain — cyan */
  cyan: "#20DDE8",
  /** Lumière du verre : bords et lueurs des panneaux */
  turquoise: "#14D9BC",
  /** Les matchs, la deuxième famille d'icônes */
  violet: "#B884FF",
  /** Éclat de l'arc lumineux, jamais un texte */
  magenta: "#E24DFF",
  /** Attention, « incertain » — orange */
  incertain: "#FFB020",
  /** Absent, erreur, « indisponible » — rouge */
  erreur: "#FF4D4F",
} as const;

export type NomCouleur = keyof typeof COULEURS;
