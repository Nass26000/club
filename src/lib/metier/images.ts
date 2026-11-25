import { ErreurMesure } from "./erreurs";

/**
 * Temps écoulé entre deux images, en secondes.
 * `temps = (image_arrivée − image_départ) / cadence` (TRD §6).
 * L'image d'arrivée doit venir strictement après celle de départ :
 * jamais de temps nul ni négatif présenté comme un résultat.
 */
export function tempsDepuisImages(
  imageDebut: number,
  imageFin: number,
  cadence: number
): number {
  if (!Number.isFinite(cadence) || cadence <= 0) {
    throw new ErreurMesure("CADENCE_INVALIDE");
  }
  if (!Number.isInteger(imageDebut) || !Number.isInteger(imageFin)) {
    throw new ErreurMesure("MARQUES_DANS_LE_MAUVAIS_ORDRE");
  }
  if (imageDebut < 0 || imageFin < 0) {
    throw new ErreurMesure("MARQUES_DANS_LE_MAUVAIS_ORDRE");
  }
  if (imageFin <= imageDebut) {
    throw new ErreurMesure("MARQUES_DANS_LE_MAUVAIS_ORDRE");
  }
  return (imageFin - imageDebut) / cadence;
}

/** Numéro de l'image affichée pour un instant donné de la vidéo. */
export function imageDepuisTemps(tempsSecondes: number, cadence: number): number {
  if (!Number.isFinite(cadence) || cadence <= 0) {
    throw new ErreurMesure("CADENCE_INVALIDE");
  }
  if (!Number.isFinite(tempsSecondes) || tempsSecondes < 0) return 0;
  return Math.floor(tempsSecondes * cadence + 1e-6);
}

/**
 * Instant à viser pour afficher une image donnée : on se place au milieu de
 * l'image pour ne pas tomber sur la frontière (TRD §6).
 */
export function tempsDepuisImage(numeroImage: number, cadence: number): number {
  if (!Number.isFinite(cadence) || cadence <= 0) {
    throw new ErreurMesure("CADENCE_INVALIDE");
  }
  return (Math.max(0, numeroImage) + 0.5) / cadence;
}
