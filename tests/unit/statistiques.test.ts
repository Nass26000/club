import { describe, expect, it } from "vitest";

import { accorder } from "@/lib/affichage";
import { classer, totalClub, valeurClassee } from "@/lib/statistiques/classement";
import type { LigneStat } from "@/lib/statistiques/depot";

/**
 * Les classements du club. Ce qui se teste ici n'est pas le tri — c'est ce
 * qu'on refuse de faire : additionner des buts et des passes, inscrire un
 * joueur à zéro dans la liste des buteurs, ou départager deux buteurs par
 * autre chose qu'un fait.
 */

function ligne(partiel: Partial<LigneStat> = {}): LigneStat {
  return {
    joueurId: "j",
    nom: "Essai",
    numero: null,
    equipeNom: null,
    matchs: 0,
    matchsTitulaire: 0,
    minutes: 0,
    buts: 0,
    passesD: 0,
    cartonsJaunes: 0,
    cartonsRouges: 0,
    ...partiel,
  };
}

describe("le classement des buteurs", () => {
  it("écarte ceux qui n'ont pas marqué", () => {
    // Un joueur sans but n'est pas « dernier » du classement des buteurs :
    // il n'y est pas. L'y mettre ferait d'un tableau d'honneur un palmarès
    // inversé, affiché à tout le vestiaire.
    const lignes = classer(
      [
        ligne({ joueurId: "a", nom: "Avec", buts: 3, matchs: 5 }),
        ligne({ joueurId: "b", nom: "Sans", buts: 0, matchs: 20 }),
      ],
      "buteurs"
    );
    expect(lignes.map((l) => l.joueurId)).toEqual(["a"]);
  });

  it("met devant celui qui a marqué le plus", () => {
    const lignes = classer(
      [
        ligne({ joueurId: "a", buts: 3 }),
        ligne({ joueurId: "b", buts: 12 }),
        ligne({ joueurId: "c", buts: 7 }),
      ],
      "buteurs"
    );
    expect(lignes.map((l) => l.joueurId)).toEqual(["b", "c", "a"]);
  });

  it("à égalité, celui qui a joué le moins de matchs passe devant", () => {
    // Quinze buts en quinze matchs valent mieux que quinze en trente-quatre.
    // C'est la seule façon de départager sans fabriquer un ratio qu'on
    // présenterait ensuite comme une note.
    const lignes = classer(
      [
        ligne({ joueurId: "souvent", buts: 15, matchs: 34 }),
        ligne({ joueurId: "rarement", buts: 15, matchs: 15 }),
      ],
      "buteurs"
    );
    expect(lignes.map((l) => l.joueurId)).toEqual(["rarement", "souvent"]);
  });

  it("à égalité parfaite, l'ordre alphabétique, pour que le tri soit stable", () => {
    const lignes = classer(
      [
        ligne({ joueurId: "z", nom: "Zidane", buts: 4, matchs: 10 }),
        ligne({ joueurId: "a", nom: "Abel", buts: 4, matchs: 10 }),
      ],
      "buteurs"
    );
    expect(lignes.map((l) => l.joueurId)).toEqual(["a", "z"]);
  });
});

describe("les autres classements", () => {
  it("lisent chacun leur propre colonne", () => {
    const l = ligne({ buts: 1, passesD: 2, minutes: 300, cartonsJaunes: 3, cartonsRouges: 1 });
    expect(valeurClassee(l, "buteurs")).toBe(1);
    expect(valeurClassee(l, "passes")).toBe(2);
    expect(valeurClassee(l, "minutes")).toBe(300);
    // Les cartons se comptent ensemble : c'est la discipline, pas la couleur.
    expect(valeurClassee(l, "cartons")).toBe(4);
  });

  it("classent les cartons par rouges d'abord, à nombre égal", () => {
    const lignes = classer(
      [
        ligne({ joueurId: "jaunes", nom: "A", cartonsJaunes: 3, cartonsRouges: 0 }),
        ligne({ joueurId: "rouge", nom: "B", cartonsJaunes: 2, cartonsRouges: 1 }),
      ],
      "cartons"
    );
    expect(lignes.map((l) => l.joueurId)).toEqual(["rouge", "jaunes"]);
  });

  it("ne récompensent pas d'avoir peu joué sur les cartons", () => {
    // Sur les buts, jouer peu est un mérite. Sur les cartons, ce serait
    // suggérer un classement de la « faute par match » : on s'en tient au
    // nombre, puis à l'alphabet.
    const lignes = classer(
      [
        ligne({ joueurId: "b", nom: "Bernard", cartonsJaunes: 2, matchs: 30 }),
        ligne({ joueurId: "a", nom: "Albert", cartonsJaunes: 2, matchs: 3 }),
      ],
      "cartons"
    );
    expect(lignes.map((l) => l.joueurId)).toEqual(["a", "b"]);
  });
});

describe("le total affiché", () => {
  it("additionne la colonne du classement, et rien d'autre", () => {
    const lignes = [
      ligne({ buts: 3, passesD: 9 }),
      ligne({ buts: 4, passesD: 1 }),
    ];
    expect(totalClub(lignes, "buteurs")).toBe(7);
    expect(totalClub(lignes, "passes")).toBe(10);
  });

  it("compte aussi ceux qui sont à zéro : c'est un total, pas un classement", () => {
    const lignes = [ligne({ buts: 5 }), ligne({ buts: 0 })];
    expect(totalClub(lignes, "buteurs")).toBe(5);
    expect(classer(lignes, "buteurs")).toHaveLength(1);
  });
});

describe("l'accord des nombres", () => {
  it("laisse zéro et un au singulier, comme en français", () => {
    expect(accorder(0, "match", "matchs")).toBe("0 match");
    expect(accorder(1, "match", "matchs")).toBe("1 match");
    expect(accorder(2, "match", "matchs")).toBe("2 matchs");
    // « 1 matchs » sur un écran qu'un éducateur montre à ses joueurs, c'est
    // petit et c'est voyant.
    expect(accorder(1, "but", "buts")).not.toContain("buts");
  });
});
