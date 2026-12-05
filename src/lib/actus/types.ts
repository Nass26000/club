/** Une actu du club, vue par le staff (D87). */
export type Actualite = {
  id: string;
  titre: string;
  texte: string;
  /** null = brouillon. */
  publieLe: string | null;
  archiveLe: string | null;
  creeLe: string;
};

export type EtatActu = "brouillon" | "publiee" | "archivee";

/** L'état d'une actu : archivée l'emporte, puis publiée (date passée), sinon brouillon. */
export function etatActu(actu: Pick<Actualite, "publieLe" | "archiveLe">, maintenant: Date): EtatActu {
  if (actu.archiveLe !== null) return "archivee";
  if (actu.publieLe !== null && new Date(actu.publieLe).getTime() <= maintenant.getTime()) return "publiee";
  return "brouillon";
}

export const TITRE_MAX = 120;
export const TEXTE_MAX = 2000;
