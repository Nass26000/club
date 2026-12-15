/**
 * Les calculs de l'onglet Santé (D83). Rien de calculable n'est stocké : le
 * total du jour, l'historique, la courbe et l'IMC se refont à chaque affichage.
 */

import { ageALaDate } from "@/lib/joueurs/types";
import { ajouterJours } from "@/lib/quete/jours";

import {
  type AccesSante,
  AGE_MIN_SANTE,
  BORNES_SANTE,
  type EauSante,
  JOURS_HISTORIQUE,
  MARGE_ESTIMATION,
  type NuitSante,
  type PasSante,
  type PoidsSante,
  type RepasSante,
} from "./types";

/**
 * L'onglet est-il ouvert à ce joueur (D84) ? D'après la date de naissance de
 * sa fiche reliée à son compte : 15 ans révolus, le jour de l'anniversaire
 * compris. La base fait le même calcul (`sante_age_autorise`).
 */
export function accesSante(fiche: { dateNaissance: string } | null, aujourdhui: string): AccesSante {
  if (fiche === null) return "sans-fiche";
  return ageALaDate(fiche.dateNaissance, aujourdhui) >= AGE_MIN_SANTE ? "ouvert" : "moins-de-15";
}

/**
 * La fourchette d'une estimation par photo : la valeur ± 30 %, arrondie à la
 * dizaine, dans les bornes des kcal. Ce n'est pas une mesure.
 */
export function fourchetteKcal(kcal: number): { bas: number; haut: number } {
  const [min, max] = BORNES_SANTE.kcal;
  // `toFixed` d'abord : 650 × 0,7 vaut 454,999… en virgule flottante, et doit donner 460.
  const arrondi = (valeur: number) => Math.min(max, Math.max(min, Math.round(Number((valeur / 10).toFixed(6))) * 10));
  return { bas: arrondi(kcal * (1 - MARGE_ESTIMATION)), haut: arrondi(kcal * (1 + MARGE_ESTIMATION)) };
}

/**
 * Un nombre saisi au téléphone (« 74,5 » ou « 74.5 », espaces tolérés), dans
 * ses bornes, arrondi au nombre de décimales voulu ; `null` sinon.
 */
export function lireNombre(
  brut: FormDataEntryValue | null,
  min: number,
  max: number,
  decimales = 0
): number | null {
  if (typeof brut !== "string") return null;
  const texte = brut.replace(/\s/g, "").replace(",", ".");
  if (texte === "" || !/^\d+(\.\d+)?$/.test(texte)) return null;
  const facteur = 10 ** decimales;
  const valeur = Math.round(Number(texte) * facteur) / facteur;
  return valeur >= min && valeur <= max ? valeur : null;
}

/**
 * L'indice de masse corporelle : le poids (kg) divisé par la taille (m) au
 * carré, à un chiffre après la virgule. Une mesure brute, sans catégorie : chez
 * un sportif, il ne sépare pas le muscle de la graisse.
 */
export function imc(poidsKg: number, tailleCm: number | null): number | null {
  if (tailleCm === null || tailleCm <= 0) return null;
  const metres = tailleCm / 100;
  return Math.round((poidsKg / (metres * metres)) * 10) / 10;
}

/** Les kcal d'un jour : la somme des repas pris ce jour-là. */
export function totalDuJour(repas: readonly RepasSante[], jour: string): number {
  return repas.filter((r) => r.jour === jour).reduce((somme, r) => somme + r.kcal, 0);
}

export type JourneeRepas = { jour: string; total: number; repas: RepasSante[] };

/** L'historique : un jour par ligne, le plus récent d'abord, ses repas dans l'ordre où ils ont été pris. */
export function historiqueRepas(repas: readonly RepasSante[]): JourneeRepas[] {
  const parJour = new Map<string, RepasSante[]>();
  for (const r of repas) parJour.set(r.jour, [...(parJour.get(r.jour) ?? []), r]);
  return [...parJour.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([jour, liste]) => {
      const tries = [...liste].sort((a, b) => a.creeLe.localeCompare(b.creeLe));
      return { jour, total: tries.reduce((somme, r) => somme + r.kcal, 0), repas: tries };
    });
}

/** Les pas déclarés pour ce jour, ou `null` s'il n'y en a pas. */
export function pasDuJour(pas: readonly PasSante[], jour: string): number | null {
  return pas.find((p) => p.jour === jour)?.pas ?? null;
}

/** Le dernier poids saisi, ou `null`. */
export function dernierPoids(poids: readonly PoidsSante[]): PoidsSante | null {
  return [...poids].sort((a, b) => a.jour.localeCompare(b.jour)).at(-1) ?? null;
}

export type PointPoids = { jour: string; poidsKg: number; imc: number | null };

/** Les points de la courbe : les `nombre` dernières pesées, de la plus ancienne à la plus récente. */
export function courbePoids(
  poids: readonly PoidsSante[],
  tailleCm: number | null,
  nombre = 10
): PointPoids[] {
  return [...poids]
    .sort((a, b) => a.jour.localeCompare(b.jour))
    .slice(-nombre)
    .map((p) => ({ jour: p.jour, poidsKg: p.poidsKg, imc: imc(p.poidsKg, tailleCm) }));
}

export type GeometriePoids = {
  points: { x: number; y: number }[];
  haut: number;
  bas: number;
};

/**
 * Place les pesées dans un cadre `largeur` × `hauteur` : un point par pesée,
 * espacés régulièrement, l'axe vertical arrondi au kilo avec une marge, pour
 * qu'une variation de 300 g ne ressemble pas à une chute.
 */
export function geometriePoids(
  points: readonly PointPoids[],
  largeur: number,
  hauteur: number
): GeometriePoids {
  if (points.length === 0) return { points: [], haut: 0, bas: 0 };
  const valeurs = points.map((p) => p.poidsKg);
  const haut = Math.ceil(Math.max(...valeurs) + 1);
  const bas = Math.floor(Math.min(...valeurs) - 1);
  const pas = points.length === 1 ? 0 : largeur / (points.length - 1);
  return {
    haut,
    bas,
    points: points.map((p, index) => ({
      x: points.length === 1 ? largeur / 2 : index * pas,
      y: ((haut - p.poidsKg) / (haut - bas)) * hauteur,
    })),
  };
}

/** Le jour choisi dans un formulaire, s'il est dans la fenêtre permise ; sinon `null`. */
export function jourDansLaFenetre(
  brut: FormDataEntryValue | null,
  aujourdhui: string,
  joursEnArriere: number
): string | null {
  if (brut === null || brut === "") return aujourdhui;
  if (typeof brut !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(brut)) return null;
  return brut <= aujourdhui && brut >= ajouterJours(aujourdhui, -joursEnArriere) ? brut : null;
}

// --- Eau et sommeil (D122) -------------------------------------------------

/** Arrondi au centilitre : 0,25 + 0,5 doit faire 0,75, jamais 0,7500000001. */
function arrondiLitres(valeur: number): number {
  return Math.round(valeur * 100) / 100;
}

/** Les litres bus un jour donné. */
export function totalEauDuJour(eau: readonly EauSante[], jour: string): number {
  return arrondiLitres(eau.filter((e) => e.jour === jour).reduce((somme, e) => somme + e.litres, 0));
}

export type JourneeEau = { jour: string; litres: number };

/** Les `nombre` derniers jours, aujourd'hui compris, du plus récent au plus ancien (0 L les jours sans rien). */
export function historiqueEau(
  eau: readonly EauSante[],
  aujourdhui: string,
  nombre = JOURS_HISTORIQUE
): JourneeEau[] {
  return Array.from({ length: nombre }, (_, recul) => {
    const jour = ajouterJours(aujourdhui, -recul);
    return { jour, litres: totalEauDuJour(eau, jour) };
  });
}

/** La gorgée la plus récente du jour, celle que « retirer la dernière » enlève ; `null` s'il n'y en a pas. */
export function derniereEauDuJour(eau: readonly EauSante[], jour: string): EauSante | null {
  return (
    [...eau].filter((e) => e.jour === jour).sort((a, b) => a.creeLe.localeCompare(b.creeLe)).at(-1) ?? null
  );
}

/** « 23:30 » → 1 410 minutes ; `null` si ce n'est pas une heure. */
export function minutesDe(heure: string): number | null {
  const trouve = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(heure);
  if (trouve === null) return null;
  return Number(trouve[1]) * 60 + Number(trouve[2]);
}

/**
 * La durée d'une nuit, en minutes : du coucher au lever, en passant minuit si
 * le lever est « avant » le coucher (23 h 30 → 7 h 15 = 7 h 45). `null` si une
 * heure est fausse ou si la durée sort des bornes (au plus 16 heures).
 */
export function dureeNuit(coucher: string, lever: string): number | null {
  const debut = minutesDe(coucher);
  const fin = minutesDe(lever);
  if (debut === null || fin === null) return null;
  const duree = fin > debut ? fin - debut : fin + 24 * 60 - debut;
  const [min, max] = BORNES_SANTE.nuitMinutes;
  return duree >= min && duree <= max ? duree : null;
}

/** 465 minutes → « 7 h 45 ». */
export function formaterDuree(minutes: number): string {
  const heures = Math.floor(minutes / 60);
  const reste = minutes % 60;
  return `${heures} h ${String(reste).padStart(2, "0")}`;
}

export type LigneNuit = { jour: string; nuit: NuitSante | null; minutes: number | null };

/** Les `nombre` dernières nuits (jour du lever), aujourd'hui compris, de la plus récente à la plus ancienne. */
export function historiqueSommeil(
  nuits: readonly NuitSante[],
  aujourdhui: string,
  nombre = JOURS_HISTORIQUE
): LigneNuit[] {
  return Array.from({ length: nombre }, (_, recul) => {
    const jour = ajouterJours(aujourdhui, -recul);
    const nuit = nuits.find((n) => n.jour === jour) ?? null;
    return { jour, nuit, minutes: nuit === null ? null : dureeNuit(nuit.coucher, nuit.lever) };
  });
}
