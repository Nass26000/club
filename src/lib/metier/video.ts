/**
 * Ce qu'on peut tirer de deux marques sur une vidéo (D111, question 26).
 *
 * Deux images et une cadence donnent UN TEMPS. Pour un sprint, c'est la mesure.
 * Pour une détente, exprimée en centimètres, c'est le temps de vol, et il faut
 * le convertir en hauteur : sans cela, 0,50 s s'enregistrait « 0,50 cm ».
 * Toute autre unité ne se mesure pas ainsi, et on le dit au lieu d'inventer.
 */

import { hauteurDetente, margeHauteurDetente } from "./detente";
import { tempsDepuisImages } from "./images";

const SECONDES = new Set(["s", "sec", "seconde", "secondes"]);
const CENTIMETRES = new Set(["cm", "centimètre", "centimètres", "centimetre", "centimetres"]);

const normaliser = (unite: string): string => unite.trim().toLocaleLowerCase("fr-FR");

/** Vrai si deux marques sur une vidéo savent donner une mesure dans cette unité. */
export function uniteMesurableEnVideo(unite: string): boolean {
  const nette = normaliser(unite);
  return SECONDES.has(nette) || CENTIMETRES.has(nette);
}

/**
 * La mesure et sa marge, dans l'unité du test. Lève si les marques sont à
 * l'envers ou la cadence illisible. `marge` : une image d'erreur à chaque marque.
 */
export function mesureDepuisMarques(
  imageDepart: number,
  imageArrivee: number,
  cadence: number,
  unite: string
): { valeur: number; marge: number } {
  const temps = tempsDepuisImages(imageDepart, imageArrivee, cadence);
  if (CENTIMETRES.has(normaliser(unite))) {
    return {
      valeur: hauteurDetente(temps) * 100,
      marge: margeHauteurDetente(temps, cadence) * 100,
    };
  }
  return { valeur: temps, marge: 2 / cadence };
}
