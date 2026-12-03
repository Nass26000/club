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
  /**
   * L'accord pour l'estimation des kcal par photo (D84), daté par la base ;
   * `null` : pas d'accord, aucune photo n'est envoyée.
   */
  photoIaLe: string | null;
};

/**
 * Qui peut ouvrir l'onglet (D84) : 15 ans ou plus, d'après la date de
 * naissance de SA fiche joueur reliée à son compte. Sans fiche : fermé.
 */
export type AccesSante = "ouvert" | "moins-de-15" | "sans-fiche";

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

/** L'âge minimal pour ouvrir l'onglet (D84), le même que dans la base. */
export const AGE_MIN_SANTE = 15;

/** Repas, pesées et pas sont effacés après ce nombre de mois (D84, ménage de nuit). */
export const CONSERVATION_MOIS = 12;

/** Estimations de kcal par photo, au plus, par jour et par personne, tous clubs confondus (D84, comme la base). */
export const QUOTA_ESTIMATIONS = 8;

/** Coupe-circuit de coût : estimations par jour pour TOUTE la base (D84, comme la base). */
export const QUOTA_GLOBAL_ESTIMATIONS = 400;

/**
 * Une estimation par photo n'est pas une mesure : elle peut se tromper de 20 à
 * 30 %. On affiche donc la valeur ET sa marge (± 30 %).
 */
export const MARGE_ESTIMATION = 0.3;

/** Combien de jours en arrière on peut encore inscrire (la base refuse au-delà). */
export const FENETRE_SANTE = { repas: 1, poids: 30, pas: 7 } as const;
