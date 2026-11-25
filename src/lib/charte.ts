/**
 * Charte graphique CLUB XI, figée par la décision D4 (docs/DESIGN.md).
 * Source unique : les jetons Tailwind et les couleurs du manifeste viennent d'ici.
 * Aucune autre couleur n'est autorisée dans l'application. Ni violet ni magenta.
 */
export const COULEURS = {
  /** Fond principal — noir profond */
  fond: "#050A09",
  /** Cartes et panneaux — noir vert */
  carte: "#0F1A17",
  /** Accent : boutons, sélection, progression — vert citron XI */
  accent: "#5AF502",
  /** Titres et texte — blanc */
  texte: "#F2F7F5",
  /** Texte secondaire, « non évalué » — gris */
  secondaire: "#8A9A95",
  /** Deuxième série de données — cyan */
  cyan: "#20DDE8",
  /** Attention, « incertain » — orange */
  incertain: "#FFB020",
  /** Absent, erreur, « indisponible » — rouge */
  erreur: "#FF4D4F",
} as const;

export type NomCouleur = keyof typeof COULEURS;
