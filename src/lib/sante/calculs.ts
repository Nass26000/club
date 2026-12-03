/**
 * Les calculs de l'onglet Santé (D83). Rien de calculable n'est stocké : le
 * total du jour, l'historique, la courbe et l'IMC se refont à chaque affichage.
 */

import { ajouterJours } from "@/lib/quete/calculs";

import type { PasSante, PoidsSante, RepasSante } from "./types";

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
