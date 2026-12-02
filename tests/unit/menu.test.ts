import { describe, expect, it } from "vitest";

import { entreesDuMenu, estActive, raccourcisDuBas } from "@/lib/navigation/menu";

/** Les lignes du menu ☰ selon le rôle actif (D64). */

const cles = (role: Parameters<typeof entreesDuMenu>[0]) =>
  entreesDuMenu(role).map((entree) => entree.cle);

const DU_STAFF = [
  "accueil",
  "effectif",
  "calendrier",
  "entrainement",
  "evaluations",
  "statistiques",
  "quete",
  "labo",
];

describe("le menu selon le rôle actif", () => {
  it("donne tous les modules à l'entraîneur, sans les réglages du club", () => {
    expect(cles("entraineur")).toEqual(DU_STAFF);
  });

  it("ajoute les réglages du club au responsable", () => {
    expect(cles("responsable")).toEqual([...DU_STAFF, "parametres"]);
  });

  it("montre au joueur l'accueil, le calendrier, ses entraînements, son espace et sa quête", () => {
    expect(cles("joueur")).toEqual(["accueil", "calendrier", "entrainement", "evolution", "quete"]);
  });

  it("donne XI Quête au joueur et au staff, jamais sans club (D79)", () => {
    for (const role of ["responsable", "entraineur", "joueur"] as const) {
      expect(cles(role)).toContain("quete");
    }
    expect(cles(null)).not.toContain("quete");
    expect(cles("inconnu")).not.toContain("quete");
  });

  it("ne donne l'espace XI Évolution qu'au joueur", () => {
    for (const role of ["responsable", "entraineur", null, "inconnu"] as const) {
      expect(cles(role)).not.toContain("evolution");
    }
  });

  it("n'a plus ni Présence, ni Bibliothèque de tests, ni changement de rôle (D74)", () => {
    for (const role of ["responsable", "entraineur", "joueur", null, "inconnu"] as const) {
      expect(cles(role)).not.toContain("presence");
      expect(cles(role)).not.toContain("protocoles");
      expect(cles(role)).not.toContain("contexte");
    }
  });

  it("propose à un compte sans club d'en créer un", () => {
    expect(cles(null)).toEqual(["accueil", "creer-club", "labo"]);
  });

  it("ne devine rien quand la base ne dit pas le rôle", () => {
    expect(cles("inconnu")).toEqual(["accueil"]);
  });
});

describe("la ligne allumée", () => {
  function allumees(chemin: string): string[] {
    return entreesDuMenu("responsable")
      .filter((entree) => estActive(entree, chemin))
      .map((entree) => entree.cle);
  }

  it.each([
    ["/accueil", "accueil"],
    ["/effectif", "effectif"],
    ["/joueurs/abc", "effectif"],
    ["/evenements/abc/feuille", "calendrier"],
    ["/ateliers/abc", "evaluations"],
    ["/evaluations/abc/rapport", "evaluations"],
    ["/evaluations/tests/nouveau", "evaluations"],
    ["/entrainement", "entrainement"],
    ["/club/parametres", "parametres"],
  ])("%s allume la seule ligne « %s »", (chemin, attendue) => {
    expect(allumees(chemin)).toEqual([attendue]);
  });

  it("n'allume rien sur un écran qui n'est rangé nulle part", () => {
    expect(allumees("/invitation/abc")).toEqual([]);
  });

  it("ne confond pas deux adresses qui commencent pareil", () => {
    expect(allumees("/effectifs-bis")).toEqual([]);
  });
});

/** La barre de raccourcis du bas (D77). */
describe("les raccourcis du bas selon le rôle actif", () => {
  const raccourcis = (role: Parameters<typeof raccourcisDuBas>[0]) =>
    raccourcisDuBas(role).map((entree) => entree.cle);

  it("donne cinq raccourcis au staff, tous présents dans son menu", () => {
    for (const role of ["responsable", "entraineur"] as const) {
      const attendus = ["accueil", "calendrier", "entrainement", "effectif", "statistiques"];
      expect(raccourcis(role)).toEqual(attendus);
      for (const cle of attendus) expect(cles(role)).toContain(cle);
    }
  });

  it("donne au joueur exactement les lignes de son menu, rien de plus", () => {
    expect(raccourcis("joueur")).toEqual(cles("joueur"));
  });

  it("n'affiche aucune barre sans club, ni quand la base ne répond pas", () => {
    expect(raccourcis(null)).toEqual([]);
    expect(raccourcis("inconnu")).toEqual([]);
  });

  it("raccourcit le libellé de l'espace joueur dans la barre du bas", () => {
    const evolution = raccourcisDuBas("joueur").find((e) => e.cle === "evolution");
    expect(evolution?.libelle).toBe("Évolution");
    expect(evolution?.href).toBe("/evolution");
    const quete = raccourcisDuBas("joueur").find((e) => e.cle === "quete");
    expect(quete?.libelle).toBe("Quête");
    expect(quete?.href).toBe("/quete");
  });

  it("raccourcit le libellé des statistiques, sans changer l'adresse", () => {
    const statistiques = raccourcisDuBas("entraineur").find((e) => e.cle === "statistiques");
    expect(statistiques?.libelle).toBe("Statistiques");
    expect(statistiques?.href).toBe("/statistiques");
  });
});
