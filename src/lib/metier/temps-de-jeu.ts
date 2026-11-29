/** Le temps de jeu d'un joueur, à partir de ses lignes de feuille de match. */

export type MinutesJouees = {
  minuteEntree: number | null;
  minuteSortie: number | null;
};

/** Minutes cumulées. Une personne non entrée en jeu compte zéro. */
export function tempsDeJeu(lignes: readonly MinutesJouees[]): number {
  return lignes.reduce((total, ligne) => {
    if (ligne.minuteEntree === null) return total;
    const sortie = ligne.minuteSortie ?? 90;
    return total + Math.max(0, sortie - ligne.minuteEntree);
  }, 0);
}
