import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { fabriquerEspaceDemo } from "@/lib/donnees/evolution";
import type { ResultatJoueur } from "@/lib/evaluation/fiche";
import type { Atelier, Journee } from "@/lib/evaluation/types";
import {
  bilanDesTests,
  forcesEtAxes,
  geometrieCourbe,
  historique,
  meilleurRang,
  regrouperParTest,
  separerRendezVous,
  testPrincipal,
} from "@/lib/evolution/calculs";
import type { TestSuivi } from "@/lib/evolution/types";
import { textes } from "@/textes/fr";

/**
 * L'espace joueur « XI Évolution » (D78) : les calculs purs, et les garde-fous
 * de la maquette (pas de note, pas de « séance », couleurs de la charte).
 */

function test(partiel: Partial<TestSuivi> & Pick<TestSuivi, "cle">): TestSuivi {
  return {
    nom: partiel.cle,
    dimension: "Vitesse",
    version: 1,
    unite: "s",
    sens: "plus_bas",
    erreurType: 0.05,
    erreurTypeMesuree: true,
    decimales: 2,
    mesures: [],
    rang: null,
    progression: null,
    ecart: null,
    ...partiel,
  };
}

function journee(id: string, date: string): Journee {
  return {
    id,
    clubId: "c",
    libelle: `Journée ${id}`,
    date,
    lieu: null,
    conditions: null,
    type: "retest",
    statut: "publiee",
    publieeLe: null,
  };
}

function atelier(protocoleId: string, version: number): Atelier {
  return {
    id: `a-${protocoleId}`,
    clubId: "c",
    journeeId: "j",
    protocoleId,
    protocoleNom: "Sprint 30 m",
    protocoleVersion: version,
    dimension: "Vitesse",
    unite: "s",
    sens: "plus_bas",
    methode: "saisie",
    decimales: 2,
    erreurType: 0.05,
    erreurTypeMesuree: true,
    nbTentatives: 2,
    evaluateurId: null,
    evaluateurNom: null,
    groupe: "milieux",
    aMoi: false,
  };
}

function resultat(
  protocoleId: string,
  version: number,
  date: string,
  valeur: number
): ResultatJoueur {
  return {
    atelier: atelier(protocoleId, version),
    journee: journee(date, date),
    valeur,
    rang: { rang: 2, effectif: 10, exAequo: false },
    progression: null,
    ecart: null,
    dateComparaison: null,
    tentativesEcartees: 0,
  };
}

describe("regrouperParTest", () => {
  it("ne mélange jamais deux versions d'un protocole dans une courbe", () => {
    const tests = regrouperParTest([
      resultat("sprint-v1", 1, "2026-09-01", 4.4),
      resultat("sprint-v1", 1, "2026-10-01", 4.3),
      resultat("sprint-v2", 2, "2026-11-01", 4.2),
    ]);
    expect(tests).toHaveLength(2);
    expect(tests.find((t) => t.cle === "sprint-v1")?.mesures).toHaveLength(2);
    expect(tests.find((t) => t.cle === "sprint-v2")?.mesures).toHaveLength(1);
  });

  it("range les mesures de la plus ancienne à la plus récente, et écarte les essais nuls", () => {
    const [seul] = regrouperParTest([
      resultat("s", 1, "2026-10-01", 4.3),
      resultat("s", 1, "2026-09-01", 4.4),
      resultat("s", 1, "2026-11-01", Number.NaN),
    ]);
    expect(seul?.mesures.map((m) => m.date)).toEqual(["2026-09-01", "2026-10-01"]);
  });
});

describe("bilanDesTests", () => {
  it("compte au lieu de noter : progrès, incertains, reculs, journées", () => {
    const bilan = bilanDesTests([
      test({ cle: "a", progression: "progres", mesures: [{ date: "2026-09-01", libelle: "", valeur: 1 }, { date: "2026-10-01", libelle: "", valeur: 1 }] }),
      test({ cle: "b", progression: "incertain", mesures: [{ date: "2026-10-01", libelle: "", valeur: 1 }, { date: "2026-11-01", libelle: "", valeur: 1 }] }),
      test({ cle: "c", progression: "recul", mesures: [{ date: "2026-11-01", libelle: "", valeur: 1 }] }),
      test({ cle: "d" }),
    ]);
    expect(bilan).toEqual({
      mesures: 3,
      progres: 1,
      incertains: 1,
      reculs: 1,
      premieres: 1,
      journees: 3,
      derniereDate: "2026-11-01",
    });
  });

  it("dit zéro partout pour un joueur jamais évalué (T07)", () => {
    expect(bilanDesTests([]).mesures).toBe(0);
    expect(bilanDesTests([]).derniereDate).toBeNull();
  });
});

describe("forcesEtAxes", () => {
  const rang = (r: number) => ({ rang: r, effectif: 24, exAequo: false });

  it("premier tiers = point fort, dernier tiers ou recul = axe, sans rang = rien", () => {
    const { forces, axes } = forcesEtAxes([
      test({ cle: "fort", rang: rang(2) }),
      test({ cle: "moyen", rang: rang(12) }),
      test({ cle: "faible", rang: rang(20) }),
      test({ cle: "recul", rang: rang(1), progression: "recul" }),
      test({ cle: "sans-rang" }),
    ]);
    expect(forces.map((r) => r.test.cle)).toEqual(["fort"]);
    expect(axes.map((r) => r.test.cle).sort()).toEqual(["faible", "recul"]);
    expect(axes.find((r) => r.test.cle === "recul")?.raison).toBe("recul");
  });

  it("le meilleur rang est relatif à l'effectif", () => {
    const meilleur = meilleurRang([
      test({ cle: "a", rang: { rang: 3, effectif: 24, exAequo: false } }),
      test({ cle: "b", rang: { rang: 2, effectif: 4, exAequo: false } }),
    ]);
    expect(meilleur?.cle).toBe("a");
  });
});

describe("historique", () => {
  it("lit chaque mesure par rapport à la précédente du même test, avec 2 × l'erreur type", () => {
    const lignes = historique([
      test({
        cle: "s",
        mesures: [
          { date: "2026-09-01", libelle: "", valeur: 4.4 },
          { date: "2026-10-01", libelle: "", valeur: 4.38 },
          { date: "2026-11-01", libelle: "", valeur: 4.2 },
        ],
      }),
    ]);
    expect(lignes.map((l) => l.date)).toEqual(["2026-11-01", "2026-10-01", "2026-09-01"]);
    expect(lignes.map((l) => l.lecture)).toEqual(["progres", "incertain", null]);
  });

  it("ne déclare rien tant que l'erreur type est estimée", () => {
    const lignes = historique([
      test({
        cle: "s",
        erreurTypeMesuree: false,
        mesures: [
          { date: "2026-09-01", libelle: "", valeur: 4.4 },
          { date: "2026-10-01", libelle: "", valeur: 4.0 },
        ],
      }),
    ]);
    expect(lignes.every((l) => l.lecture === null)).toBe(true);
  });

  it("la courbe principale est celle du test le plus mesuré", () => {
    const principal = testPrincipal([
      test({ cle: "un", mesures: [{ date: "2026-09-01", libelle: "", valeur: 1 }] }),
      test({
        cle: "deux",
        mesures: [
          { date: "2026-09-01", libelle: "", valeur: 1 },
          { date: "2026-10-01", libelle: "", valeur: 1 },
        ],
      }),
    ]);
    expect(principal?.cle).toBe("deux");
  });
});

describe("geometrieCourbe", () => {
  const mesures = [
    { date: "2026-09-01", libelle: "", valeur: 4.4 },
    { date: "2026-10-01", libelle: "", valeur: 4.2 },
  ];

  it("met le meilleur en haut : un temps plus court monte", () => {
    const { points } = geometrieCourbe({ mesures, sens: "plus_bas", erreurType: 0.05 }, 100, 100);
    expect(points[1]!.y).toBeLessThan(points[0]!.y);
  });

  it("une hauteur plus grande monte aussi", () => {
    const { points } = geometrieCourbe(
      { mesures: [{ ...mesures[0]!, valeur: 40 }, { ...mesures[1]!, valeur: 44 }], sens: "plus_haut", erreurType: 1.5 },
      100,
      100
    );
    expect(points[1]!.y).toBeLessThan(points[0]!.y);
  });

  it("garde chaque point et sa barre d'erreur dans le cadre", () => {
    const { points } = geometrieCourbe({ mesures, sens: "plus_bas", erreurType: 0.05 }, 100, 80);
    for (const point of points) {
      expect(point.yHaut).toBeGreaterThanOrEqual(0);
      expect(point.yBas).toBeLessThanOrEqual(80);
      expect(point.yHaut).toBeLessThan(point.y);
      expect(point.yBas).toBeGreaterThan(point.y);
    }
  });

  it("ne trace rien sans mesure, et centre une mesure seule", () => {
    expect(geometrieCourbe({ mesures: [], sens: "plus_bas", erreurType: 0.05 }, 100, 80).points).toEqual([]);
    const seul = geometrieCourbe({ mesures: [mesures[0]!], sens: "plus_bas", erreurType: 0.05 }, 100, 80);
    expect(seul.points[0]!.x).toBe(50);
  });
});

describe("la maquette XI Évolution (D78)", () => {
  const espace = fabriquerEspaceDemo();

  it("montre chaque état au moins une fois : progrès, incertain, recul", () => {
    const lectures = new Set(espace.tests.map((t) => t.progression));
    expect(lectures).toEqual(new Set(["progres", "incertain", "recul"]));
  });

  it("a des points forts et des axes de travail calculés, pas écrits", () => {
    const { forces, axes } = forcesEtAxes(espace.tests);
    expect(forces.length).toBeGreaterThan(0);
    expect(axes.length).toBeGreaterThan(0);
  });

  it("remplit chaque rubrique de « Plus »", () => {
    expect(espace.maquette?.quetesSemaine.length).toBeGreaterThan(0);
    expect(espace.maquette?.defisSpeciaux.length).toBeGreaterThan(0);
    expect(espace.maquette?.conseils.length).toBeGreaterThan(0);
    expect(espace.maquette?.recommandations.length).toBeGreaterThan(0);
    expect(separerRendezVous(espace.aVenir).prochainMatch).not.toBeNull();
  });

  it("n'écrit ni « séance », ni note sur 100, ni « niveau » (D74, D5)", () => {
    const tout = JSON.stringify(espace) + JSON.stringify(textes.evolution);
    expect(tout).not.toMatch(/séance/iu);
    expect(tout).not.toMatch(/\/\s*100/u);
    expect(tout).not.toMatch(/niveau global/iu);
  });

  it("ne parle ni de présence, ni de santé, ni de capteurs (hors V1)", () => {
    const tout = JSON.stringify(espace.maquette);
    expect(tout).not.toMatch(/présence|pointage|calori|bien-être|km\b|GPS/iu);
  });

  it("ne dessine aucun radar dans l'espace joueur", () => {
    const dossier = "src/components/evolution";
    for (const fichier of [
      "EspaceJoueurVue.tsx",
      "OngletProfil.tsx",
      "OngletProgression.tsx",
      "OngletPlus.tsx",
    ]) {
      const source = readFileSync(`${dossier}/${fichier}`, "utf8");
      expect(source).not.toMatch(/<polygon/u);
    }
  });
});
