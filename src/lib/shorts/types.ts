/** Les Shorts du club (D89). */

/**
 * Un Short tel que le voit la page Shorts (D92) : membre du club, supporter,
 * ou membre d'un autre club. Jamais qui a aimé, seulement combien.
 */
export type ShortVisible = {
  id: string;
  clubId: string;
  clubNom: string;
  typeMime: string;
  enLigneLe: string;
  jaime: number;
  /** La personne a-t-elle elle-même aimé ce Short ? */
  moi: boolean;
  /** Adresse signée, valable une heure ; `null` si le stockage ne l'a pas donnée. */
  adresse: string | null;
};

/** Un Short tel que le voit le responsable du club. */
export type ShortDuClub = {
  id: string;
  chemin: string;
  typeMime: string;
  dureeS: number;
  creeLe: string;
  /** `null` : l'envoi n'est pas allé au bout, le Short est invisible. */
  enLigneLe: string | null;
  jaime: number;
  adresse: string | null;
};

export type ResultatShort = { ok: true; chemin?: string } | { ok: false; code: string };
