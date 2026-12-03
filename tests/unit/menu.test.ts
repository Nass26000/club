import { describe, expect, it } from "vitest";

import {
  entreesDuMenu,
  estActive,
  modeNavigation,
  positionDansLArc,
  raccourcisDuBas,
} from "@/lib/navigation/menu";

/** Les lignes du menu ☰ selon le rôle actif (D64). */

const cles = (role: Parameters<typeof entreesDuMenu>[0]) =>
  entreesDuMenu(role).map((entree) => entree.cle);

const DU_STAFF = [
  "accueil",
  "effectif",
  "calendrier",
  "classement",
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

  it("ajoute les Shorts et les réglages du club au responsable (D89)", () => {
    expect(cles("responsable")).toEqual([...DU_STAFF, "shorts", "parametres"]);
  });

  it("ne donne les Shorts du club qu'au responsable (D89)", () => {
    for (const role of ["entraineur", "joueur", "supporter", null, "inconnu"] as const) {
      expect(cles(role)).not.toContain("shorts");
    }
  });

  it("montre au joueur l'accueil, le calendrier, le classement, ses entraînements, son espace et sa quête", () => {
    expect(cles("joueur")).toEqual([
      "accueil",
      "calendrier",
      "classement",
      "entrainement",
      "evolution",
      "quete",
    ]);
  });

  it("donne le classement à tout le club, jamais sans club (D85)", () => {
    for (const role of ["responsable", "entraineur", "joueur"] as const) {
      expect(cles(role)).toContain("classement");
    }
    expect(cles(null)).not.toContain("classement");
    expect(cles("inconnu")).not.toContain("classement");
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

  it("n'a plus de module pour écrire des actus : elles se font toutes seules (D88)", () => {
    for (const role of ["responsable", "entraineur", "joueur", null, "inconnu", "supporter"] as const) {
      expect(entreesDuMenu(role).some((entree) => entree.href === "/club/actus")).toBe(false);
    }
  });
});

/** L'interface du supporter (D87) : la sienne, sans aucun module du club. */
describe("le menu et le cercle XI du supporter", () => {
  it("mène aux onglets du club suivi, au changement de club et au compte", () => {
    expect(cles("supporter")).toEqual([
      "supporter-accueil",
      "supporter-actus",
      "supporter-resultats",
      "supporter-calendrier",
      "supporter-classement",
      "supporter-club",
      "supporter-changer",
      "supporter-compte",
    ]);
    for (const entree of entreesDuMenu("supporter"))
      expect(entree.href.startsWith("/supporter")).toBe(true);
  });

  it("n'ouvre aucun module du club, ni la création d'un club", () => {
    const interdits = [...DU_STAFF, "parametres", "evolution", "creer-club"];
    for (const cle of interdits) expect(cles("supporter")).not.toContain(cle);
  });

  it("a cinq raccourcis, tous dans son menu", () => {
    const raccourcis = raccourcisDuBas("supporter");
    expect(raccourcis).toHaveLength(5);
    for (const entree of raccourcis) expect(cles("supporter")).toContain(entree.cle);
  });
});

/** Quelle interface (D87) : le club d'abord, le supporter ensuite. */
describe("le choix de l'interface", () => {
  const suit = { clubId: "c1" } as const;
  it("un membre d'un club garde la sienne, même s'il suit un club en supporter", () => {
    expect(modeNavigation("joueur", suit)).toBe("joueur");
    expect(modeNavigation("responsable", suit)).toBe("responsable");
    expect(modeNavigation("entraineur", "non")).toBe("entraineur");
  });
  it("sans club, un compte supporter a la sienne, même sans club choisi", () => {
    expect(modeNavigation(null, suit)).toBe("supporter");
    expect(modeNavigation(null, { clubId: null })).toBe("supporter");
  });
  it("sans club ni espace supporter, ou si la base ne répond pas : pas d'interface supporter", () => {
    expect(modeNavigation(null, "non")).toBeNull();
    expect(modeNavigation(null, "pas-a-jour")).toBeNull();
    expect(modeNavigation(null, "inconnu")).toBeNull();
    expect(modeNavigation("inconnu", suit)).toBe("inconnu");
  });
});

describe("la ligne allumée de l'espace supporter (onglets)", () => {
  const entree = (cle: string) =>
    entreesDuMenu("supporter").find((e) => e.cle === `supporter-${cle}`)!;
  it("l'onglet de l'espace du club allume sa ligne, et elle seule", () => {
    expect(estActive(entree("actus"), "/supporter/abc", "actus")).toBe(true);
    expect(estActive(entree("accueil"), "/supporter/abc", "actus")).toBe(false);
    expect(estActive(entree("classement"), "/supporter/abc", "classement")).toBe(true);
  });
  it("sans onglet, c'est l'accueil", () => {
    expect(estActive(entree("accueil"), "/supporter/abc", null)).toBe(true);
    expect(estActive(entree("actus"), "/supporter/abc", null)).toBe(false);
  });
  it("hors de l'espace d'un club, aucun onglet ne s'allume ; « Changer » et « Mon compte » si", () => {
    for (const chemin of ["/supporter/choisir", "/supporter/compte", "/accueil"]) {
      expect(estActive(entree("accueil"), chemin, null)).toBe(false);
    }
    expect(estActive(entree("changer"), "/supporter/choisir")).toBe(true);
    expect(estActive(entree("compte"), "/supporter/compte")).toBe(true);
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

  it("donne au joueur les lignes de son menu, sauf le classement qui reste dans le ☰ (D85)", () => {
    expect(raccourcis("joueur")).toEqual(cles("joueur").filter((cle) => cle !== "classement"));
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

/** Le cercle XI (D81) : les raccourcis en arc autour du cercle. */
describe("l'arc des raccourcis autour du cercle XI", () => {
  it("pose cinq raccourcis de gauche à droite, au-dessus du cercle, symétriques", () => {
    const positions = Array.from({ length: 5 }, (_, index) => positionDansLArc(index, 5));
    const xs = positions.map((position) => position.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    for (const position of positions) expect(position.y).toBeLessThan(0);
    expect(positions[2]?.x).toBeCloseTo(0, 5);
    expect(positions[0]?.x).toBeCloseTo(-(positions[4]?.x ?? 0), 5);
    expect(positions[0]?.y).toBeCloseTo(positions[4]?.y ?? 0, 5);
  });

  it("tient dans un écran de 320 px de large (rayon et icône compris)", () => {
    for (const index of [0, 4]) {
      const { x } = positionDansLArc(index, 5);
      // x en rem depuis le centre ; une étiquette fait 4,5 rem de large.
      expect(Math.abs(x) * 16 + 2.25 * 16).toBeLessThanOrEqual(160);
    }
  });

  it("donne au joueur et au staff les mêmes raccourcis que l'ancienne barre", () => {
    expect(raccourcisDuBas("joueur").map((e) => e.href)).toEqual([
      "/accueil",
      "/calendrier",
      "/entrainement",
      "/evolution",
      "/quete",
    ]);
    expect(raccourcisDuBas("entraineur").map((e) => e.href)).toEqual([
      "/accueil",
      "/calendrier",
      "/entrainement",
      "/effectif",
      "/statistiques",
    ]);
  });
});
