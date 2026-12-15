import { describe, expect, it } from "vitest";

import { entreesDuMenu } from "@/lib/navigation/menu";
import {
  cleFermeture,
  COLONNES,
  colonneDuRole,
  ESPACES,
  espaceDuRole,
  etatCase,
  IDS_MODULES,
  moduleDeLOngletSupporter,
  moduleDuChemin,
  moduleOuvert,
  moduleParId,
  MODULES,
  modulesDeLaGrille,
  modulesDeLaRangeeStatistiques,
  modulesDuMenu,
  modulesOuverts,
  ONGLETS_SUPPORTER,
  peutBasculer,
  plusLongPrefixe,
  type Colonne,
  type DefinitionModule,
  type EspaceMenu,
} from "@/lib/modules/registre";

/** Le registre des modules (D103, D104) : la seule liste des modules. */

const leModule = (id: string): DefinitionModule => {
  const trouve = moduleParId(id);
  if (trouve === null) throw new Error(`module inconnu : ${id}`);
  return trouve;
};

/** Toutes les cases fermées, partout : le pire réglage possible. */
const TOUT_FERME = new Set(
  MODULES.flatMap((m) => COLONNES.map((colonne) => cleFermeture(m.id, colonne)))
);

describe("registre : la forme du tableau", () => {
  it("chaque identifiant est unique, connu et accepté par la base", () => {
    const ids = MODULES.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort()).toEqual([...IDS_MODULES].sort());
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9-]{1,39}$/u);
  });

  it("chaque module a un nom non vide", () => {
    for (const m of MODULES) expect(m.libelle.trim().length, m.id).toBeGreaterThan(0);
  });

  it("par défaut ⊆ plafond, et aujourd'hui par défaut = plafond (rien ne change à l'installation)", () => {
    for (const m of MODULES) {
      for (const colonne of m.parDefaut) expect(m.plafond, m.id).toContain(colonne);
      expect([...m.parDefaut].sort(), m.id).toEqual([...m.plafond].sort());
    }
  });

  it("un verrou « toujours » est sous le plafond, un verrou « jamais » au-dessus", () => {
    for (const m of MODULES) {
      for (const colonne of COLONNES) {
        const verrou = m.verrous?.[colonne];
        if (verrou === "toujours") expect(m.plafond, m.id).toContain(colonne);
        if (verrou === "jamais") expect(m.plafond, m.id).not.toContain(colonne);
        if (verrou !== undefined) expect(m.raisonVerrou?.[colonne]?.length ?? 0, m.id).toBeGreaterThan(0);
      }
    }
  });

  it("Santé n'est jamais dans la colonne Staff, et reste fermée au responsable (D83)", () => {
    const sante = leModule("sante");
    expect(sante.plafond).not.toContain("entraineur");
    expect(sante.verrous?.entraineur).toBe("jamais");
    // Un module à part entière (D124) : sa page dans l'espace joueur seul,
    // son entrée de menu juste après la Quête, aucune adresse côté staff.
    expect(sante.routes).toEqual({ joueur: ["/sante"] });
    expect(sante.entrees?.joueur?.href).toBe("/sante");
    expect(sante.entrees?.staff).toBeUndefined();
    expect(MODULES.findIndex((m) => m.id === "sante")).toBe(MODULES.findIndex((m) => m.id === "quete") + 1);
    expect(moduleOuvert(sante, "entraineur")).toBe(false);
    expect(moduleOuvert(sante, "admin")).toBe(false);
    expect(moduleOuvert(sante, "joueur")).toBe(true);
    expect(etatCase(sante, "entraineur")).toBe("jamais");
  });

  it("le supporter n'est jamais membre : aucun module de club ne lui est ouvert", () => {
    for (const id of ["effectif", "statistiques", "calendrier", "entrainement", "evaluations", "evolution", "quete", "sante", "labo"]) {
      expect(leModule(id).plafond, id).not.toContain("supporter");
    }
  });

  it("chaque module du supporter a son onglet ; les onglets sont ceux de l'espace supporter", () => {
    const onglets = MODULES.filter((m) => m.ongletSupporter !== undefined).map((m) => m.ongletSupporter);
    expect([...onglets].sort()).toEqual([...ONGLETS_SUPPORTER].sort());
    for (const m of MODULES) {
      const pageAPart = (m.routes.supporter ?? []).length > 0;
      if (m.plafond.includes("supporter") && !pageAPart) {
        expect(m.ongletSupporter, m.id).toBeDefined();
      }
    }
    // Résultats et Calendrier fusionnés en Matchs (choix de Nassim, 10 déc.).
    expect(moduleDeLOngletSupporter("matchs")?.id).toBe("matchs");
    expect(moduleDeLOngletSupporter("resultats")?.id).toBe("matchs");
    expect(moduleDeLOngletSupporter("calendrier")?.id).toBe("matchs");
    expect(moduleDeLOngletSupporter("inconnu")).toBeNull();
  });

  it("Shorts du club, Réglages et Autorisations : le responsable seul, jamais modifiables", () => {
    for (const id of ["shorts-club", "reglages", "autorisations"]) {
      const m = leModule(id);
      expect(m.responsableSeul, id).toBe(true);
      expect(m.plafond, id).toEqual([]);
      for (const colonne of COLONNES) {
        expect(etatCase(m, colonne), `${id} ${colonne}`).not.toBe("modifiable");
        expect(moduleOuvert(m, colonne), `${id} ${colonne}`).toBe(false);
        expect(peutBasculer(id, colonne), `${id} ${colonne}`).toBe(false);
      }
      expect(moduleOuvert(m, "admin"), id).toBe(true);
    }
  });

  it("la grille ne bascule que les cases modifiables", () => {
    expect(peutBasculer("effectif", "entraineur")).toBe(true);
    expect(peutBasculer("effectif", "joueur")).toBe(false); // hors plafond
    expect(peutBasculer("accueil", "joueur")).toBe(false); // toujours
    expect(peutBasculer("sante", "entraineur")).toBe(false); // jamais
    expect(peutBasculer("compte-supporter", "supporter")).toBe(false); // toujours
    expect(peutBasculer("inconnu", "joueur")).toBe(false);
    expect(peutBasculer("effectif", "responsable")).toBe(false);
    expect(modulesDeLaGrille().map((m) => m.id)).not.toContain("creer-club");
  });
});

describe("registre : les adresses", () => {
  it("chaque début d'adresse appartient à un seul module par espace", () => {
    for (const espace of ESPACES) {
      const vus = new Map<string, string>();
      for (const m of MODULES) {
        for (const prefixe of m.routes[espace] ?? []) {
          expect(vus.get(prefixe), `${espace} ${prefixe}`).toBeUndefined();
          vus.set(prefixe, m.id);
          expect(prefixe).toMatch(/^\/[a-z]/u);
          expect(prefixe.endsWith("/"), prefixe).toBe(false);
        }
      }
    }
  });

  it("le préfixe le plus long l'emporte, et un préfixe ne couvre pas un mot plus long", () => {
    expect(plusLongPrefixe("/evaluations/tests/nouveau", ["/evaluations", "/evaluations/tests"])).toBe(
      "/evaluations/tests"
    );
    expect(plusLongPrefixe("/evaluations/abc", ["/evaluations", "/evaluations/tests"])).toBe("/evaluations");
    expect(plusLongPrefixe("/evaluationsX", ["/evaluations"])).toBeNull();
    expect(plusLongPrefixe("/evaluations?x=1", ["/evaluations"])).toBe("/evaluations");
    // Dans le registre : `/supporter/compte` l'emporte sur `/supporter`.
    expect(moduleDuChemin("/supporter/compte", "supporter")?.id).toBe("compte-supporter");
    expect(moduleDuChemin("/supporter/choisir", "supporter")?.id).toBe("accueil");
    expect(moduleDuChemin("/supporter/abc?onglet=matchs", "supporter")?.id).toBe("accueil");
  });

  it("chaque écran d'un module retrouve son module", () => {
    const attendus: [string, "staff" | "joueur" | "supporter", string | null][] = [
      ["/accueil", "staff", "accueil"],
      ["/effectif", "staff", "effectif"],
      ["/joueurs/123", "staff", "effectif"],
      ["/joueurs/123", "joueur", "evolution"],
      ["/statistiques", "staff", "statistiques"],
      ["/club/actus", "staff", "actus"],
      ["/calendrier", "joueur", "calendrier"],
      ["/evenements/1/feuille", "staff", "calendrier"],
      ["/classement/modifier", "staff", "classement"],
      ["/entrainement/exercices/nouveau", "staff", "entrainement"],
      ["/evaluations/tests", "staff", "evaluations"],
      ["/evaluations/1/rapport/csv", "staff", "evaluations"],
      ["/ateliers/1", "staff", "evaluations"],
      ["/evolution", "joueur", "evolution"],
      ["/quete?onglet=sante", "joueur", "quete"],
      ["/sante", "joueur", "sante"],
      ["/sante", "staff", null],
      ["/sante", "supporter", null],
      ["/labo/video", "staff", "labo"],
      ["/shorts", "supporter", "shorts"],
      ["/club/shorts", "staff", "shorts-club"],
      ["/club/parametres", "staff", "reglages"],
      ["/club/autorisations", "staff", "autorisations"],
      // Aucune garde du registre : la connexion, l'invitation, la création d'un club.
      ["/connexion", "staff", null],
      ["/invitation/abc", "joueur", null],
      ["/club/nouveau", "staff", null],
      // Hors de son espace, une adresse n'est à aucun module de cet espace.
      ["/effectif", "joueur", null],
      ["/labo/video", "joueur", null],
      ["/evolution", "staff", null],
    ];
    for (const [chemin, espace, id] of attendus) {
      expect(moduleDuChemin(chemin, espace)?.id ?? null, `${espace} ${chemin}`).toBe(id);
    }
  });
});

describe("registre : qui voit quoi", () => {
  it("rôles, colonnes et espaces", () => {
    expect(colonneDuRole("responsable")).toBe("admin");
    expect(colonneDuRole("entraineur")).toBe("entraineur");
    expect(colonneDuRole("joueur")).toBe("joueur");
    expect(colonneDuRole("supporter")).toBe("supporter");
    expect(espaceDuRole("responsable")).toBe("staff");
    expect(espaceDuRole("entraineur")).toBe("staff");
    expect(espaceDuRole("joueur")).toBe("joueur");
    expect(espaceDuRole("supporter")).toBe("supporter");
  });

  it("l'Admin voit tous les modules, même tout fermé (sauf Santé, refusée à tout le staff)", () => {
    const vus = modulesOuverts("admin", TOUT_FERME).map((m) => m.id);
    expect(vus).toEqual(MODULES.filter((m) => m.id !== "sante").map((m) => m.id));
  });

  it("un module fermé n'est plus ouvert, les autres le restent", () => {
    const effectif = leModule("effectif");
    expect(moduleOuvert(effectif, "entraineur")).toBe(true);
    expect(moduleOuvert(effectif, "entraineur", [{ module: "effectif", role: "entraineur" }])).toBe(false);
    expect(moduleOuvert(effectif, "entraineur", new Set([cleFermeture("effectif", "entraineur")]))).toBe(false);
    // Fermer pour le joueur ne ferme pas pour le staff.
    const calendrier = leModule("calendrier");
    const fermes = [{ module: "calendrier", role: "joueur" as Colonne }];
    expect(moduleOuvert(calendrier, "joueur", fermes)).toBe(false);
    expect(moduleOuvert(calendrier, "entraineur", fermes)).toBe(true);
    expect(moduleOuvert(calendrier, "admin", fermes)).toBe(true);
  });

  it("hors plafond : fermé ; verrou « toujours » : ouvert même si une ligne le ferme", () => {
    expect(moduleOuvert(leModule("effectif"), "joueur")).toBe(false);
    expect(moduleOuvert(leModule("matchs"), "entraineur")).toBe(false);
    for (const colonne of COLONNES) {
      expect(moduleOuvert(leModule("accueil"), colonne, TOUT_FERME), colonne).toBe(true);
    }
    expect(moduleOuvert(leModule("compte-supporter"), "supporter", TOUT_FERME)).toBe(true);
    // Tout fermé : il ne reste que les verrous « toujours ».
    expect(modulesOuverts("joueur", TOUT_FERME).map((m) => m.id)).toEqual(["accueil"]);
    expect(modulesOuverts("supporter", TOUT_FERME).map((m) => m.id)).toEqual(["accueil", "compte-supporter"]);
  });

  it("par défaut, chaque colonne voit exactement son plafond", () => {
    for (const colonne of COLONNES) {
      expect(modulesOuverts(colonne).map((m) => m.id), colonne).toEqual(
        MODULES.filter((m) => m.plafond.includes(colonne)).map((m) => m.id)
      );
    }
  });

  it("la rangée Statistiques : Statistiques, Calendrier, Classement, moins ce qui est fermé", () => {
    expect(modulesDeLaRangeeStatistiques("entraineur").map((m) => m.id)).toEqual([
      "statistiques",
      "calendrier",
      "classement",
    ]);
    expect(
      modulesDeLaRangeeStatistiques("entraineur", [{ module: "classement", role: "entraineur" }]).map((m) => m.id)
    ).toEqual(["statistiques", "calendrier"]);
  });
});

describe("registre : il reproduit le menu d'aujourd'hui, clé pour clé", () => {
  const cles = (espace: EspaceMenu, qui: Parameters<typeof modulesDuMenu>[1]) =>
    modulesDuMenu(espace, qui).map((m) => m.entrees?.[espace]?.cle);
  const hrefs = (espace: EspaceMenu, qui: Parameters<typeof modulesDuMenu>[1]) =>
    modulesDuMenu(espace, qui).map((m) => m.entrees?.[espace]?.href);
  const duMenu = (role: Parameters<typeof entreesDuMenu>[0]) => entreesDuMenu(role);

  it("responsable, entraîneur, joueur, sans club", () => {
    for (const [espace, qui, role] of [
      ["staff", "admin", "responsable"],
      ["staff", "entraineur", "entraineur"],
      ["joueur", "joueur", "joueur"],
      ["sans-club", null, null],
    ] as const) {
      expect(cles(espace, qui), String(role)).toEqual(duMenu(role).map((e) => e.cle));
      expect(hrefs(espace, qui), String(role)).toEqual(duMenu(role).map((e) => e.href));
      const aussi = modulesDuMenu(espace, qui).map((m) => m.entrees?.[espace]?.aussi ?? []);
      expect(aussi, String(role)).toEqual(duMenu(role).map((e) => e.aussi ?? []));
      const libelles = modulesDuMenu(espace, qui).map((m) => m.entrees?.[espace]?.libelle ?? m.libelle);
      expect(libelles, String(role)).toEqual(duMenu(role).map((e) => e.libelle));
    }
  });

  it("supporter : les mêmes clés, Résultats et Calendrier fusionnés en Matchs", () => {
    const avant = duMenu("supporter")
      .map((e) => e.cle)
      // Le menu vient désormais du registre (Matchs compris) : on compare sans lui.
      .filter((cle) => !["supporter-resultats", "supporter-calendrier", "supporter-matchs"].includes(cle));
    const apres = cles("supporter", "supporter");
    expect(apres).toContain("supporter-matchs");
    expect(apres.filter((cle) => cle !== "supporter-matchs")).toEqual(avant);
    expect(apres.indexOf("supporter-matchs")).toBe(avant.indexOf("supporter-actus") + 1);
  });

  it("un module fermé quitte le menu de sa colonne", () => {
    expect(cles("joueur", "joueur")).toContain("quete");
    const fermes = [{ module: "quete", role: "joueur" as Colonne }];
    expect(modulesDuMenu("joueur", "joueur", fermes).map((m) => m.id)).not.toContain("quete");
    expect(modulesDuMenu("staff", "entraineur", fermes).map((m) => m.id)).toContain("quete");
  });
});
