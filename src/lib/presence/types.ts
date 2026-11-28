/**
 * Formes du module Présence. Elles collent aux tables de
 * `supabase/migrations/0005_presence.sql`.
 */

export const TYPES_EVENEMENT = ["seance", "match"] as const;
export type TypeEvenement = (typeof TYPES_EVENEMENT)[number];

export const REPONSES = ["oui", "non"] as const;
export type Reponse = (typeof REPONSES)[number];

/** Liste fermée imposée par le PRD : pas de texte libre, pas de détail médical. */
export const MOTIFS = [
  "travail_horaires",
  "blesse",
  "transport",
  "personnel",
  "autre",
] as const;
export type Motif = (typeof MOTIFS)[number];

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

export type Convocation = {
  id: string;
  evenementId: string;
  joueurId: string;
  joueurNom: string;
  numero: number | null;
  reponse: Reponse | null;
  motif: Motif | null;
  reponduLe: string | null;
  present: boolean | null;
  retardMin: number | null;
  pointeLe: string | null;
};

export type RegleSelection = {
  id: string;
  equipeId: string;
  seuilPct: number;
  periodeSemaines: number;
  active: boolean;
};

/** Ce que les vues de calcul rendent pour un joueur. */
export type ComptesPresence = {
  joueurId: string;
  seancesConvoque: number;
  seancesPresentes: number;
  seances4s: number;
  presentes4s: number;
  serie: number;
};

export type LignePresence = {
  joueurId: string;
  nom: string;
  numero: number | null;
  /** `null` quand le joueur n'a jamais été convoqué : jamais 0 %. */
  tauxSaison: number | null;
  tauxQuatreSemaines: number | null;
  serie: number;
  seancesConvoque: number;
  seances4s: number;
  /** `null` tant qu'aucun seuil n'est réglé : personne n'est « en dessous ». */
  auDessusDuSeuil: boolean | null;
};

export function estTypeEvenement(valeur: unknown): valeur is TypeEvenement {
  return typeof valeur === "string" && (TYPES_EVENEMENT as readonly string[]).includes(valeur);
}

export function estReponse(valeur: unknown): valeur is Reponse {
  return typeof valeur === "string" && (REPONSES as readonly string[]).includes(valeur);
}

export function estMotif(valeur: unknown): valeur is Motif {
  return typeof valeur === "string" && (MOTIFS as readonly string[]).includes(valeur);
}

/**
 * Un taux à partir de comptes bruts. Rend `null` — et non zéro — quand il n'y a
 * rien eu à honorer : un joueur jamais convoqué n'a pas « 0 % de présence »,
 * il n'a pas de taux. Le zéro accuserait à tort.
 */
export function tauxDepuisComptes(presentes: number, convoque: number): number | null {
  if (convoque <= 0) return null;
  return Math.round((presentes / convoque) * 1000) / 10;
}

/**
 * Le joueur est-il au-dessus de la barre que l'entraîneur s'est fixée (XI-07) ?
 * `null` quand aucun seuil n'est réglé, ou quand le joueur n'a pas de taux :
 * dans les deux cas, personne n'est « en dessous ».
 *
 * À l'égalité, on est au-dessus : un seuil de 70 % se lit « au moins 70 % ».
 */
export function auDessusDuSeuil(taux: number | null, seuil: number | null): boolean | null {
  if (seuil === null || taux === null) return null;
  return taux >= seuil;
}
