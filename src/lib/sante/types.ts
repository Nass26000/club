/**
 * Les types de l'onglet Santé de XI Quête (D83, D122) : repas, poids, eau,
 * sommeil ; le pouls au doigt (D137).
 *
 * Ce sont des données de santé : au joueur seul, jamais montrées au staff.
 * Depuis D122, elles sont gardées DANS SON TÉLÉPHONE (`telephone.ts`) ; la
 * base (migration 0015, non jouée, avec les pas) servira plus tard, avec son
 * accord. Rien ne s'enregistre avant que le joueur ait activé son suivi.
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

/** Les pas (D83) : seulement pour la base de la 0015, retirés de l'écran par D122. */
export type PasSante = { id: string; jour: string; pas: number };

/** Une gorgée notée (D122) : un ajout de 0,25 L ou 0,5 L, un jour donné. */
export type EauSante = {
  id: string;
  jour: string;
  litres: number;
  /** Horodatage ISO : « retirer la dernière » retire la plus récente du jour. */
  creeLe: string;
};

/**
 * Une nuit (D122) : `jour` est le jour du LEVER ; coucher et lever en « HH:MM ».
 * La durée se calcule à l'affichage (une nuit qui passe minuit compte juste).
 */
export type NuitSante = { id: string; jour: string; coucher: string; lever: string };

/**
 * Une mesure du pouls au doigt (D137) : le pouls (bpm) et sa marge (± bpm),
 * le jour et l'heure de la mesure. Jamais l'image : seulement ces nombres.
 */
export type PoulsSante = { id: string; jour: string; heure: string; bpm: number; marge: number };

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

/** Les bornes, les mêmes que dans la base (migration 0015) ; eau et nuit : D122. */
export const BORNES_SANTE = {
  kcal: [0, 5000],
  poids: [30, 200],
  pas: [0, 100_000],
  taille: [120, 230],
  /** Litres bus dans une journée, au plus. */
  eauJour: [0, 10],
  /** L'objectif d'eau du jour, choisi par le joueur. */
  objectifEau: [0.5, 6],
  /** La durée d'une nuit, en minutes : au moins 1, au plus 16 heures. */
  nuitMinutes: [1, 16 * 60],
  /** Le pouls mesuré au doigt (D137), en battements par minute, et sa marge. */
  pouls: [35, 200],
  margePouls: [1, 30],
} as const;

/** Les deux boutons d'eau (D122), en litres. */
export const AJOUTS_EAU = [0.25, 0.5] as const;

/** L'objectif d'eau proposé au départ, que le joueur change (D122). */
export const OBJECTIF_EAU_DEFAUT = 2;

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

/**
 * Combien de jours en arrière on peut encore inscrire (la base refuse au-delà).
 * Les nuits : aujourd'hui et les 6 jours d'avant, les 7 que l'historique montre.
 */
export const FENETRE_SANTE = { repas: 1, poids: 30, pas: 7, eau: 1, nuit: 6 } as const;

/** Combien de jours l'historique de l'eau et du sommeil montre (D122). */
export const JOURS_HISTORIQUE = 7;
