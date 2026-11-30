/** Le temps de jeu d'un joueur, à partir de ses lignes de feuille de match. */

/** Durée d'un match, faute de mieux. Voir `minutesJouees`. */
export const DUREE_MATCH = 90;

export type MinutesJouees = {
  minuteEntree: number | null;
  minuteSortie: number | null;
};

/**
 * Minutes jouées sur un match.
 *
 * Une sortie vide veut dire « il a fini le match » : on compte jusqu'à 90.
 * C'est une convention, pas une mesure — le PRD ne demande pas les arrêts de
 * jeu, et personne ne les note au bord du terrain. L'écran le dit.
 *
 * Pas d'entrée = pas entré = zéro minute, même s'il était sur la feuille.
 */
export function minutesJouees(
  minuteEntree: number | null,
  minuteSortie: number | null
): number {
  if (minuteEntree === null) return 0;
  return Math.max(0, (minuteSortie ?? DUREE_MATCH) - minuteEntree);
}

/** Minutes cumulées. Une personne non entrée en jeu compte zéro. */
export function tempsDeJeu(lignes: readonly MinutesJouees[]): number {
  return lignes.reduce(
    (total, ligne) => total + minutesJouees(ligne.minuteEntree, ligne.minuteSortie),
    0
  );
}
