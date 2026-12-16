/**
 * Les statistiques de la quête (D127) : ce que le joueur a fait sur un jour,
 * une semaine (du lundi au dimanche) ou un mois. Tout se recalcule à chaque
 * affichage depuis ses journées, rien n'est stocké. Des comptes bruts : XP,
 * quêtes validées, exercices faits, quêtes bonus, axes travaillés. Jamais une
 * note, jamais un pourcentage ; ni calories ni fréquence cardiaque (données de
 * santé, et rien ne les mesure).
 */

import { ajouterJours, type Axes, axesVides, exerciceQuete, lundiDe } from "./calculs";
import { AXES_QUETE, type DonneesQuete, type StatutJournee } from "./types";

export const PERIODES_QUETE = ["jour", "semaine", "mois"] as const;
export type PeriodeQuete = (typeof PERIODES_QUETE)[number];

export type JourStatistique = {
  jour: string;
  xp: number;
  statut: StatutJournee | null;
  /** Un jour encore à venir dans la période (semaine, mois) : rien à compter. */
  aVenir: boolean;
};

export type StatistiquesQuete = {
  periode: PeriodeQuete;
  debut: string;
  fin: string;
  jours: readonly JourStatistique[];
  xp: number;
  validees: number;
  exercices: number;
  bonus: number;
  repos: number;
  axes: Axes;
};

/** Le premier et le dernier jour de la période qui contient `aujourdhui`. */
export function bornesPeriode(periode: PeriodeQuete, aujourdhui: string): { debut: string; fin: string } {
  if (periode === "jour") return { debut: aujourdhui, fin: aujourdhui };
  if (periode === "semaine") {
    const lundi = lundiDe(aujourdhui);
    return { debut: lundi, fin: ajouterJours(lundi, 6) };
  }
  const debut = `${aujourdhui.slice(0, 7)}-01`;
  let fin = debut;
  while (ajouterJours(fin, 1).slice(0, 7) === debut.slice(0, 7)) fin = ajouterJours(fin, 1);
  return { debut, fin };
}

export function statistiquesQuete(
  donnees: DonneesQuete,
  xpParJour: readonly { jour: string; xp: number }[],
  aujourdhui: string,
  periode: PeriodeQuete
): StatistiquesQuete {
  const { debut, fin } = bornesPeriode(periode, aujourdhui);
  const xpDuJour = new Map(xpParJour.map((ligne) => [ligne.jour, ligne.xp]));
  const journeeDu = new Map(donnees.journees.map((journee) => [journee.jour, journee]));
  const axes = axesVides();

  const jours: JourStatistique[] = [];
  let validees = 0;
  let exercices = 0;
  let bonus = 0;
  let repos = 0;
  for (let jour = debut; jour <= fin; jour = ajouterJours(jour, 1)) {
    const aVenir = jour > aujourdhui;
    const journee = aVenir ? undefined : journeeDu.get(jour);
    const statut = journee?.statut ?? null;
    if (journee?.statut === "validee") {
      validees += 1;
      exercices += journee.exercices.length;
      bonus += journee.defis.length;
      for (const numero of journee.exercices) {
        const exercice = exerciceQuete(numero);
        if (exercice === undefined) continue;
        for (const axe of AXES_QUETE) axes[axe] += exercice.axes[axe] ?? 0;
      }
    } else if (journee?.statut === "repos") {
      repos += 1;
    }
    jours.push({ jour, xp: statut === "validee" ? (xpDuJour.get(jour) ?? 0) : 0, statut, aVenir });
  }

  return {
    periode,
    debut,
    fin,
    jours,
    xp: jours.reduce((total, jour) => total + jour.xp, 0),
    validees,
    exercices,
    bonus,
    repos,
    axes,
  };
}
