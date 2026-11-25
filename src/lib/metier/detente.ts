import { ErreurMesure } from "./erreurs";

/** Accélération de la pesanteur, en m/s² (TRD §6). */
export const GRAVITE = 9.81;

/**
 * Hauteur d'une détente verticale, en mètres, à partir du temps de vol.
 * `h = g · t² / 8` (TRD §6). Contrôle : t = 0,50 s → h ≈ 0,307 m.
 */
export function hauteurDetente(tempsDeVolSecondes: number): number {
  if (!Number.isFinite(tempsDeVolSecondes)) {
    throw new ErreurMesure("CADENCE_INVALIDE");
  }
  if (tempsDeVolSecondes < 0) {
    throw new ErreurMesure("TEMPS_NEGATIF");
  }
  return (GRAVITE * tempsDeVolSecondes * tempsDeVolSecondes) / 8;
}

/**
 * Marge d'erreur sur la hauteur, en mètres, due à l'incertitude du marquage.
 * Chaque marque peut être fausse de `imagesDIncertitude` images, donc le temps
 * de vol est incertain de `2 × imagesDIncertitude / cadence`.
 * On dérive `h` : `dh = (g · t / 4) · dt`.
 */
export function margeHauteurDetente(
  tempsDeVolSecondes: number,
  cadence: number,
  imagesDIncertitude = 1
): number {
  if (!Number.isFinite(cadence) || cadence <= 0) {
    throw new ErreurMesure("CADENCE_INVALIDE");
  }
  if (!Number.isFinite(tempsDeVolSecondes) || tempsDeVolSecondes < 0) {
    throw new ErreurMesure("TEMPS_NEGATIF");
  }
  const incertitudeTemps = (2 * imagesDIncertitude) / cadence;
  return ((GRAVITE * tempsDeVolSecondes) / 4) * incertitudeTemps;
}
