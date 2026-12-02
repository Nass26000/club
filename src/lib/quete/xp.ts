/**
 * La formule d'XP (§06), seule et sans le catalogue : le téléphone l'utilise pour
 * annoncer l'XP avant la validation, le serveur pour la compter. Une seule
 * formule, un seul ordre de calcul : l'XP annoncée est toujours l'XP gagnée.
 */

import { BONUS_DE_SERIE, PALIER_MAX, PALIER_MIN, XP_DEFIS } from "./regles";
import type { DefiBonus } from "./types";

export function bonusDeSerie(serie: number): number {
  return BONUS_DE_SERIE.find((palier) => serie >= palier.jours)?.bonus ?? 1;
}

/** XP = somme des XP d'exercices × (1 + palier × 0,1) × bonus de série, arrondie ; défis en plus. */
export function calculerXp(
  sommeExercices: number,
  palier: number,
  serie: number,
  defis: readonly DefiBonus[] = []
): number {
  const borne = Math.min(PALIER_MAX, Math.max(PALIER_MIN, Math.round(palier)));
  const base = Math.round(sommeExercices * (1 + borne * 0.1) * bonusDeSerie(serie));
  return base + defis.reduce((total, defi) => total + XP_DEFIS[defi], 0);
}
