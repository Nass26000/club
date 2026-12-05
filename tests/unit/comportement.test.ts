import { describe, expect, it } from "vitest";

import { lireErreurBase } from "@/lib/club/erreurs";
import { BAREME, debutDeLaPeriode, scoreComportemental } from "@/lib/comportement/score";
import { estTypeEvenement, TYPES_EVENEMENT, type EvenementComportement, type TypeEvenement } from "@/lib/comportement/types";
import { messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

/** D100 : le score comportemental, un total de points sur 12 mois, à la volée. */

let numero = 0;
function fait(type: TypeEvenement, date: string): EvenementComportement {
  numero += 1;
  return {
    id: `00000000-0000-4000-8000-${String(numero).padStart(12, "0")}`,
    joueurId: "11111111-1111-4111-8111-111111111111",
    type,
    date,
    description: "Fait d'essai",
    creeLe: `${date}T10:00:00Z`,
  };
}

describe("la période de 12 mois", () => {
  it("remonte d'un an, jour pour jour", () => {
    expect(debutDeLaPeriode("2027-03-03")).toBe("2026-03-03");
    expect(debutDeLaPeriode("2027-01-01")).toBe("2026-01-01");
  });

  it("un 29 février remonte au 28 février (comme Postgres)", () => {
    expect(debutDeLaPeriode("2028-02-29")).toBe("2027-02-28");
  });
});

describe("le score comportemental", () => {
  it("vaut 0 sans événement, sans détail", () => {
    const score = scoreComportemental([], "2027-03-03");
    expect(score).toEqual({ points: 0, nombre: 0, detail: [], depuis: "2026-03-03" });
  });

  it("additionne le barème, type par type, dans l'ordre du barème", () => {
    const score = scoreComportemental(
      [
        fait("carton_jaune", "2027-02-01"),
        fait("absence_non_prevenue", "2027-01-10"),
        fait("carton_jaune", "2026-12-01"),
        fait("comportement_inadapte", "2026-10-15"),
        fait("carton_rouge", "2026-09-01"),
      ],
      "2027-03-03"
    );
    expect(score.detail).toEqual([
      { type: "absence_non_prevenue", nombre: 1, points: 2 },
      { type: "comportement_inadapte", nombre: 1, points: 3 },
      { type: "carton_jaune", nombre: 2, points: 2 },
      { type: "carton_rouge", nombre: 1, points: 3 },
    ]);
    expect(score.points).toBe(10);
    expect(score.nombre).toBe(5);
  });

  it("ignore ce qui a plus de 12 mois ou qui est daté du futur", () => {
    const score = scoreComportemental(
      [
        fait("carton_rouge", "2026-03-02"), // un jour de trop
        fait("carton_rouge", "2026-03-03"), // premier jour compté
        fait("carton_jaune", "2027-03-04"), // demain
      ],
      "2027-03-03"
    );
    expect(score.points).toBe(BAREME.carton_rouge);
    expect(score.nombre).toBe(1);
  });

  it("a un barème pour chaque type, en points entiers positifs", () => {
    for (const type of TYPES_EVENEMENT) {
      expect(Number.isInteger(BAREME[type])).toBe(true);
      expect(BAREME[type]).toBeGreaterThan(0);
    }
    expect(estTypeEvenement("carton_jaune")).toBe(true);
    expect(estTypeEvenement("retard")).toBe(false);
    expect(estTypeEvenement(null)).toBe(false);
  });

  it("n'est jamais présenté comme une note : ni « /100 », ni « note », ni classement", () => {
    const C = textes.comportement;
    for (const phrase of [C.scoreTitre, C.scorePoints(10), C.scoreAucun, C.scorePeriode("1 mars")]) {
      expect(phrase).not.toMatch(/\/\s*100|sur 100|\bnote\b/iu);
    }
    expect(C.scoreExplication).not.toMatch(/\/\s*100|sur 100/u);
    expect(C.scoreExplication).toMatch(/ni une note ni un classement/u);
  });
});

describe("les erreurs de la base, en français", () => {
  it("traduit les refus de la migration 0024", () => {
    expect(lireErreurBase({ message: "comportement_date" })).toBe("COMPORTEMENT_DATE");
    expect(
      lireErreurBase({
        message:
          'new row for relation "evenements_comportement" violates check constraint "comportement_sans_coordonnees"',
      })
    ).toBe("COMPORTEMENT_COORDONNEES");
    expect(
      lireErreurBase({
        message:
          'new row for relation "evenements_comportement" violates check constraint "evenements_comportement_description_check"',
      })
    ).toBe("COMPORTEMENT_INVALIDE");
    for (const code of ["COMPORTEMENT_DATE", "COMPORTEMENT_COORDONNEES", "COMPORTEMENT_INVALIDE"] as const) {
      expect(messageErreurBase(code)).not.toBe(messageErreurBase("INATTENDUE"));
    }
  });
});
