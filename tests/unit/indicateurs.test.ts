import { describe, expect, it } from "vitest";

import { indicateurs, type IdIndicateur } from "@/textes/indicateurs";
import { textes } from "@/textes/fr";

/**
 * Les bulles ⓘ des indicateurs (D106) : un texte court, juste et clair par
 * indicateur, sans note globale ni radar (CLAUDE.md).
 */

/** Les identifiants exigés par la spec (`docs/specs/acces-autorisations-indicateurs.md`, bloc 4). */
const EXIGES: readonly IdIndicateur[] = [
  "stats.joues",
  "stats.gagnes",
  "stats.nuls",
  "stats.perdus",
  "stats.butsPour",
  "stats.butsContre",
  "stats.difference",
  "stats.points",
  "stats.seriesSans",
  "stats.buteurs",
  "stats.passeurs",
  "stats.tempsDeJeu",
  "stats.cartons",
  "stats.totalVu",
  "classement.tableau",
  "effectif.noteGenerale",
  "effectif.noteQualite",
  "effectif.forme",
  "effectif.moral",
  "effectif.disponibilite",
  "effectif.scoreComportement",
  "evaluation.mesure",
  "evaluation.erreurType",
  "evaluation.rang",
  "evaluation.lecture",
  "evaluation.mediane",
  "joueur.minutes",
  "joueur.matchs",
  "joueur.buts",
  "joueur.passes",
  "joueur.cartons",
  "joueur.titularisations",
  "evolution.testsPasses",
  "evolution.progres",
  "evolution.incertains",
  "evolution.journees",
  "evolution.rangEquipe",
  "evolution.courbe",
  "quete.rang",
  "quete.palier",
  "quete.serie",
  "quete.xp",
  "quete.classement",
  "quete.avancement",
  "quete.bonus",
  "quete.decompte",
  "quete.statsXp",
  "quete.statsValidees",
  "course.duree",
  "course.distance",
  "course.allure",
  "course.deplacement",
  "course.denivele",
  "quete.statsExercices",
  "quete.statsBonus",
  "quete.statsAxes",
  "sante.kcalJour",
  "sante.estimation",
  "sante.poids",
  "sante.imc",
  "sante.eau",
  "sante.sommeil",
  "sante.pouls",
  "labo.hauteur",
  "entrainement.intensite",
  "entrainement.dureeTotale",
];

const entrees = Object.entries(indicateurs.entrees) as [IdIndicateur, { nom: string; texte: string }][];

/** Les phrases d'un texte : coupées après « . », « ! », « ? » ou « … » suivis d'un blanc ou de la fin. */
function phrases(texte: string): string[] {
  return texte
    .split(/(?<=[.!?…])\s+/u)
    .map((phrase) => phrase.trim())
    .filter((phrase) => phrase.length > 0);
}

describe("indicateurs : les textes des bulles ⓘ", () => {
  it("sont branchés dans fr.ts sous textes.indicateurs", () => {
    expect(textes.indicateurs).toBe(indicateurs);
    expect(textes.indicateurs.aide.length).toBeGreaterThan(0);
    expect(textes.indicateurs.fermer.length).toBeGreaterThan(0);
  });

  it("couvrent exactement les indicateurs de la spec", () => {
    expect(entrees.map(([id]) => id).sort()).toEqual([...EXIGES].sort());
  });

  it.each(entrees)("%s : un nom et un texte de 1 à 3 phrases, 300 signes au plus", (_id, entree) => {
    expect(entree.nom.trim().length).toBeGreaterThan(0);
    expect(entree.texte.trim().length).toBeGreaterThan(0);
    expect(entree.texte.length).toBeLessThanOrEqual(300);
    const nombre = phrases(entree.texte).length;
    expect(nombre).toBeGreaterThanOrEqual(1);
    expect(nombre).toBeLessThanOrEqual(3);
    expect(entree.texte).toMatch(/[.!?…]$/u);
  });

  it.each(entrees)("%s : jamais « sur 100 » ni « radar »", (_id, entree) => {
    for (const texte of [entree.nom, entree.texte]) {
      expect(texte.toLowerCase()).not.toMatch(/sur\s*100\b/u);
      expect(texte.toLowerCase()).not.toContain("radar");
    }
  });

  it("la note sur 99 est saisie par le staff, jamais calculée (D67)", () => {
    for (const id of ["effectif.noteGenerale", "effectif.noteQualite"] as const) {
      expect(indicateurs.entrees[id].texte).toContain("saisie par le staff");
      expect(indicateurs.entrees[id].texte).toContain("99");
    }
  });

  it("« incertain » = écart inférieur à 2 × l'erreur type", () => {
    for (const id of ["evaluation.lecture", "evolution.incertains"] as const) {
      expect(indicateurs.entrees[id].texte).toContain("2 × l'erreur type");
    }
  });
});
