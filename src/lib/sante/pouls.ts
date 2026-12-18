/**
 * Le pouls au doigt (D137) : le joueur pose le bout du doigt sur l'objectif
 * arrière, flash allumé. À chaque battement, le sang qui arrive assombrit un
 * peu le rouge de l'image (photopléthysmographie). On garde, pour chaque
 * image, la moyenne du rouge, du vert et du bleu ; jamais l'image elle-même.
 *
 * Tout est pur et testé : l'écran ne fait que filmer et appeler `analyserPouls`.
 * Une mesure ne se donne qu'avec sa marge ; un signal douteux est dit
 * « incertain », sans chiffre (CLAUDE.md : la mesure brute, l'unité, la marge).
 * Ce n'est pas un appareil médical : aucune catégorie (« normal », « élevé »).
 */

export type Echantillon = {
  /** L'instant de l'image, en millisecondes (horloge de la page). */
  t: number;
  rouge: number;
  vert: number;
  bleu: number;
};

export type ResultatPouls =
  | { etat: "mesure"; bpm: number; marge: number; battements: number }
  | { etat: "sans-doigt" }
  | { etat: "trop-court" }
  | { etat: "incertaine" };

export const REGLES_POULS = {
  /** La durée d'une mesure. */
  dureeMs: 30_000,
  /** Le début est ignoré : l'image et l'exposition se stabilisent. */
  ignoreMs: 3_000,
  /** Il faut au moins ce temps de signal utile. */
  utileMinMs: 15_000,
  /** La grille sur laquelle on remet les images (leur cadence varie). */
  frequenceHz: 30,
  bpmMin: 35,
  bpmMax: 200,
  /** Au moins ce nombre de battements comptés. */
  battementsMin: 15,
  /** Les battements doivent être réguliers : écart type / moyenne des intervalles. */
  variationMax: 0.2,
  /** Un intervalle « cohérent » s'écarte de la médiane de 20 % au plus… */
  ecartCoherent: 0.2,
  /** … et il en faut au moins cette part (un doigt qui bouge brouille tout). */
  partCoherenteMin: 0.8,
  /** La marge affichée, au moins (bpm). */
  margeMin: 2,
  /** Au moins cette part des images avec un doigt bien posé. */
  partDoigtMin: 0.8,
} as const;

/** Un doigt sur l'objectif et le flash : une image rouge, assez claire. */
export function doigtPose(e: Echantillon): boolean {
  return e.rouge >= 60 && e.rouge >= 1.8 * e.vert && e.rouge >= 1.8 * e.bleu;
}

function moyenneGlissante(valeurs: readonly number[], demiFenetre: number): number[] {
  const sortie = new Array<number>(valeurs.length);
  let somme = 0;
  let debut = 0;
  let fin = -1;
  for (let i = 0; i < valeurs.length; i += 1) {
    const a = Math.max(0, i - demiFenetre);
    const b = Math.min(valeurs.length - 1, i + demiFenetre);
    while (fin < b) {
      fin += 1;
      somme += valeurs[fin] ?? 0;
    }
    while (debut < a) {
      somme -= valeurs[debut] ?? 0;
      debut += 1;
    }
    sortie[i] = somme / (fin - debut + 1);
  }
  return sortie;
}

/** Le rouge remis sur une grille régulière (interpolation linéaire). */
function surGrille(echantillons: readonly Echantillon[], pasMs: number): number[] {
  const premier = echantillons[0];
  const dernier = echantillons.at(-1);
  if (premier === undefined || dernier === undefined) return [];
  const grille: number[] = [];
  let j = 0;
  for (let t = premier.t; t <= dernier.t; t += pasMs) {
    while (j < echantillons.length - 2 && (echantillons[j + 1]?.t ?? Infinity) < t) j += 1;
    const a = echantillons[j];
    const b = echantillons[j + 1] ?? a;
    if (a === undefined || b === undefined) break;
    const duree = b.t - a.t;
    const part = duree > 0 ? Math.min(1, Math.max(0, (t - a.t) / duree)) : 0;
    grille.push(a.rouge + (b.rouge - a.rouge) * part);
  }
  return grille;
}

/**
 * Le signal du pouls : le rouge sans sa dérive lente (moyenne sur 1 s), lissé
 * (0,15 s) et retourné (le sang assombrit l'image : un battement = un creux).
 */
export function signalPouls(echantillons: readonly Echantillon[]): number[] {
  const pasMs = 1000 / REGLES_POULS.frequenceHz;
  const brut = surGrille(echantillons, pasMs);
  const tendance = moyenneGlissante(brut, Math.round(REGLES_POULS.frequenceHz / 2));
  const sansDerive = brut.map((v, i) => (tendance[i] ?? v) - v);
  return moyenneGlissante(sansDerive, 2);
}

function ecartType(valeurs: readonly number[]): number {
  if (valeurs.length === 0) return 0;
  const moyenne = valeurs.reduce((s, v) => s + v, 0) / valeurs.length;
  return Math.sqrt(valeurs.reduce((s, v) => s + (v - moyenne) ** 2, 0) / valeurs.length);
}

function mediane(valeurs: readonly number[]): number {
  const tries = [...valeurs].sort((a, b) => a - b);
  const milieu = Math.floor(tries.length / 2);
  return tries.length % 2 === 1 ? (tries[milieu] ?? 0) : ((tries[milieu - 1] ?? 0) + (tries[milieu] ?? 0)) / 2;
}

/** Les sommets du signal (en ms depuis le début), séparés d'au moins 0,3 s. */
function sommets(signal: readonly number[], pasMs: number): number[] {
  const seuil = 0.3 * ecartType(signal);
  const demi = Math.max(1, Math.round(60_000 / REGLES_POULS.bpmMax / pasMs) - 1);
  const instants: number[] = [];
  for (let i = 1; i < signal.length - 1; i += 1) {
    const v = signal[i] ?? 0;
    if (v <= seuil) continue;
    let plusHaut = true;
    for (let k = Math.max(0, i - demi); k <= Math.min(signal.length - 1, i + demi); k += 1) {
      if (k !== i && (signal[k] ?? 0) > v) {
        plusHaut = false;
        break;
      }
    }
    if (!plusHaut) continue;
    // Le sommet affiné entre les trois points (parabole) : la grille est à 33 ms.
    const avant = signal[i - 1] ?? v;
    const apres = signal[i + 1] ?? v;
    const courbure = avant - 2 * v + apres;
    const decalage = courbure < 0 ? (0.5 * (avant - apres)) / courbure : 0;
    const instant = (i + Math.max(-0.5, Math.min(0.5, decalage))) * pasMs;
    const precedent = instants.at(-1);
    if (precedent === undefined || instant - precedent >= 60_000 / REGLES_POULS.bpmMax) instants.push(instant);
  }
  return instants;
}

/** La mesure : le pouls (bpm) et sa marge, ou pourquoi il n'y en a pas. */
export function analyserPouls(echantillons: readonly Echantillon[]): ResultatPouls {
  const premier = echantillons[0];
  if (premier === undefined) return { etat: "trop-court" };
  const utiles = echantillons.filter((e) => e.t >= premier.t + REGLES_POULS.ignoreMs);
  const debut = utiles[0];
  const fin = utiles.at(-1);
  if (debut === undefined || fin === undefined || fin.t - debut.t < REGLES_POULS.utileMinMs) {
    return { etat: "trop-court" };
  }
  const avecDoigt = utiles.filter(doigtPose).length;
  if (avecDoigt < REGLES_POULS.partDoigtMin * utiles.length) return { etat: "sans-doigt" };

  const pasMs = 1000 / REGLES_POULS.frequenceHz;
  const instants = sommets(signalPouls(utiles), pasMs);
  const intervalles: number[] = [];
  for (let i = 1; i < instants.length; i += 1) {
    const ecart = (instants[i] ?? 0) - (instants[i - 1] ?? 0);
    if (ecart >= 60_000 / REGLES_POULS.bpmMax && ecart <= 60_000 / REGLES_POULS.bpmMin) intervalles.push(ecart);
  }
  if (intervalles.length + 1 < REGLES_POULS.battementsMin) return { etat: "incertaine" };

  // Un battement manqué ou en trop : on écarte ce qui s'éloigne trop de la médiane.
  const centre = mediane(intervalles);
  const coherents = intervalles.filter((e) => Math.abs(e - centre) <= REGLES_POULS.ecartCoherent * centre);
  if (coherents.length < REGLES_POULS.partCoherenteMin * intervalles.length) return { etat: "incertaine" };
  if (coherents.length + 1 < REGLES_POULS.battementsMin) return { etat: "incertaine" };
  const moyenne = coherents.reduce((s, v) => s + v, 0) / coherents.length;
  if (ecartType(coherents) / moyenne > REGLES_POULS.variationMax) return { etat: "incertaine" };

  const bpm = Math.round(60_000 / mediane(coherents));
  if (bpm < REGLES_POULS.bpmMin || bpm > REGLES_POULS.bpmMax) return { etat: "incertaine" };
  // La marge : deux fois l'erreur type des pouls battement par battement, au moins ± 2.
  const parBattement = coherents.map((e) => 60_000 / e);
  const erreurType = ecartType(parBattement) / Math.sqrt(parBattement.length);
  const marge = Math.max(REGLES_POULS.margeMin, Math.ceil(2 * erreurType));
  return { etat: "mesure", bpm, marge, battements: coherents.length + 1 };
}

/**
 * La courbe en direct : les dernières secondes du signal, ramenées entre 0
 * et 1 (vide tant qu'il n'y a pas assez d'images).
 */
export function courbeRecente(echantillons: readonly Echantillon[], dureeMs = 4_000): number[] {
  const dernier = echantillons.at(-1);
  if (dernier === undefined) return [];
  // Une seconde de plus, pour que la dérive soit retirée dès le premier point montré.
  const recents = echantillons.filter((e) => e.t >= dernier.t - dureeMs - 1_000);
  const signal = signalPouls(recents).slice(-Math.round((dureeMs / 1000) * REGLES_POULS.frequenceHz));
  if (signal.length < 10) return [];
  const bas = Math.min(...signal);
  const haut = Math.max(...signal);
  if (haut - bas <= 0) return signal.map(() => 0.5);
  return signal.map((v) => (v - bas) / (haut - bas));
}
