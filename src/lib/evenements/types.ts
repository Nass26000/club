/**
 * Les événements du club : entraînements (type `seance` en base) et matchs.
 * Ils collent à la table `evenements` de `supabase/migrations/0005_presence.sql`.
 * La présence a été retirée de l'application (D74) ; ses tables restent en
 * base, intactes, mais ne sont plus lues (D74).
 */

export const TYPES_EVENEMENT = ["seance", "match"] as const;
export type TypeEvenement = (typeof TYPES_EVENEMENT)[number];

export type Evenement = {
  id: string;
  clubId: string;
  equipeId: string;
  equipeNom: string;
  type: TypeEvenement;
  date: string;
  heure: string | null;
  lieu: string | null;
  objectif: string | null;
  bilan: string | null;
  adversaire: string | null;
  /** Match à domicile (`true`) ou à l'extérieur (`false`). `null` = non précisé. */
  domicile: boolean | null;
  scorePour: number | null;
  scoreContre: number | null;
  annuleLe: string | null;
};

export function estTypeEvenement(valeur: unknown): valeur is TypeEvenement {
  return typeof valeur === "string" && (TYPES_EVENEMENT as readonly string[]).includes(valeur);
}
