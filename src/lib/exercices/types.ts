/**
 * Les exercices d'entraînement (D75) : ceux du catalogue (`src/textes/exercices.ts`)
 * et ceux que le coach crée lui-même (table `exercices`, migration 0012).
 *
 * Un exercice a une DURÉE FIXE, un nombre de joueurs et une intensité : c'est
 * ce qui permet de proposer un entraînement adapté au groupe du jour.
 */

export const CATEGORIES = [
  "echauffement",
  "technique",
  "tactique",
  "physique",
  "jeux_reduits",
  "finition",
  "gardiens",
  "recuperation",
] as const;
export type Categorie = (typeof CATEGORIES)[number];

export const INTENSITES = ["basse", "moyenne", "haute"] as const;
export type Intensite = (typeof INTENSITES)[number];

/**
 * Les exercices sont réservés au staff. Liste d'AUTORISATION (et non
 * « tout sauf le joueur ») : un rôle ajouté plus tard n'y entre pas par défaut.
 * Ce n'est qu'un choix d'affichage : la base refuse de toute façon (RLS, 0012).
 */
export function estStaff(role: string | undefined): boolean {
  return role === "entraineur" || role === "responsable";
}

export function estCategorie(valeur: unknown): valeur is Categorie {
  return typeof valeur === "string" && (CATEGORIES as readonly string[]).includes(valeur);
}

export function estIntensite(valeur: unknown): valeur is Intensite {
  return typeof valeur === "string" && (INTENSITES as readonly string[]).includes(valeur);
}

export type Exercice = {
  id: string;
  titre: string;
  categorie: Categorie;
  /** Durée fixe, en minutes, récupérations comprises. */
  dureeMin: number;
  joueursMin: number;
  joueursMax: number;
  /**
   * Se joue par groupes de `joueursMin` à `joueursMax` : convient donc à tout
   * effectif d'au moins `joueursMin` joueurs (on fait plusieurs groupes).
   */
  parGroupes: boolean;
  intensite: Intensite;
  objectif: string;
  /** Espace et disposition. Vide pour un exercice du coach qui ne l'a pas précisé. */
  organisation: string;
  materiel: string;
  deroulement: readonly string[];
  /** Points de coaching. */
  consignes: readonly string[];
  variantes: readonly string[];
  /** Créé par le coach (table `exercices`), et non tiré du catalogue. */
  perso: boolean;
};

/** Bornes communes au formulaire et à la base (migration 0012). */
export const BORNES_EXERCICE = {
  titre: 60,
  objectif: 200,
  deroulement: 1500,
  consignes: 600,
  materiel: 200,
  dureeMin: 1,
  dureeMax: 120,
  joueursMin: 1,
  joueursMax: 40,
} as const;

/** Le nombre de joueurs que le coach peut indiquer au départ. */
export const JOUEURS_REGLAGE = { min: 4, max: 30, defaut: 16 } as const;
