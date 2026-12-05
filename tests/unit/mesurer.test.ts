import { describe, expect, it } from "vitest";

import {
  entraineursPourMesurer,
  mesureDejaLancee,
  typeDeLaMesure,
  type MesureEnCours,
} from "@/lib/evaluation/mesurer";

/** D101 : le bouton « Mesurer » d'un test (réponse à la question 31). */

function mesure(surcharge: Partial<MesureEnCours> = {}): MesureEnCours {
  return {
    journeeId: "j1",
    atelierId: "a1",
    date: "2027-03-03",
    protocoleId: "p1",
    protocoleNom: "Sprint 30 m",
    evaluateurId: "e1",
    evaluateurNom: "Coach Un",
    aMoi: false,
    joueursMesures: 0,
    ...surcharge,
  };
}

describe("type de la mesure", () => {
  it("« référence » la première fois, « re-test » ensuite", () => {
    expect(typeDeLaMesure("p1", new Set())).toBe("reference");
    expect(typeDeLaMesure("p1", new Set(["p2"]))).toBe("reference");
    expect(typeDeLaMesure("p1", new Set(["p1"]))).toBe("retest");
  });
});

describe("pas deux mesures pour un double appui", () => {
  const enCours = [mesure(), mesure({ atelierId: "a2", protocoleId: "p2" })];

  it("même test, même évaluateur, même jour : on rouvre celle qui existe", () => {
    expect(mesureDejaLancee(enCours, "p1", "e1", "2027-03-03")?.atelierId).toBe("a1");
  });

  it("un autre jour, un autre évaluateur ou un autre test : nouvelle mesure", () => {
    expect(mesureDejaLancee(enCours, "p1", "e1", "2027-03-04")).toBeUndefined();
    expect(mesureDejaLancee(enCours, "p1", "e2", "2027-03-03")).toBeUndefined();
    expect(mesureDejaLancee(enCours, "p3", "e1", "2027-03-03")).toBeUndefined();
    expect(mesureDejaLancee([], "p1", "e1", "2027-03-03")).toBeUndefined();
  });
});

describe("« Qui mesure ? »", () => {
  const entraineurs = [
    { userId: "u3", nom: "Zoé" },
    { userId: "u1", nom: "Élodie" },
    { userId: "u2", nom: "Bruno" },
  ];

  it("moi d'abord si je suis entraîneur, puis l'ordre alphabétique français", () => {
    expect(entraineursPourMesurer(entraineurs, "u3").map((e) => e.nom)).toEqual([
      "Zoé",
      "Bruno",
      "Élodie",
    ]);
  });

  it("sans moi dans la liste : l'ordre alphabétique seul, sans toucher à l'original", () => {
    expect(entraineursPourMesurer(entraineurs, "autre").map((e) => e.nom)).toEqual([
      "Bruno",
      "Élodie",
      "Zoé",
    ]);
    expect(entraineursPourMesurer(entraineurs, null)).toHaveLength(3);
    expect(entraineurs[0]?.nom).toBe("Zoé");
  });
});
