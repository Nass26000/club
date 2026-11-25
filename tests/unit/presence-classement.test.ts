import { describe, expect, it } from "vitest";

import {
  classer,
  fenetreGlissante,
  lireProgression,
  seriePresence,
  tauxPresence,
  tempsDeJeu,
} from "@/lib/metier";

describe("taux de présence", () => {
  it("compte les présents sur les convoqués", () => {
    expect(
      tauxPresence([
        { present: true, motif: null, date: "2026-11-03" },
        { present: true, motif: null, date: "2026-11-05" },
        { present: false, motif: "transport", date: "2026-11-10" },
        { present: true, motif: null, date: "2026-11-12" },
      ])
    ).toBeCloseTo(75, 6);
  });

  it("rend null plutôt que 0 % pour quelqu'un jamais convoqué", () => {
    expect(tauxPresence([])).toBeNull();
  });
});

describe("fenêtre glissante", () => {
  it("ne garde que les 4 dernières semaines", () => {
    const pointages = [
      { present: true, motif: null, date: "2026-09-01" },
      { present: true, motif: null, date: "2026-11-10" },
      { present: false, motif: "autre" as const, date: "2026-11-20" },
    ];
    const recents = fenetreGlissante(pointages, "2026-11-23", 4);
    expect(recents.map((pointage) => pointage.date)).toEqual(["2026-11-10", "2026-11-20"]);
  });
});

describe("bornes exactes de la fenêtre de 4 semaines", () => {
  it("inclut le 28e jour et exclut le 29e", () => {
    const pointages = [
      { present: true, motif: null, date: "2026-10-26" }, // 28 jours avant : dehors
      { present: true, motif: null, date: "2026-10-27" }, // 27 jours avant : dedans
      { present: true, motif: null, date: "2026-11-23" }, // le jour même : dedans
    ];
    const recents = fenetreGlissante(pointages, "2026-11-23", 4);
    expect(recents.map((pointage) => pointage.date)).toEqual(["2026-10-27", "2026-11-23"]);
  });
});

describe("série de présence (XI-06)", () => {
  it("compte les séances suivies d'affilée en remontant", () => {
    expect(
      seriePresence([
        { present: false, motif: "autre", date: "2026-11-01" },
        { present: true, motif: null, date: "2026-11-05" },
        { present: true, motif: null, date: "2026-11-10" },
      ])
    ).toBe(2);
  });

  it("une absence pour blessure ne casse pas la série", () => {
    expect(
      seriePresence([
        { present: true, motif: null, date: "2026-11-01" },
        { present: false, motif: "blesse", date: "2026-11-05" },
        { present: true, motif: null, date: "2026-11-10" },
      ])
    ).toBe(2);
  });

  it("une absence pour un autre motif casse la série", () => {
    expect(
      seriePresence([
        { present: true, motif: null, date: "2026-11-01" },
        { present: false, motif: "travail_horaires", date: "2026-11-05" },
        { present: true, motif: null, date: "2026-11-10" },
      ])
    ).toBe(1);
  });
});

describe("temps de jeu", () => {
  it("additionne les minutes et ignore les joueurs non entrés", () => {
    expect(
      tempsDeJeu([
        { minuteEntree: 0, minuteSortie: 90 },
        { minuteEntree: 70, minuteSortie: 90 },
        { minuteEntree: null, minuteSortie: null },
      ])
    ).toBe(110);
  });
});

describe("classement interne (XI-01)", () => {
  const erreurType = 0.05;

  it("classe du plus rapide au plus lent quand plus bas est meilleur", () => {
    const classement = classer(
      [
        { joueurId: "a", valeur: 4.3 },
        { joueurId: "b", valeur: 4.1 },
        { joueurId: "c", valeur: 4.6 },
      ],
      "plus_bas",
      erreurType
    );
    expect(classement.map((ligne) => ligne.joueurId)).toEqual(["b", "a", "c"]);
    expect(classement.map((ligne) => ligne.rang)).toEqual([1, 2, 3]);
    expect(classement[0]?.total).toBe(3);
  });

  it("classe du plus haut au plus bas quand plus haut est meilleur", () => {
    const classement = classer(
      [
        { joueurId: "a", valeur: 38 },
        { joueurId: "b", valeur: 44 },
      ],
      "plus_haut",
      1.5
    );
    expect(classement[0]?.joueurId).toBe("b");
  });

  it("ne dépend pas de l'ordre dans lequel on lui donne les mesures", () => {
    const mesures = [
      { joueurId: "a", valeur: 4.3 },
      { joueurId: "b", valeur: 4.1 },
      { joueurId: "c", valeur: 4.62 },
      { joueurId: "d", valeur: 4.6 },
    ];
    const rangs = (liste: typeof mesures) =>
      Object.fromEntries(
        classer(liste, "plus_bas", erreurType).map((ligne) => [ligne.joueurId, ligne.rang])
      );
    expect(rangs(mesures)).toEqual(rangs([...mesures].reverse()));
  });

  it("donne toujours le même rang à deux mesures identiques, même sans marge", () => {
    const classement = classer(
      [
        { joueurId: "a", valeur: 10 },
        { joueurId: "b", valeur: 10 },
      ],
      "plus_bas",
      0
    );
    expect(classement[0]?.rang).toBe(1);
    expect(classement[1]?.rang).toBe(1);
  });

  it("n'est devancé que par ceux qui font mieux de plus d'une erreur type", () => {
    // b fait 0,04 s de mieux que a : moins que l'erreur type, donc a n'est pas devancé.
    // c fait 0,30 s de mieux : là, a est bien devancé.
    const classement = classer(
      [
        { joueurId: "a", valeur: 4.4 },
        { joueurId: "b", valeur: 4.36 },
        { joueurId: "c", valeur: 4.1 },
      ],
      "plus_bas",
      erreurType
    );
    const parJoueur = Object.fromEntries(
      classement.map((ligne) => [ligne.joueurId, ligne.rang])
    );
    expect(parJoueur["c"]).toBe(1);
    expect(parJoueur["a"]).toBe(2);
    expect(parJoueur["b"]).toBe(2);
  });

  it("met ex aequo deux mesures plus proches que l'erreur type", () => {
    const classement = classer(
      [
        { joueurId: "a", valeur: 4.2 },
        { joueurId: "b", valeur: 4.22 },
        { joueurId: "c", valeur: 4.9 },
      ],
      "plus_bas",
      erreurType
    );
    expect(classement[0]?.rang).toBe(1);
    expect(classement[1]?.rang).toBe(1);
    expect(classement[0]?.exAequo).toBe(true);
    expect(classement[1]?.exAequo).toBe(true);
    expect(classement[2]?.rang).toBe(3);
    expect(classement[2]?.exAequo).toBe(false);
  });
});

describe("lecture d'une progression", () => {
  const erreurType = 0.05; // seuil de progrès : 0,10 s

  it("déclare un progrès seulement au-delà de 2 fois l'erreur type", () => {
    expect(lireProgression(4.5, 4.3, "plus_bas", erreurType)).toBe("progres");
  });

  it("reste incertain quand l'écart est trop petit", () => {
    expect(lireProgression(4.5, 4.45, "plus_bas", erreurType)).toBe("incertain");
    expect(lireProgression(4.5, 4.55, "plus_bas", erreurType)).toBe("incertain");
  });

  it("déclare un recul au-delà du seuil", () => {
    expect(lireProgression(4.3, 4.6, "plus_bas", erreurType)).toBe("recul");
  });

  it("sait que plus haut est meilleur pour la détente", () => {
    expect(lireProgression(38, 44, "plus_haut", 1.5)).toBe("progres");
    expect(lireProgression(38, 39, "plus_haut", 1.5)).toBe("incertain");
    expect(lireProgression(44, 38, "plus_haut", 1.5)).toBe("recul");
  });
});
