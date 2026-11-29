import { describe, expect, it } from "vitest";

import {
  DUREE_MATCH,
  minutesJouees,
  TITULAIRES_ATTENDUS,
  totalFeuille,
  type LigneFeuille,
} from "@/lib/evenements/feuille";

function ligne(partiel: Partial<LigneFeuille> & { id: string }): LigneFeuille {
  return {
    joueurId: partiel.id,
    joueurNom: "Essai Joueur",
    numero: null,
    titulaire: false,
    minuteEntree: null,
    minuteSortie: null,
    buts: 0,
    passesD: 0,
    cartonsJaunes: 0,
    cartonRouge: false,
    ...partiel,
  };
}

describe("minutes jouées", () => {
  it("compte du coup d'envoi à la sortie", () => {
    expect(minutesJouees(0, 70)).toBe(70);
    expect(minutesJouees(60, 90)).toBe(30);
  });

  it("compte jusqu'à la fin quand la sortie n'est pas notée", () => {
    // Convention assumée : personne ne note les arrêts de jeu au bord du terrain.
    expect(minutesJouees(0, null)).toBe(DUREE_MATCH);
    expect(minutesJouees(75, null)).toBe(15);
  });

  it("rend zéro pour un remplaçant jamais entré", () => {
    // Il était sur la feuille, il n'a pas joué. Ce n'est pas la même chose.
    expect(minutesJouees(null, null)).toBe(0);
    expect(minutesJouees(null, 90)).toBe(0);
  });

  it("gère les prolongations", () => {
    expect(minutesJouees(0, 120)).toBe(120);
    expect(minutesJouees(90, 120)).toBe(30);
  });

  it("ne rend jamais de minutes négatives", () => {
    expect(minutesJouees(70, 60)).toBe(0);
  });
});

describe("total d'une feuille", () => {
  const onze = Array.from({ length: 11 }, (_, index) =>
    ligne({ id: `t${index}`, titulaire: true, minuteEntree: 0 })
  );

  it("compte les titulaires et ceux qui sont entrés", () => {
    const total = totalFeuille([
      ...onze,
      ligne({ id: "r1", minuteEntree: 70 }),
      ligne({ id: "r2" }),
    ]);
    expect(total.titulaires).toBe(11);
    expect(total.entres).toBe(12);
    expect(total.tropDeTitulaires).toBe(false);
  });

  it("signale plus de onze titulaires sans rien bloquer", () => {
    // Un entraîneur qui corrige sa feuille au fil du match ne doit pas être
    // arrêté par l'application : on le prévient, c'est tout.
    const total = totalFeuille([...onze, ligne({ id: "t12", titulaire: true, minuteEntree: 0 })]);
    expect(total.titulaires).toBe(TITULAIRES_ATTENDUS + 1);
    expect(total.tropDeTitulaires).toBe(true);
  });

  it("additionne buts, passes et cartons", () => {
    const total = totalFeuille([
      ligne({ id: "a", minuteEntree: 0, buts: 2, passesD: 1, cartonsJaunes: 1 }),
      ligne({ id: "b", minuteEntree: 0, buts: 1, cartonRouge: true }),
    ]);
    expect(total.buts).toBe(3);
    expect(total.passesD).toBe(1);
    expect(total.cartonsJaunes).toBe(1);
    expect(total.cartonsRouges).toBe(1);
  });

  it("rend des zéros sur une feuille vide", () => {
    const total = totalFeuille([]);
    expect(total).toMatchObject({ titulaires: 0, entres: 0, buts: 0, tropDeTitulaires: false });
  });
});
