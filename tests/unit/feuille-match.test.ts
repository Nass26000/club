import { describe, expect, it } from "vitest";

import {
  colonnesDeLaLigne,
  DUREE_MATCH,
  ligneInchangee,
  matchCommence,
  minutesJouees,
  statsSansEntree,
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

describe("ce qui part en base (D111)", () => {
  const saisie = {
    joueurId: "j", titulaire: false, minuteEntree: null, minuteSortie: null,
    buts: 0, passesD: 0, cartonsJaunes: 0, cartonRouge: false,
  };

  it("un titulaire sans minute d'entrée est entré au coup d'envoi : ses buts comptent", () => {
    const colonnes = colonnesDeLaLigne({ ...saisie, titulaire: true, buts: 2 });
    expect(colonnes.minute_entree).toBe(0);
    expect(colonnes.buts).toBe(2);
    expect(statsSansEntree({ ...saisie, titulaire: true, buts: 2 })).toBe(false);
  });

  it("un remplaçant avec un carton mais sans minute d'entrée est signalé, jamais effacé en silence", () => {
    const banc = { ...saisie, cartonsJaunes: 1 };
    expect(statsSansEntree(banc)).toBe(true);
    expect(colonnesDeLaLigne(banc).cartons_jaunes).toBe(0);
    expect(statsSansEntree(saisie)).toBe(false);
  });

  it("un titulaire décoché, son « 0 » resté dans la case, n'a pas joué", () => {
    const decoche = { ...saisie, minuteEntree: 0 };
    expect(colonnesDeLaLigne(decoche).minute_entree).toBeNull();
    expect(statsSansEntree({ ...decoche, buts: 1 })).toBe(true);
  });

  it("une composition préparée avant le match ne compte aucune minute", () => {
    const titulaire = { ...saisie, titulaire: true };
    expect(colonnesDeLaLigne(titulaire, false).minute_entree).toBeNull();
    expect(colonnesDeLaLigne(titulaire, true).minute_entree).toBe(0);
    // Un but noté quand même : il n'est jamais effacé en silence.
    expect(colonnesDeLaLigne({ ...titulaire, buts: 1 }, false)).toMatchObject({ minute_entree: 0, buts: 1 });
  });

  it("le coup d'envoi se lit à l'heure de Paris", () => {
    const midi = new Date("2026-12-12T11:30:00Z"); // 12 h 30 à Paris
    expect(matchCommence({ date: "2026-12-11", heure: "15:00:00" }, midi)).toBe(true);
    expect(matchCommence({ date: "2026-12-13", heure: null }, midi)).toBe(false);
    expect(matchCommence({ date: "2026-12-12", heure: "15:00:00" }, midi)).toBe(false);
    expect(matchCommence({ date: "2026-12-12", heure: "12:30:00" }, midi)).toBe(true);
    expect(matchCommence({ date: "2026-12-12", heure: null }, midi)).toBe(true);
  });

  it("la minute d'entrée tapée est gardée", () => {
    expect(colonnesDeLaLigne({ ...saisie, minuteEntree: 60, passesD: 1 })).toMatchObject({
      minute_entree: 60,
      passes_d: 1,
    });
  });
});

describe("ce qui est réécrit en base", () => {
  const saisie = {
    joueurId: "a",
    titulaire: true,
    minuteEntree: null,
    minuteSortie: null,
    buts: 2,
    passesD: 0,
    cartonsJaunes: 0,
    cartonRouge: false,
  };

  it("une ligne identique n'est pas réécrite, un but corrigé l'est", () => {
    const enBase = { ...colonnesDeLaLigne(saisie), id: "1", joueur_id: "a" };
    expect(ligneInchangee(enBase, colonnesDeLaLigne(saisie))).toBe(true);
    expect(ligneInchangee(enBase, colonnesDeLaLigne({ ...saisie, buts: 3 }))).toBe(false);
    expect(ligneInchangee(enBase, colonnesDeLaLigne({ ...saisie, minuteSortie: 70 }))).toBe(false);
  });
});
