import { describe, expect, it } from "vitest";

import { assemblerResultats } from "@/lib/evaluation/fiche";
import type { Atelier, Journee } from "@/lib/evaluation/types";
import { lireToutesLesLignes, LIGNES_PAR_PAGE } from "@/lib/supabase/pages";

/**
 * Les résultats d'un joueur, assemblés en une fois à partir de ses tentatives
 * (avant : une lecture de la base par atelier). Mêmes réponses qu'avant : la
 * meilleure mesure, la comparaison sur la MÊME version du test, l'ordre.
 */

function journee(id: string, date: string): Journee {
  return {
    id, clubId: "c", libelle: id, date, lieu: null, conditions: null,
    type: "standard" as Journee["type"], statut: "publiee", publieeLe: date,
  };
}

function atelier(id: string, journeeId: string, protocoleId: string, plus: Partial<Atelier> = {}): Atelier {
  return {
    id, clubId: "c", journeeId, protocoleId, protocoleNom: protocoleId, protocoleVersion: 1,
    dimension: "Vitesse", unite: "s", sens: "plus_bas", methode: "chrono" as Atelier["methode"],
    decimales: 2, erreurType: 0.05, erreurTypeMesuree: true, nbTentatives: 3,
    evaluateurId: null, evaluateurNom: null, groupe: "tous", aMoi: false, ...plus,
  };
}

const tentative = (atelierId: string, valeurBrute: number, valide = true, joueurId = "moi") => ({
  atelierId, joueurId, valeurBrute, valide,
});

// La base rend les journées de la plus récente à la plus ancienne.
const JOURNEES = [journee("j3", "2026-11-10"), journee("j2", "2026-10-01"), journee("j1", "2026-09-01")];

describe("les résultats d'un joueur", () => {
  it("garde la meilleure mesure et compare à la journée d'avant la plus proche", () => {
    const resultats = assemblerResultats(
      "moi",
      JOURNEES,
      [atelier("a3", "j3", "sprint"), atelier("a2", "j2", "sprint"), atelier("a1", "j1", "sprint")],
      [
        tentative("a1", 4.1),
        tentative("a2", 4.6), tentative("a2", 4.5),
        tentative("a3", 4.3), tentative("a3", 4.2), tentative("a3", 3.9, false),
      ]
    );
    expect(resultats.map((r) => r.journee.id)).toEqual(["j3", "j2", "j1"]);
    const dernier = resultats[0];
    expect(dernier?.valeur).toBe(4.2);
    // Comparé à j2 (4,5), pas à j1 (4,1), et à la meilleure de j2, pas la première.
    expect(dernier?.dateComparaison).toBe("2026-10-01");
    expect(dernier?.ecart).toBeCloseTo(-0.3);
    expect(dernier?.progression).not.toBeNull();
    expect(dernier?.tentativesEcartees).toBe(1);
    // La toute première mesure n'a rien à quoi se comparer.
    expect(resultats[2]?.dateComparaison).toBeNull();
  });

  it("ne compare jamais deux versions d'un test", () => {
    const resultats = assemblerResultats(
      "moi",
      JOURNEES,
      [atelier("a3", "j3", "sprint-v2"), atelier("a1", "j1", "sprint-v1")],
      [tentative("a1", 4.5), tentative("a3", 4.2)]
    );
    expect(resultats[0]?.ecart).toBeNull();
    expect(resultats[0]?.progression).toBeNull();
  });

  it("toutes les tentatives écartées : le test est passé, sans mesure", () => {
    const [seul] = assemblerResultats(
      "moi", JOURNEES, [atelier("a1", "j1", "sprint")], [tentative("a1", 4.5, false)]
    );
    expect(Number.isNaN(seul?.valeur)).toBe(true);
    expect(seul?.tentativesEcartees).toBe(1);
  });

  it("sans erreur type mesurée, aucun progrès n'est déclaré, mais l'écart reste", () => {
    const [dernier] = assemblerResultats(
      "moi",
      JOURNEES,
      [
        atelier("a3", "j3", "sprint", { erreurTypeMesuree: false }),
        atelier("a1", "j1", "sprint", { erreurTypeMesuree: false }),
      ],
      [tentative("a1", 4.5), tentative("a3", 4.2)]
    );
    expect(dernier?.progression).toBeNull();
    expect(dernier?.ecart).toBeCloseTo(-0.3);
  });

  it("ignore les tentatives d'un autre joueur et les ateliers sans journée lisible", () => {
    expect(
      assemblerResultats(
        "moi",
        JOURNEES,
        [atelier("a1", "j1", "sprint"), atelier("ax", "cachee", "sprint")],
        [tentative("a1", 4.5, true, "autre"), tentative("ax", 4.4)]
      )
    ).toEqual([]);
  });
});

describe("lire une longue liste en entier", () => {
  const base = Array.from({ length: LIGNES_PAR_PAGE * 2 + 80 }, (_, index) => index);

  it("va chercher toutes les pages, sans trou ni doublon", async () => {
    let appels = 0;
    const { data, error } = await lireToutesLesLignes(async (de, a) => {
      appels += 1;
      return { data: base.slice(de, a + 1), error: null };
    });
    expect(error).toBeNull();
    expect(data).toEqual(base);
    expect(appels).toBe(3);
  });

  it("s'arrête à la première erreur et la rend", async () => {
    const { error } = await lireToutesLesLignes<number, string>(async () => ({ data: null, error: "panne" }));
    expect(error).toBe("panne");
  });
});
