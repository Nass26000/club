import { describe, expect, it } from "vitest";

import {
  ageALaDate,
  consentementParentalManquant,
  estMineur,
  estPiedFort,
  estPoste,
  numerosEnDoublon,
  PIEDS,
  POSTES,
  type Joueur,
} from "@/lib/joueurs/types";
import { PIEDS as PIEDS_MAQUETTE, POSTES as POSTES_MAQUETTE } from "@/lib/donnees/types";

function joueur(partiel: Partial<Joueur> = {}): Joueur {
  return {
    id: "j1",
    clubId: "c1",
    userId: null,
    prenom: "Amine",
    nom: "Essai",
    dateNaissance: "1998-03-12",
    postes: ["milieu"],
    piedFort: "droit",
    numero: 8,
    consentementDonneesLe: null,
    consentementPartageLe: null,
    representantLegalNom: null,
    representantLegalContact: null,
    consentementRepresentantLe: null,
    ...partiel,
  };
}

describe("âge et majorité", () => {
  it("compte les années révolues", () => {
    expect(ageALaDate("1998-03-12", "2026-11-26")).toBe(28);
    expect(ageALaDate("1998-12-31", "2026-11-26")).toBe(27);
  });

  it("compte l'anniversaire du jour comme l'âge atteint", () => {
    // Le jour de ses 18 ans, on est majeur. C'est la limite qui compte.
    expect(ageALaDate("2008-11-26", "2026-11-26")).toBe(18);
    expect(estMineur("2008-11-26", "2026-11-26")).toBe(false);
    // La veille, non.
    expect(estMineur("2008-11-27", "2026-11-26")).toBe(true);
  });

  it("reconnaît un mineur", () => {
    expect(estMineur("2012-05-04", "2026-11-26")).toBe(true);
    expect(estMineur("1990-01-01", "2026-11-26")).toBe(false);
  });
});

describe("consentement du représentant légal", () => {
  const mineur = { dateNaissance: "2012-05-04" };

  it("n'est pas réclamé à un majeur, même sans représentant", () => {
    expect(consentementParentalManquant(joueur(), "2026-11-26")).toBe(false);
  });

  it("est réclamé à un mineur tant qu'il manque quelque chose", () => {
    expect(consentementParentalManquant(joueur(mineur), "2026-11-26")).toBe(true);

    expect(
      consentementParentalManquant(
        joueur({ ...mineur, representantLegalNom: "Un parent" }),
        "2026-11-26"
      )
    ).toBe(true);

    expect(
      consentementParentalManquant(
        joueur({
          ...mineur,
          representantLegalNom: "Un parent",
          representantLegalContact: "06 00 00 00 00",
        }),
        "2026-11-26"
      )
    ).toBe(true);
  });

  it("n'est plus réclamé quand le nom, le contact et la date sont là", () => {
    expect(
      consentementParentalManquant(
        joueur({
          ...mineur,
          representantLegalNom: "Un parent",
          representantLegalContact: "06 00 00 00 00",
          consentementRepresentantLe: "2026-11-20T10:00:00Z",
        }),
        "2026-11-26"
      )
    ).toBe(false);
  });
});

describe("numéros en double", () => {
  const seniors = [{ id: "eq-s" }];
  const reserve = [{ id: "eq-r" }];

  it("signale deux joueurs du même numéro dans la même équipe", () => {
    const doublons = numerosEnDoublon([
      { id: "a", numero: 10, equipes: seniors },
      { id: "b", numero: 10, equipes: seniors },
      { id: "c", numero: 7, equipes: seniors },
    ]);
    expect([...doublons].sort()).toEqual(["a", "b"]);
  });

  it("ne signale rien entre deux équipes différentes", () => {
    // Les seniors et la réserve ont chacune leur n° 10 : c'est normal.
    const doublons = numerosEnDoublon([
      { id: "a", numero: 10, equipes: seniors },
      { id: "b", numero: 10, equipes: reserve },
    ]);
    expect([...doublons]).toEqual([]);
  });

  it("ignore les joueurs sans numéro", () => {
    const doublons = numerosEnDoublon([
      { id: "a", numero: null, equipes: seniors },
      { id: "b", numero: null, equipes: seniors },
    ]);
    expect([...doublons]).toEqual([]);
  });

  it("signale un joueur dans deux équipes seulement là où il gêne", () => {
    const doublons = numerosEnDoublon([
      { id: "a", numero: 9, equipes: [...seniors, ...reserve] },
      { id: "b", numero: 9, equipes: reserve },
    ]);
    expect([...doublons].sort()).toEqual(["a", "b"]);
  });

  it("ne signale rien pour un joueur sans équipe", () => {
    const doublons = numerosEnDoublon([
      { id: "a", numero: 9, equipes: [] },
      { id: "b", numero: 9, equipes: [] },
    ]);
    expect([...doublons]).toEqual([]);
  });
});

describe("listes fermées", () => {
  it("reconnaît un poste et un pied valides, refuse le reste", () => {
    expect(estPoste("milieu")).toBe(true);
    expect(estPoste("libero")).toBe(false);
    expect(estPoste(undefined)).toBe(false);
    expect(estPiedFort("les_deux")).toBe(true);
    expect(estPiedFort("ambidextre")).toBe(false);
  });

  it("la maquette et le métier partagent exactement les mêmes listes", () => {
    // Deux listes qui divergent, et un joueur de la maquette deviendrait
    // impossible à enregistrer en base sans qu'on comprenne pourquoi.
    expect([...POSTES_MAQUETTE]).toEqual([...POSTES]);
    expect([...PIEDS_MAQUETTE]).toEqual([...PIEDS]);
  });
});
