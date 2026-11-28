/**
 * Les classements du club : du tri, rien d'autre.
 *
 * Aucun de ces classements n'est une note. Ce sont des faits comptés —
 * des buts, des passes, des minutes, des cartons — rangés par ordre. On ne les
 * additionne jamais entre eux pour en tirer un chiffre unique : un buteur et un
 * passeur ne se comparent pas, et le produit refuse de prétendre le contraire.
 */

import type { LigneStat } from "./depot";

export const CLASSEMENTS = ["buteurs", "passes", "minutes", "cartons"] as const;
export type Classement = (typeof CLASSEMENTS)[number];

export function estClassement(valeur: unknown): valeur is Classement {
  return typeof valeur === "string" && (CLASSEMENTS as readonly string[]).includes(valeur);
}

/** La valeur qui sert à classer, pour un classement donné. */
export function valeurClassee(ligne: LigneStat, classement: Classement): number {
  switch (classement) {
    case "buteurs":
      return ligne.buts;
    case "passes":
      return ligne.passesD;
    case "minutes":
      return ligne.minutes;
    case "cartons":
      return ligne.cartonsJaunes + ligne.cartonsRouges;
  }
}

/**
 * Trie l'effectif pour un classement, et **écarte ceux qui sont à zéro**.
 *
 * Un joueur sans but n'est pas « dernier du classement des buteurs », il n'y est
 * pas. La liste des buteurs du club est la liste de ceux qui ont marqué : ajouter
 * les autres avec un zéro transformerait un tableau d'honneur en palmarès inversé.
 *
 * À égalité, celui qui a joué le MOINS de matchs passe devant : quinze buts en
 * quinze matchs valent mieux que quinze buts en trente-quatre, et c'est la seule
 * façon honnête de départager sans inventer un ratio qu'on présenterait comme une
 * note.
 */
export function classer(
  lignes: readonly LigneStat[],
  classement: Classement
): LigneStat[] {
  return lignes
    .filter((ligne) => valeurClassee(ligne, classement) > 0)
    .sort((a, b) => {
      const ecart = valeurClassee(b, classement) - valeurClassee(a, classement);
      if (ecart !== 0) return ecart;

      // Sur les cartons, jouer plus n'est pas une circonstance atténuante qu'on
      // met en avant : on garde l'ordre alphabétique après le nombre de cartons
      // rouges, pour ne pas suggérer un classement de la « faute par match ».
      if (classement === "cartons") {
        const rouges = b.cartonsRouges - a.cartonsRouges;
        if (rouges !== 0) return rouges;
        return a.nom.localeCompare(b.nom, "fr-FR");
      }

      const matchs = a.matchs - b.matchs;
      if (matchs !== 0) return matchs;
      return a.nom.localeCompare(b.nom, "fr-FR");
    });
}

/**
 * Le total du club pour un classement : la somme des lignes visibles.
 *
 * « Visibles » compte : un entraîneur ne voit que ses équipes, donc son total
 * est celui de ses équipes. L'écran le dit plutôt que de laisser croire que
 * c'est le total du club.
 */
export function totalClub(lignes: readonly LigneStat[], classement: Classement): number {
  return lignes.reduce((total, ligne) => total + valeurClassee(ligne, classement), 0);
}
