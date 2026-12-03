/**
 * Les types de l'onglet Santé de XI Quête (D83) : repas, poids, pas.
 *
 * Ce sont des données de santé : privées au joueur, jamais montrées au staff
 * (RLS de la migration 0015). Rien ne s'enregistre avant que le joueur ait
 * activé son suivi.
 */

export const SOURCES_REPAS = ["photo", "saisie"] as const;
export type SourceRepas = (typeof SOURCES_REPAS)[number];

export type RepasSante = {
  id: string;
  /** AAAA-MM-JJ, jour de Paris. */
  jour: string;
  libelle: string;
  kcal: number;
  source: SourceRepas;
  /** Horodatage ISO de l'enregistrement : l'ordre des repas d'un même jour. */
  creeLe: string;
};

export type PoidsSante = { id: string; jour: string; poidsKg: number };

export type PasSante = { id: string; jour: string; pas: number };

export type ProfilSante = {
  /** La taille servant à l'IMC ; `null` tant qu'elle n'est pas donnée. */
  tailleCm: number | null;
  /** Le jour où le joueur a activé son suivi (son accord). */
  activeLe: string;
};

/** Ce que l'onglet reçoit, de la base ou de la maquette. */
export type DonneesSante = {
  profil: ProfilSante | null;
  repas: readonly RepasSante[];
  poids: readonly PoidsSante[];
  pas: readonly PasSante[];
};

/** Les bornes, les mêmes que dans la base (migration 0015). */
export const BORNES_SANTE = {
  kcal: [0, 5000],
  poids: [30, 200],
  pas: [0, 100_000],
  taille: [120, 230],
} as const;

export const LIBELLE_MAX = 120;

/** Combien de jours en arrière on peut encore inscrire (la base refuse au-delà). */
export const FENETRE_SANTE = { repas: 1, poids: 30, pas: 7 } as const;
