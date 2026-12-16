import { describe, expect, it } from "vitest";

import { exerciceQuete } from "@/lib/quete/calculs";
import { bornesPeriode, statistiquesQuete } from "@/lib/quete/statistiques";
import type { DonneesQuete, JourneeQuete } from "@/lib/quete/types";

const AUJOURDHUI = "2026-12-16"; // un mercredi

function journee(jour: string, statut: JourneeQuete["statut"], exercices: number[] = [], defis: JourneeQuete["defis"] = []): JourneeQuete {
  return { id: `id-${jour}`, jour, statut, exercices, defis };
}

const DONNEES: DonneesQuete = {
  profil: { palierDepart: 1, commenceLe: "2026-11-01" } as DonneesQuete["profil"],
  tests: [],
  journees: [
    journee("2026-11-30", "validee", [65, 91]), // le mois d'avant
    journee("2026-12-14", "validee", [65, 91, 8], ["mur"]), // lundi
    journee("2026-12-15", "repos"),
    journee("2026-12-16", "validee", [5]),
  ],
};
const XP = [
  { jour: "2026-11-30", xp: 40 },
  { jour: "2026-12-14", xp: 160 },
  { jour: "2026-12-16", xp: 30 },
];

describe("les statistiques de la quête (D127)", () => {
  it("bornes : le jour, la semaine du lundi au dimanche, le mois entier", () => {
    expect(bornesPeriode("jour", AUJOURDHUI)).toEqual({ debut: "2026-12-16", fin: "2026-12-16" });
    expect(bornesPeriode("semaine", AUJOURDHUI)).toEqual({ debut: "2026-12-14", fin: "2026-12-20" });
    expect(bornesPeriode("mois", AUJOURDHUI)).toEqual({ debut: "2026-12-01", fin: "2026-12-31" });
    expect(bornesPeriode("mois", "2027-02-10")).toEqual({ debut: "2027-02-01", fin: "2027-02-28" });
  });

  it("le jour : seulement aujourd'hui", () => {
    const stats = statistiquesQuete(DONNEES, XP, AUJOURDHUI, "jour");
    expect(stats.jours).toHaveLength(1);
    expect(stats.xp).toBe(30);
    expect(stats.validees).toBe(1);
    expect(stats.exercices).toBe(1);
  });

  it("la semaine : sept jours, les jours à venir comptent zéro", () => {
    const stats = statistiquesQuete(DONNEES, XP, AUJOURDHUI, "semaine");
    expect(stats.jours).toHaveLength(7);
    expect(stats.jours.filter((jour) => jour.aVenir)).toHaveLength(4);
    expect(stats.xp).toBe(190);
    expect(stats.validees).toBe(2);
    expect(stats.exercices).toBe(4);
    expect(stats.bonus).toBe(1);
    expect(stats.repos).toBe(1);
  });

  it("le mois : rien du mois d'avant", () => {
    const stats = statistiquesQuete(DONNEES, XP, AUJOURDHUI, "mois");
    expect(stats.jours).toHaveLength(31);
    expect(stats.xp).toBe(190);
    expect(stats.validees).toBe(2);
  });

  it("les axes additionnent ceux des exercices faits", () => {
    const stats = statistiquesQuete(DONNEES, XP, AUJOURDHUI, "jour");
    const attendu = exerciceQuete(5)?.axes ?? {};
    for (const [axe, valeur] of Object.entries(attendu)) {
      expect(stats.axes[axe as keyof typeof stats.axes]).toBe(valeur);
    }
  });

  it("un repos ne donne pas d'XP", () => {
    const stats = statistiquesQuete(DONNEES, [{ jour: "2026-12-15", xp: 99 }], AUJOURDHUI, "semaine");
    expect(stats.jours.find((jour) => jour.jour === "2026-12-15")?.xp).toBe(0);
  });
});
