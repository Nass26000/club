/**
 * Erreurs de mesure. Les calculs ne portent jamais de texte français :
 * ils portent un code, et l'interface traduit le code en phrase (règle L1).
 */

export const CODES_ERREUR_MESURE = [
  "CADENCE_INCONNUE",
  "CADENCE_TROP_LENTE",
  "CADENCE_INVALIDE",
  "VIDEO_SANS_PISTE_VIDEO",
  "FORMAT_ILLISIBLE",
  "FICHIER_ILLISIBLE",
  "MARQUES_DANS_LE_MAUVAIS_ORDRE",
  "TEMPS_NEGATIF",
] as const;

export type CodeErreurMesure = (typeof CODES_ERREUR_MESURE)[number];

export class ErreurMesure extends Error {
  readonly code: CodeErreurMesure;
  /** Valeur lue dans le fichier, à montrer dans le message (ex. 30 images/s). */
  readonly cadenceLue: number | null;

  constructor(code: CodeErreurMesure, cadenceLue: number | null = null) {
    super(code);
    this.name = "ErreurMesure";
    this.code = code;
    this.cadenceLue = cadenceLue;
  }
}

export function estErreurMesure(valeur: unknown): valeur is ErreurMesure {
  return valeur instanceof ErreurMesure;
}
