/**
 * Le classement de la poule d'une équipe du club (D85), recopié de la FFF.
 * Colle aux tables `classements` et `classement_lignes` de la migration 0016.
 */

/** Une équipe de la poule, à sa place publiée par la FFF. */
export type LigneClassement = {
  /** La place telle que publiée par la FFF : une donnée saisie, pas un rang calculé. */
  place: number;
  equipe: string;
  /** La ligne du club lui-même, surlignée. */
  estNous: boolean;
  points: number;
  joues: number;
  gagnes: number;
  nuls: number;
  perdus: number;
  butsPour: number;
  butsContre: number;
};

export type Classement = {
  equipeId: string;
  /** « Régional 3 · Poule G ». */
  competition: string;
  /** Arrêté après cette journée (0 : avant la première). */
  journee: number;
  /** La date du relevé sur le site de la FFF (AAAA-MM-JJ). */
  arreteLe: string;
  lignes: LigneClassement[];
};

/** Les bornes, les mêmes que celles de la base (0016). */
export const BORNES_CLASSEMENT = {
  lignes: [2, 30],
  journee: [0, 50],
  points: [-50, 200],
  matchs: [0, 60],
  buts: [0, 300],
  texte: 80,
} as const;
