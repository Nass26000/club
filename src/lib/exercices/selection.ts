/**
 * Choisir les exercices adaptés au groupe du jour, et proposer un entraînement.
 *
 * Fonctions pures, sans réseau : tout se calcule dans le téléphone, au toucher,
 * sans attendre le serveur (D75, « aucune latence »).
 */

import { INTENSITES, type Categorie, type Exercice, type Intensite } from "./types";

/** L'échauffement et le retour au calme vont avec n'importe quelle intensité. */
const SANS_INTENSITE: ReadonlySet<Categorie> = new Set(["echauffement", "recuperation"]);

export function convientAuxJoueurs(exercice: Exercice, joueurs: number): boolean {
  if (exercice.parGroupes) return joueurs >= exercice.joueursMin;
  return joueurs >= exercice.joueursMin && joueurs <= exercice.joueursMax;
}

export function convientAIntensite(exercice: Exercice, intensite: Intensite): boolean {
  return SANS_INTENSITE.has(exercice.categorie) || exercice.intensite === intensite;
}

/** Adapté = jouable avec ce nombre de joueurs, à l'intensité choisie. */
export function estAdapte(exercice: Exercice, joueurs: number, intensite: Intensite): boolean {
  return convientAuxJoueurs(exercice, joueurs) && convientAIntensite(exercice, intensite);
}

export type Filtre = Categorie | "toutes" | "mes";

/**
 * La liste à afficher pour un filtre. Les exercices non adaptés sont comptés
 * (`masques`) pour que l'écran le dise : on ne cache jamais rien en silence.
 * « Mes exercices » les montre tous : ce sont ceux du coach.
 */
export function filtrerExercices(
  liste: readonly Exercice[],
  reglage: { filtre: Filtre; joueurs: number; intensite: Intensite; toutAfficher: boolean }
): { visibles: Exercice[]; masques: number } {
  const duFiltre = liste.filter((exercice) => {
    if (reglage.filtre === "toutes") return true;
    if (reglage.filtre === "mes") return exercice.perso;
    return exercice.categorie === reglage.filtre;
  });
  if (reglage.toutAfficher || reglage.filtre === "mes")
    return { visibles: duFiltre, masques: 0 };

  const visibles = duFiltre.filter((exercice) =>
    estAdapte(exercice, reglage.joueurs, reglage.intensite)
  );
  return { visibles, masques: duFiltre.length - visibles.length };
}

/** Les temps d'un entraînement, dans l'ordre. */
export function tempsDeLEntrainement(intensite: Intensite): readonly Categorie[] {
  // À basse intensité, pas de bloc physique : on travaille la finition à la place.
  return [
    "echauffement",
    "technique",
    "tactique",
    intensite === "basse" ? "finition" : "physique",
    "recuperation",
  ];
}

export type TempsPropose = {
  temps: Categorie;
  /** `null` : aucun exercice de cette catégorie n'est jouable avec ce groupe. */
  exercice: Exercice | null;
  /** Combien d'exercices « Changer » fait défiler. */
  candidats: number;
  /** Aucun exercice à l'intensité choisie : on a pris le plus proche. */
  intensiteVoisine: boolean;
};

function ecartIntensite(a: Intensite, b: Intensite): number {
  return Math.abs(INTENSITES.indexOf(a) - INTENSITES.indexOf(b));
}

/** Les exercices qu'un temps peut recevoir, le mieux adapté d'abord. */
export function candidatsDuTemps(
  liste: readonly Exercice[],
  temps: Categorie,
  joueurs: number,
  intensite: Intensite
): { candidats: Exercice[]; intensiteVoisine: boolean } {
  const jouables = liste.filter(
    (exercice) => exercice.categorie === temps && convientAuxJoueurs(exercice, joueurs)
  );
  const adaptes = jouables.filter((exercice) => convientAIntensite(exercice, intensite));
  if (adaptes.length > 0 || jouables.length === 0) {
    return { candidats: adaptes, intensiteVoisine: false };
  }
  // Rien à la bonne intensité : on prend la plus proche, sans le cacher.
  const ecartMin = Math.min(
    ...jouables.map((exercice) => ecartIntensite(exercice.intensite, intensite))
  );
  return {
    candidats: jouables.filter(
      (exercice) => ecartIntensite(exercice.intensite, intensite) === ecartMin
    ),
    intensiteVoisine: true,
  };
}

/**
 * L'entraînement proposé : un exercice par temps. `choix[temps]` est le nombre
 * de fois où le coach a touché « Changer » (on fait le tour des candidats).
 */
export function proposerEntrainement(
  liste: readonly Exercice[],
  joueurs: number,
  intensite: Intensite,
  choix: Readonly<Partial<Record<Categorie, number>>> = {}
): TempsPropose[] {
  return tempsDeLEntrainement(intensite).map((temps) => {
    const { candidats, intensiteVoisine } = candidatsDuTemps(liste, temps, joueurs, intensite);
    if (candidats.length === 0) {
      return { temps, exercice: null, candidats: 0, intensiteVoisine: false };
    }
    const rang = Math.abs(Math.trunc(choix[temps] ?? 0)) % candidats.length;
    return {
      temps,
      exercice: candidats[rang] ?? null,
      candidats: candidats.length,
      intensiteVoisine,
    };
  });
}

/** La durée totale, en minutes. */
export function dureeTotale(exercices: readonly (Exercice | null)[]): number {
  return exercices.reduce((total, exercice) => total + (exercice?.dureeMin ?? 0), 0);
}
