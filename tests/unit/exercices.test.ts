import { describe, expect, it } from "vitest";

import { analyserMemoire, MEMOIRE_DEFAUT } from "@/lib/exercices/memoire";
import { enLignes, lireExerciceSaisi } from "@/lib/exercices/saisie";
import {
  candidatsDuTemps,
  convientAuxJoueurs,
  dureeTotale,
  estAdapte,
  filtrerExercices,
  proposerEntrainement,
  tempsDeLEntrainement,
} from "@/lib/exercices/selection";
import { CATEGORIES, INTENSITES, type Exercice } from "@/lib/exercices/types";
import { CATALOGUE_EXERCICES } from "@/textes/exercices";
import { textes } from "@/textes/fr";

/** Module Entraînement > Exercices (D75). */

function exercice(autres: Partial<Exercice> = {}): Exercice {
  return {
    id: "x",
    titre: "Essai",
    categorie: "tactique",
    dureeMin: 15,
    joueursMin: 8,
    joueursMax: 12,
    parGroupes: false,
    intensite: "moyenne",
    objectif: "",
    organisation: "",
    materiel: "",
    deroulement: ["a"],
    consignes: [],
    variantes: [],
    perso: false,
    ...autres,
  };
}

describe("le catalogue d'exercices", () => {
  it("a des identifiants uniques et au moins 4 exercices par catégorie", () => {
    const ids = CATALOGUE_EXERCICES.map((ex) => ex.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(CATALOGUE_EXERCICES.length).toBeGreaterThanOrEqual(40);
    for (const categorie of CATEGORIES) {
      expect(
        CATALOGUE_EXERCICES.filter((ex) => ex.categorie === categorie).length
      ).toBeGreaterThanOrEqual(4);
    }
  });

  it("donne à chaque exercice une durée fixe réaliste, des bornes de joueurs cohérentes et un contenu complet", () => {
    for (const ex of CATALOGUE_EXERCICES) {
      expect(ex.dureeMin, ex.id).toBeGreaterThanOrEqual(5);
      expect(ex.dureeMin, ex.id).toBeLessThanOrEqual(45);
      expect(ex.joueursMin, ex.id).toBeGreaterThanOrEqual(1);
      expect(ex.joueursMin, ex.id).toBeLessThanOrEqual(ex.joueursMax);
      expect(INTENSITES).toContain(ex.intensite);
      expect(ex.perso).toBe(false);
      for (const champ of [ex.titre, ex.objectif, ex.organisation, ex.materiel]) {
        expect(champ.trim().length, ex.id).toBeGreaterThan(0);
      }
      expect(ex.deroulement.length, ex.id).toBeGreaterThan(0);
      expect(ex.consignes.length, ex.id).toBeGreaterThan(0);
    }
  });

  it("n'emploie jamais le mot « séance » (D74), ni dans le catalogue ni dans les textes du module", () => {
    expect(JSON.stringify(CATALOGUE_EXERCICES)).not.toMatch(/s[ée]ance/iu);
    expect(JSON.stringify(textes.exercices)).not.toMatch(/s[ée]ance/iu);
  });

  it("couvre un vrai groupe (8 à 24 joueurs) : chaque catégorie, chaque intensité, sans repli", () => {
    for (let joueurs = 8; joueurs <= 24; joueurs += 1) {
      for (const intensite of INTENSITES) {
        for (const categorie of CATEGORIES) {
          const { candidats, intensiteVoisine } = candidatsDuTemps(
            CATALOGUE_EXERCICES,
            categorie,
            joueurs,
            intensite
          );
          const cas = `${joueurs} joueurs, ${intensite}, ${categorie}`;
          expect(candidats.length, cas).toBeGreaterThan(0);
          expect(intensiteVoisine, cas).toBe(false);
        }
        for (const temps of proposerEntrainement(CATALOGUE_EXERCICES, joueurs, intensite)) {
          expect(temps.exercice, `${joueurs} ${intensite} ${temps.temps}`).not.toBeNull();
          expect(temps.intensiteVoisine, `${joueurs} ${intensite} ${temps.temps}`).toBe(false);
        }
      }
    }
  });
});

describe("estAdapte et filtrerExercices", () => {
  it("respecte les bornes de joueurs (incluses), et « par groupes » dès le minimum", () => {
    const fixe = exercice({ joueursMin: 8, joueursMax: 12 });
    expect(convientAuxJoueurs(fixe, 7)).toBe(false);
    expect(convientAuxJoueurs(fixe, 8)).toBe(true);
    expect(convientAuxJoueurs(fixe, 12)).toBe(true);
    expect(convientAuxJoueurs(fixe, 13)).toBe(false);
    const groupes = exercice({ joueursMin: 7, joueursMax: 7, parGroupes: true });
    expect(convientAuxJoueurs(groupes, 6)).toBe(false);
    expect(convientAuxJoueurs(groupes, 22)).toBe(true);
  });

  it("exige l'intensité choisie, sauf pour l'échauffement et le retour au calme", () => {
    expect(estAdapte(exercice({ intensite: "haute" }), 10, "basse")).toBe(false);
    expect(estAdapte(exercice({ intensite: "haute" }), 10, "haute")).toBe(true);
    expect(
      estAdapte(exercice({ categorie: "echauffement", intensite: "moyenne" }), 10, "haute")
    ).toBe(true);
    expect(
      estAdapte(exercice({ categorie: "recuperation", intensite: "basse" }), 10, "haute")
    ).toBe(true);
  });

  it("ne garde que la catégorie choisie et compte les exercices masqués", () => {
    const liste = [
      exercice({ id: "a", categorie: "tactique", intensite: "haute" }),
      exercice({ id: "b", categorie: "tactique", intensite: "basse" }),
      exercice({ id: "c", categorie: "physique", intensite: "haute" }),
    ];
    const tactique = filtrerExercices(liste, {
      filtre: "tactique",
      joueurs: 10,
      intensite: "haute",
      toutAfficher: false,
    });
    expect(tactique.visibles.map((ex) => ex.id)).toEqual(["a"]);
    expect(tactique.masques).toBe(1);
    const tout = filtrerExercices(liste, {
      filtre: "tactique",
      joueurs: 10,
      intensite: "haute",
      toutAfficher: true,
    });
    expect(tout.visibles.map((ex) => ex.id)).toEqual(["a", "b"]);
    expect(tout.masques).toBe(0);
    const toutes = filtrerExercices(liste, {
      filtre: "toutes",
      joueurs: 10,
      intensite: "haute",
      toutAfficher: false,
    });
    expect(toutes.visibles.map((ex) => ex.id)).toEqual(["a", "c"]);
  });

  it("« Mes exercices » montre tous ceux du coach, et seulement eux", () => {
    const liste = [
      exercice({ id: "a", perso: true, intensite: "basse", joueursMin: 30, joueursMax: 30 }),
      exercice({ id: "b" }),
    ];
    const mes = filtrerExercices(liste, {
      filtre: "mes",
      joueurs: 10,
      intensite: "haute",
      toutAfficher: false,
    });
    expect(mes.visibles.map((ex) => ex.id)).toEqual(["a"]);
    expect(mes.masques).toBe(0);
  });
});

describe("proposerEntrainement", () => {
  it("suit les cinq temps, avec la finition à la place du physique à basse intensité", () => {
    expect(tempsDeLEntrainement("haute")).toEqual([
      "echauffement",
      "technique",
      "tactique",
      "physique",
      "recuperation",
    ]);
    expect(tempsDeLEntrainement("basse")).toEqual([
      "echauffement",
      "technique",
      "tactique",
      "finition",
      "recuperation",
    ]);
  });

  it("ne propose que des exercices adaptés quand il y en a, et « Changer » fait le tour", () => {
    const propose = proposerEntrainement(CATALOGUE_EXERCICES, 14, "haute");
    const tactique = propose.find((temps) => temps.temps === "tactique")!;
    expect(tactique.exercice).not.toBeNull();
    expect(estAdapte(tactique.exercice!, 14, "haute")).toBe(true);
    expect(tactique.candidats).toBeGreaterThan(1);

    const titres = new Set<string>();
    for (let fois = 0; fois < tactique.candidats; fois += 1) {
      const autre = proposerEntrainement(CATALOGUE_EXERCICES, 14, "haute", { tactique: fois });
      titres.add(autre.find((temps) => temps.temps === "tactique")!.exercice!.id);
    }
    expect(titres.size).toBe(tactique.candidats);
    // Un tour complet revient au premier.
    const retour = proposerEntrainement(CATALOGUE_EXERCICES, 14, "haute", {
      tactique: tactique.candidats,
    });
    expect(retour.find((temps) => temps.temps === "tactique")!.exercice!.id).toBe(
      tactique.exercice!.id
    );
  });

  it("prend l'intensité la plus proche, et le dit, quand rien ne correspond", () => {
    const liste = [exercice({ id: "m", categorie: "tactique", intensite: "moyenne" })];
    const { candidats, intensiteVoisine } = candidatsDuTemps(liste, "tactique", 10, "haute");
    expect(candidats.map((ex) => ex.id)).toEqual(["m"]);
    expect(intensiteVoisine).toBe(true);
    expect(candidatsDuTemps(liste, "tactique", 40, "haute").candidats).toEqual([]);
  });

  it("additionne les durées fixes", () => {
    expect(dureeTotale([exercice({ dureeMin: 20 }), null, exercice({ dureeMin: 15 })])).toBe(
      35
    );
  });
});

describe("le formulaire « Créer un exercice »", () => {
  function formulaire(valeurs: Record<string, string>) {
    const base: Record<string, string> = {
      titre: "Rondo maison",
      categorie: "tactique",
      dureeMin: "15",
      joueursMin: "8",
      joueursMax: "16",
      intensite: "haute",
      objectif: "",
      deroulement: "Étape 1\r\nÉtape 2",
      consignes: "",
      materiel: "",
      ...valeurs,
    };
    return { get: (nom: string) => base[nom] ?? null };
  }

  it("accepte un exercice complet et normalise les retours à la ligne", () => {
    const lu = lireExerciceSaisi(formulaire({}));
    expect(lu).not.toBeNull();
    expect(lu!.deroulement).toBe("Étape 1\nÉtape 2");
    expect(enLignes(lu!.deroulement)).toEqual(["Étape 1", "Étape 2"]);
  });

  it.each([
    ["titre vide", { titre: "  " }],
    ["titre trop long", { titre: "x".repeat(61) }],
    ["catégorie inconnue", { categorie: "magie" }],
    ["intensité inconnue", { intensite: "extreme" }],
    ["durée nulle", { dureeMin: "0" }],
    ["durée trop longue", { dureeMin: "121" }],
    ["durée décimale", { dureeMin: "12.5" }],
    ["min > max", { joueursMin: "18", joueursMax: "9" }],
    ["déroulement vide", { deroulement: "" }],
    ["caractère de contrôle", { objectif: "a\u0007b" }],
  ])("refuse : %s", (_cas, valeurs) => {
    expect(lireExerciceSaisi(formulaire(valeurs))).toBeNull();
  });
});

describe("la mémoire du téléphone", () => {
  it("retombe sur le réglage par défaut si rien n'est stocké ou si c'est illisible", () => {
    expect(analyserMemoire(null)).toBe(MEMOIRE_DEFAUT);
    expect(analyserMemoire("{pas du json")).toBe(MEMOIRE_DEFAUT);
    expect(analyserMemoire("42")).toBe(MEMOIRE_DEFAUT);
  });

  it("garde ce qui est valide et écarte le reste", () => {
    const lu = analyserMemoire(
      JSON.stringify({
        joueurs: 99,
        intensite: "haute",
        choix: { tactique: 2, magie: 3, physique: -1 },
        retires: ["finition", "inconnu", "finition"],
        extras: ["a", 3, "a", "b"],
      })
    );
    expect(lu.joueurs).toBe(MEMOIRE_DEFAUT.joueurs);
    expect(lu.intensite).toBe("haute");
    expect(lu.choix).toEqual({ tactique: 2 });
    expect(lu.retires).toEqual(["finition"]);
    expect(lu.extras).toEqual(["a", "b"]);
  });
});
