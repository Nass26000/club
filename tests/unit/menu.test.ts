import { describe, expect, it } from "vitest";

import { entreesDuMenu, estActive } from "@/lib/navigation/menu";

/** Les lignes du menu ☰ selon le rôle actif (D64). */

const cles = (role: Parameters<typeof entreesDuMenu>[0]) =>
  entreesDuMenu(role).map((entree) => entree.cle);

const DU_STAFF = [
  "accueil",
  "effectif",
  "calendrier",
  "presence",
  "evaluations",
  "protocoles",
  "statistiques",
  "labo",
  "contexte",
];

describe("le menu selon le rôle actif", () => {
  it("donne tous les modules à l'entraîneur, sans les réglages du club", () => {
    expect(cles("entraineur")).toEqual(DU_STAFF);
  });

  it("ajoute les réglages du club au responsable", () => {
    expect(cles("responsable")).toEqual([...DU_STAFF, "parametres"]);
  });

  it("ne montre au joueur que l'accueil, le calendrier et le changement de rôle", () => {
    expect(cles("joueur")).toEqual(["accueil", "calendrier", "contexte"]);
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
    ["/protocoles/nouveau", "protocoles"],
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
