/**
 * Le suivi santé du joueur FICTIF de la maquette (D83, D19) : quelques jours de
 * repas, six semaines de pesées, une semaine de pas. Aucune donnée réelle.
 */

import { ajouterJours } from "@/lib/quete/jours";
import type { SuiviSante } from "@/lib/sante/telephone";
import type { DonneesSante, EauSante, NuitSante, PasSante, PoidsSante, RepasSante } from "@/lib/sante/types";

const REPAS_TYPES: readonly { libelle: string; kcal: number; source: RepasSante["source"] }[] = [
  { libelle: "Flocons d'avoine, banane, yaourt", kcal: 520, source: "photo" },
  { libelle: "Riz, poulet, haricots verts", kcal: 740, source: "photo" },
  { libelle: "Fromage blanc, amandes", kcal: 260, source: "saisie" },
  { libelle: "Pâtes complètes, thon, tomates", kcal: 810, source: "photo" },
];

const POIDS: readonly number[] = [76.8, 76.4, 76.5, 75.9, 75.6, 75.8, 75.2];
const PAS: readonly number[] = [9120, 7480, 11250, 6830, 10340, 8970, 6215];

export function fabriquerSanteDemo(aujourdhui: string): DonneesSante {
  const repas: RepasSante[] = [];
  // Hier et les quatre jours d'avant : quatre repas ; aujourd'hui : le petit déjeuner.
  for (let recul = 5; recul >= 0; recul -= 1) {
    const jour = ajouterJours(aujourdhui, -recul);
    const nombre = recul === 0 ? 1 : recul === 3 ? 3 : 4;
    REPAS_TYPES.slice(0, nombre).forEach((type, index) => {
      repas.push({
        id: `c0000000-0000-4000-8000-${String(recul * 10 + index).padStart(12, "0")}`,
        jour,
        libelle: type.libelle,
        kcal: type.kcal + (recul % 2 === 0 ? 0 : 40),
        source: type.source,
        creeLe: `${jour}T${String(8 + index * 4).padStart(2, "0")}:00:00.000Z`,
      });
    });
  }
  const poids: PoidsSante[] = POIDS.map((poidsKg, index) => ({
    id: `d0000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    jour: ajouterJours(aujourdhui, -(POIDS.length - 1 - index) * 7),
    poidsKg,
  }));
  // Les pas de la semaine, aujourd'hui compris.
  const pas: PasSante[] = PAS.map((nombre, index) => ({
    id: `e0000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    jour: ajouterJours(aujourdhui, -(PAS.length - 1 - index)),
    pas: nombre,
  }));
  return { profil: { tailleCm: 181, activeLe: ajouterJours(aujourdhui, -42), photoIaLe: null }, repas, poids, pas };
}

const NUITS: readonly { coucher: string; lever: string }[] = [
  { coucher: "23:10", lever: "07:05" },
  { coucher: "22:45", lever: "06:50" },
  { coucher: "00:20", lever: "07:30" },
  { coucher: "23:00", lever: "07:15" },
  { coucher: "22:30", lever: "06:40" },
  { coucher: "23:40", lever: "08:10" },
  { coucher: "23:05", lever: "07:00" },
];

/** Les litres de chaque jour de la semaine d'exemple, faits de verres de 0,25 et 0,5 L. */
const EAU: readonly (readonly number[])[] = [
  [0.5, 0.5, 0.25, 0.5],
  [0.5, 0.5, 0.5, 0.5, 0.25],
  [0.25, 0.5, 0.5],
  [0.5, 0.5, 0.5, 0.5, 0.5],
  [0.5, 0.25, 0.5, 0.25],
  [0.5, 0.5, 0.5, 0.25, 0.25],
  [0.5, 0.25],
];

/**
 * La semaine d'EXEMPLE de l'onglet Santé (D122) : montrée au joueur tant qu'il
 * n'a rien noté, marquée « Exemple », jamais écrite dans son téléphone ni
 * mélangée à ses données. Les mêmes repas et pesées que la maquette, plus
 * l'eau et le sommeil, sans les pas.
 */
export function fabriquerExempleSante(aujourdhui: string): SuiviSante {
  const base = fabriquerSanteDemo(aujourdhui);
  const eau: EauSante[] = [];
  EAU.forEach((verres, recul) => {
    const jour = ajouterJours(aujourdhui, -recul);
    verres.forEach((litres, index) => {
      eau.push({
        id: `f0000000-0000-4000-8000-${String(recul * 10 + index).padStart(12, "0")}`,
        jour,
        litres,
        creeLe: `${jour}T${String(8 + index * 2).padStart(2, "0")}:00:00.000Z`,
      });
    });
  });
  const nuits: NuitSante[] = NUITS.map((nuit, recul) => ({
    id: `a1000000-0000-4000-8000-${String(recul).padStart(12, "0")}`,
    jour: ajouterJours(aujourdhui, -recul),
    ...nuit,
  }));
  return {
    profil: { tailleCm: 181, activeLe: ajouterJours(aujourdhui, -42), photoIaLe: null, objectifEauL: 2.5 },
    repas: base.repas,
    poids: base.poids,
    eau,
    nuits,
    // Aucun pouls d'exemple : une mesure ne s'invente pas (D137).
    pouls: [],
  };
}
