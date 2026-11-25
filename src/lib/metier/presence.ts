import type { MotifAbsence } from "@/lib/donnees/types";

/**
 * Présence, séries et temps de jeu. Calculés à la volée, jamais stockés
 * (règle non négociable de `CLAUDE.md`).
 */

export type PointagePresence = {
  present: boolean;
  motif: MotifAbsence | null;
  /** Date ISO, pour les fenêtres glissantes. */
  date: string;
};

/**
 * Taux de présence en pourcentage, ou `null` si la personne n'a jamais été
 * convoquée — on n'affiche pas 0 % à quelqu'un qu'on n'a jamais appelé.
 */
export function tauxPresence(pointages: readonly PointagePresence[]): number | null {
  if (pointages.length === 0) return null;
  const presents = pointages.filter((pointage) => pointage.present).length;
  return (presents * 100) / pointages.length;
}

/** Garde les pointages des `semaines` dernières semaines avant `finIso` incluse. */
export function fenetreGlissante(
  pointages: readonly PointagePresence[],
  finIso: string,
  semaines: number
): PointagePresence[] {
  const fin = new Date(`${finIso}T23:59:59Z`).getTime();
  const debut = fin - semaines * 7 * 24 * 3600 * 1000;
  return pointages.filter((pointage) => {
    const instant = new Date(`${pointage.date}T12:00:00Z`).getTime();
    return instant >= debut && instant <= fin;
  });
}

/**
 * Séances suivies d'affilée, en remontant depuis la plus récente (XI-06).
 * Une absence pour blessure ne casse pas la série : elle est ignorée.
 */
export function seriePresence(pointages: readonly PointagePresence[]): number {
  const chronologique = [...pointages].sort((a, b) => a.date.localeCompare(b.date));
  let serie = 0;
  for (let index = chronologique.length - 1; index >= 0; index--) {
    const pointage = chronologique[index];
    if (pointage === undefined) continue;
    if (pointage.present) {
      serie++;
      continue;
    }
    if (pointage.motif === "blesse") continue; // ne casse pas la série
    break;
  }
  return serie;
}

export type MinutesJouees = {
  minuteEntree: number | null;
  minuteSortie: number | null;
};

/** Minutes cumulées. Une personne non entrée en jeu compte zéro. */
export function tempsDeJeu(lignes: readonly MinutesJouees[]): number {
  return lignes.reduce((total, ligne) => {
    if (ligne.minuteEntree === null) return total;
    const sortie = ligne.minuteSortie ?? 90;
    return total + Math.max(0, sortie - ligne.minuteEntree);
  }, 0);
}
