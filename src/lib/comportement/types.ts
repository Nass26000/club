/**
 * Les événements de comportement d'un joueur (D100) : des faits datés, saisis
 * par le staff du joueur, lus par lui seul, conservés 12 mois.
 */

export const TYPES_EVENEMENT = [
  "absence_non_prevenue",
  "comportement_inadapte",
  "carton_jaune",
  "carton_rouge",
] as const;
export type TypeEvenement = (typeof TYPES_EVENEMENT)[number];

export function estTypeEvenement(valeur: unknown): valeur is TypeEvenement {
  return typeof valeur === "string" && (TYPES_EVENEMENT as readonly string[]).includes(valeur);
}

export type EvenementComportement = {
  id: string;
  joueurId: string;
  type: TypeEvenement;
  /** Le jour du fait, `AAAA-MM-JJ`, à Paris. */
  date: string;
  description: string;
  creeLe: string;
};

/** Longueur maximale de la description (la même que la base, 0024). */
export const LONGUEUR_DESCRIPTION = 500;
/** Durée de conservation, et période du score (D100). */
export const MOIS_CONSERVES = 12;
