/**
 * Le suivi santé du joueur FICTIF de la maquette (D83, D19) : quelques jours de
 * repas, six semaines de pesées, une semaine de pas. Aucune donnée réelle.
 */

import { ajouterJours } from "@/lib/quete/calculs";
import type { DonneesSante, PasSante, PoidsSante, RepasSante } from "@/lib/sante/types";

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
