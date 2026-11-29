import { describe, expect, it } from "vitest";

import {
  estMois,
  grilleDuMois,
  libelleMois,
  libelleMoisCourt,
  moisAProposer,
  moisDe,
  moisPrecedent,
  moisSuivant,
  nombreDeJours,
  resultatDuMatch,
} from "@/lib/evenements/grille";

/**
 * La grille mensuelle du calendrier. Un calcul de dates se trompe toujours aux
 * mêmes endroits : le passage d'année, le mois qui commence un dimanche, et
 * février bissextile. Ils sont tous les trois ici.
 */

describe("les mois", () => {
  it("se lisent et s'écrivent", () => {
    expect(moisDe("2027-03-03")).toBe("2027-03");
    expect(libelleMois("2027-03")).toBe("mars 2027");
    expect(libelleMoisCourt("2027-03")).toBe("mars");
    expect(estMois("2027-03")).toBe(true);
    expect(estMois("2027-3")).toBe(false);
    expect(estMois("mars")).toBe(false);
  });

  it("passent l'année dans les deux sens", () => {
    expect(moisSuivant("2026-12")).toBe("2027-01");
    expect(moisPrecedent("2027-01")).toBe("2026-12");
    expect(moisPrecedent("2026-01")).toBe("2025-12");
  });

  it("comptent leurs jours, février compris", () => {
    expect(nombreDeJours("2027-01")).toBe(31);
    expect(nombreDeJours("2027-04")).toBe(30);
    expect(nombreDeJours("2027-02")).toBe(28);
    // 2028 est bissextile : 29 jours. Un calendrier qui l'oublie perd une
    // séance une année sur quatre, et personne ne comprend pourquoi.
    expect(nombreDeJours("2028-02")).toBe(29);
  });
});

describe("la grille d'un mois", () => {
  it("commence le lundi et remplit des semaines entières", () => {
    const semaines = grilleDuMois("2027-03");
    expect(semaines.every((semaine) => semaine.length === 7)).toBe(true);

    // Le 1er mars 2027 est un lundi : il ouvre la première semaine.
    expect(semaines[0]?.[0]).toBe("2027-03-01");
  });

  it("laisse vides les cases avant le 1er", () => {
    // Le 1er novembre 2026 est un dimanche : six cases vides avant lui.
    const semaines = grilleDuMois("2026-11");
    const premiere = semaines[0] ?? [];
    expect(premiere.slice(0, 6).every((jour) => jour === null)).toBe(true);
    expect(premiere[6]).toBe("2026-11-01");
  });

  it("ne déborde jamais sur le mois voisin", () => {
    // On préfère des cases vides aux jours du mois d'à côté : sur un
    // téléphone, une case grisée se touche par erreur une fois sur trois.
    const jours = grilleDuMois("2027-02").flat().filter((jour) => jour !== null);
    expect(jours).toHaveLength(28);
    expect(jours.every((jour) => jour?.startsWith("2027-02"))).toBe(true);
  });

  it("contient tous les jours du mois, une seule fois chacun", () => {
    const jours = grilleDuMois("2028-02").flat().filter((jour) => jour !== null);
    expect(jours).toHaveLength(29);
    expect(new Set(jours).size).toBe(29);
    expect(jours.at(-1)).toBe("2028-02-29");
  });
});

describe("les mois proposés en onglets", () => {
  it("rassemblent ceux qui portent quelque chose, plus celui qu'on regarde", () => {
    expect(
      moisAProposer(["2027-02-24", "2027-03-03", "2027-03-10"], "2027-04", "2026-11")
    ).toEqual(["2026-11", "2027-02", "2027-03", "2027-04"]);
  });

  it("proposent au moins le mois courant quand il n'y a rien", () => {
    // Sinon on arrive sur un calendrier vide, sans aucun moyen de retrouver
    // les mois qui ont des séances.
    expect(moisAProposer([], "2026-11", "2026-11")).toEqual(["2026-11"]);
  });
});

describe("le résultat d'un match", () => {
  it("se lit sur le score", () => {
    expect(resultatDuMatch(3, 0)).toBe("victoire");
    expect(resultatDuMatch(1, 1)).toBe("nul");
    expect(resultatDuMatch(0, 2)).toBe("defaite");
  });

  it("n'invente pas un nul quand le score n'est pas saisi", () => {
    // Un match sans score n'est pas 0-0 : il n'est pas encore renseigné.
    expect(resultatDuMatch(null, null)).toBeNull();
    expect(resultatDuMatch(2, null)).toBeNull();
    expect(resultatDuMatch(null, 2)).toBeNull();
    // Et un vrai 0-0 reste un nul.
    expect(resultatDuMatch(0, 0)).toBe("nul");
  });
});
