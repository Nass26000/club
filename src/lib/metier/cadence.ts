import { ErreurMesure } from "./erreurs";

/** Cadence minimale pour mesurer un sprint ou une détente (TRD §6). */
export const CADENCE_MINIMALE_MESURE = 120;

/** Tests qui exigent une vidéo au ralenti. */
export const TESTS_AU_RALENTI = ["sprint", "detente"] as const;

export type TestMesure = (typeof TESTS_AU_RALENTI)[number] | "autre";

/**
 * Une vidéo filmée à `cadence` images/s permet-elle de mesurer ce test ?
 * Faux sous 120 images/s pour le sprint et la détente.
 */
export function cadenceAcceptable(cadence: number, test: TestMesure): boolean {
  if (!Number.isFinite(cadence) || cadence <= 0) return false;
  if (test === "sprint" || test === "detente") {
    return cadence >= CADENCE_MINIMALE_MESURE;
  }
  return true;
}

/** Ce que mp4box.js nous apprend sur la piste vidéo du fichier. */
export type PisteVideo = {
  /** Nombre d'images (échantillons) de la piste. */
  nombreImages: number;
  /** Durée de la piste dans son propre repère de temps. */
  dureePiste: number;
  /** Repère de temps de la piste (unités par seconde). */
  echellePiste: number;
  /** Durée de la piste dans le repère de temps du film (montage appliqué). */
  dureeFilm: number;
  /** Repère de temps du film. */
  echelleFilm: number;
};

export type Cadences = {
  /** Cadence à laquelle la scène a été filmée : celle qui sert au calcul. */
  cadenceEnregistrement: number;
  /** Cadence à laquelle le fichier se lit (un ralenti exporté est plus lent). */
  cadenceLecture: number;
  nombreImages: number;
  dureeSecondes: number;
};

function arrondiCadence(valeur: number): number {
  // Les cadences réelles sont 24, 25, 30, 60, 120, 240… mais les métadonnées
  // donnent parfois 239,76. On arrondit au dixième, puis à l'entier si on en est
  // à moins de 1 % — sans jamais inventer une valeur absente du fichier.
  const entier = Math.round(valeur);
  if (entier > 0 && Math.abs(valeur - entier) / entier < 0.01) return entier;
  return Math.round(valeur * 10) / 10;
}

/**
 * Calcule les deux cadences d'une piste vidéo. Fonction pure : elle ne lit
 * aucun fichier, elle ne devine rien. Si le fichier ne permet pas de les
 * calculer, elle refuse (« cadence inconnue »), conformément au TRD §6.
 */
export function cadencesDepuisPiste(piste: PisteVideo): Cadences {
  const { nombreImages, dureePiste, echellePiste, dureeFilm, echelleFilm } = piste;

  if (!Number.isFinite(nombreImages) || nombreImages < 2) {
    throw new ErreurMesure("CADENCE_INCONNUE");
  }
  if (
    !Number.isFinite(dureePiste) ||
    !Number.isFinite(echellePiste) ||
    dureePiste <= 0 ||
    echellePiste <= 0
  ) {
    throw new ErreurMesure("CADENCE_INCONNUE");
  }

  const dureeEnregistrement = dureePiste / echellePiste;
  const cadenceEnregistrement = arrondiCadence(nombreImages / dureeEnregistrement);

  let cadenceLecture = cadenceEnregistrement;
  let dureeLecture = dureeEnregistrement;
  if (
    Number.isFinite(dureeFilm) &&
    Number.isFinite(echelleFilm) &&
    dureeFilm > 0 &&
    echelleFilm > 0
  ) {
    dureeLecture = dureeFilm / echelleFilm;
    cadenceLecture = arrondiCadence(nombreImages / dureeLecture);
  }

  if (!Number.isFinite(cadenceEnregistrement) || cadenceEnregistrement <= 0) {
    throw new ErreurMesure("CADENCE_INCONNUE");
  }

  return {
    cadenceEnregistrement,
    cadenceLecture,
    nombreImages,
    dureeSecondes: dureeLecture,
  };
}
