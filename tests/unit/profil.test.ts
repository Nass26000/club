import { describe, expect, it } from "vitest";

import type { ResultatJoueur } from "@/lib/evaluation/fiche";
import { couverture, profilParDimension } from "@/lib/evaluation/profil";
import type { Atelier } from "@/lib/evaluation/types";

/**
 * Le profil mesuré, dimension par dimension — ce que CLUB XI affiche à la
 * place du radar des captures.
 *
 * Ce qui se teste ici est surtout ce qu'on refuse : faire disparaître une
 * dimension non mesurée, la confondre avec une mesure basse, ou perdre une
 * mesure parce que le test a été retiré de la bibliothèque.
 */

function atelier(dimension: string, nom: string, version = 1): Atelier {
  return {
    id: `a-${dimension}-${version}`,
    clubId: "c",
    journeeId: "j",
    protocoleId: `p-${nom}-${version}`,
    protocoleNom: nom,
    protocoleVersion: version,
    dimension,
    unite: "s",
    sens: "plus_bas",
    methode: "saisie",
    decimales: 2,
    erreurType: 0.05,
    erreurTypeMesuree: true,
    nbTentatives: 3,
    evaluateurId: null,
    evaluateurNom: null,
    groupe: "tous",
    aMoi: false,
  };
}

function resultat(
  dimension: string,
  nom: string,
  valeur: number,
  date: string,
  version = 1
): ResultatJoueur {
  return {
    atelier: atelier(dimension, nom, version),
    journee: {
      id: `j-${date}`,
      clubId: "c",
      libelle: date,
      date,
      lieu: null,
      conditions: null,
      type: "retest",
      statut: "publiee",
      publieeLe: `${date}T18:00:00Z`,
    },
    valeur,
    rang: null,
    progression: null,
    ecart: null,
    dateComparaison: null,
    tentativesEcartees: 0,
  };
}

describe("le profil par dimension", () => {
  it("garde une ligne par dimension du club, même sans mesure", () => {
    // Le point central : une dimension non mesurée n'est pas un axe court,
    // c'est un « non évalué ». Un radar dessinerait un creux, et on lirait
    // une faiblesse là où il n'y a qu'une absence de mesure.
    const lignes = profilParDimension(
      ["vitesse", "puissance", "endurance"],
      [resultat("vitesse", "Sprint 30 m", 4.21, "2027-03-03")]
    );

    expect(lignes.map((l) => l.dimension)).toEqual(["vitesse", "puissance", "endurance"]);
    expect(lignes[0]?.mesure?.valeur).toBe(4.21);
    expect(lignes[1]?.mesure).toBeNull();
    expect(lignes[2]?.mesure).toBeNull();
  });

  it("retient la mesure la plus RÉCENTE, pas la meilleure", () => {
    // Le profil répond à « où en est-il aujourd'hui ». Le record se lit dans
    // l'historique, juste en dessous.
    const lignes = profilParDimension(
      ["vitesse"],
      [
        resultat("vitesse", "Sprint 30 m", 4.1, "2027-02-24"),
        resultat("vitesse", "Sprint 30 m", 4.35, "2027-03-03"),
      ]
    );
    expect(lignes[0]?.mesure?.valeur).toBe(4.35);
    expect(lignes[0]?.mesure?.date).toBe("2027-03-03");
  });

  it("ne perd pas une mesure dont le test a quitté la bibliothèque", () => {
    // Retirer un test du catalogue ne doit pas effacer ce qu'on a mesuré avec.
    const lignes = profilParDimension(
      ["vitesse"],
      [
        resultat("vitesse", "Sprint 30 m", 4.21, "2027-03-03"),
        resultat("souplesse", "Test retiré", 30, "2027-03-03"),
      ]
    );
    expect(lignes.map((l) => l.dimension)).toEqual(["vitesse", "souplesse"]);
    expect(lignes[1]?.mesure?.valeur).toBe(30);
  });

  it("ignore une mesure dont toutes les tentatives ont été écartées", () => {
    const toutesEcartees = resultat("vitesse", "Sprint 30 m", Number.NaN, "2027-03-03");
    const lignes = profilParDimension(["vitesse"], [toutesEcartees]);
    expect(lignes[0]?.mesure).toBeNull();
  });

  it("garde la plus récente même si deux versions du test coexistent", () => {
    // On ne départage pas deux versions par la valeur : on ne les compare
    // jamais (EVAL-F02). La plus récente gagne, et elle dit sa version.
    const lignes = profilParDimension(
      ["vitesse"],
      [
        resultat("vitesse", "Sprint 30 m", 4.1, "2027-02-24", 1),
        resultat("vitesse", "Sprint 30 m", 4.4, "2027-03-03", 2),
      ]
    );
    expect(lignes[0]?.mesure?.testVersion).toBe(2);
    expect(lignes[0]?.mesure?.valeur).toBe(4.4);
  });

  it("rend une liste vide quand le club ne mesure rien et que le joueur n'a rien", () => {
    expect(profilParDimension([], [])).toEqual([]);
  });
});

describe("la couverture du profil", () => {
  it("compte les dimensions mesurées sur le total", () => {
    const lignes = profilParDimension(
      ["vitesse", "puissance", "endurance"],
      [resultat("vitesse", "Sprint 30 m", 4.21, "2027-03-03")]
    );
    expect(couverture(lignes)).toEqual({ mesurees: 1, total: 3 });
  });

  it("ne divise jamais par zéro quand le club ne mesure rien", () => {
    expect(couverture([])).toEqual({ mesurees: 0, total: 0 });
  });
});
