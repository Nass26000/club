import { describe, expect, it } from "vitest";

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import {
  avecIconeShorts,
  DEMI_TUILE,
  dispositionDuCercle,
  ENTREES_MAX_EN_ARC,
  entreesDuMenu,
  estActive,
  HAUTEUR_TUILE,
  LARGEUR_TUILE,
  modeNavigation,
  versLeClubSuivi,
} from "@/lib/navigation/menu";
import { ICONES_MODULES } from "@/components/IconeModule";
import { cleFermeture, COLONNES, MODULES, type Colonne } from "@/lib/modules/registre";

/** Les entrées du menu du cercle XI selon le rôle actif (D64, D90). */

const cles = (role: Parameters<typeof entreesDuMenu>[0]) =>
  entreesDuMenu(role).map((entree) => entree.cle);

// D98 : Calendrier et Classement sont rangés dans Statistiques pour le staff.
const DU_STAFF = [
  "accueil",
  "effectif",
  "statistiques",
  "actus",
  "entrainement",
  "evaluations",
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

  it("montre au joueur l'accueil, le calendrier, le classement, ses entraînements, son espace, sa quête et sa santé", () => {
    expect(cles("joueur")).toEqual([
      "accueil",
      "calendrier",
      "classement",
      "entrainement",
      "evolution",
      "quete",
      "sante",
    ]);
  });

  it("donne le classement à tout le club, jamais sans club (D85, rangé par D98)", () => {
    // Le joueur a son entrée ; le staff l'ouvre par Statistiques (D98).
    expect(cles("joueur")).toContain("classement");
    for (const role of ["responsable", "entraineur"] as const) {
      expect(cles(role)).not.toContain("classement");
      expect(cles(role)).not.toContain("calendrier");
      expect(cles(role)).toContain("statistiques");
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

  it("donne les actus du club au staff seulement (D87, rouvert par D96)", () => {
    expect(cles("responsable")).toContain("actus");
    expect(cles("entraineur")).toContain("actus");
    for (const role of ["joueur", null, "inconnu", "supporter"] as const) {
      expect(entreesDuMenu(role).some((entree) => entree.href === "/club/actus")).toBe(false);
    }
  });
});

/**
 * Les cases décochées dans Autorisations (D103, D104) : un module fermé quitte
 * le menu de sa colonne ; le responsable garde tout.
 */
describe("le menu et les modules fermés", () => {
  const ferme = (...cases: [string, Colonne][]) =>
    new Set(cases.map(([module, colonne]) => cleFermeture(module, colonne)));
  const clesFermees = (
    role: Parameters<typeof entreesDuMenu>[0],
    fermes: ReadonlySet<string>
  ) => entreesDuMenu(role, fermes).map((entree) => entree.cle);
  /** Tout fermé, partout : le pire réglage possible. */
  const TOUT_FERME = new Set(
    MODULES.flatMap((m) => COLONNES.map((c) => cleFermeture(m.id, c)))
  );

  it("sans rien de fermé, le menu est celui d'avant (même appel sans second argument)", () => {
    for (const role of [
      "responsable",
      "entraineur",
      "joueur",
      "supporter",
      null,
      "inconnu",
    ] as const) {
      expect(clesFermees(role, new Set())).toEqual(cles(role));
    }
  });

  it("fermer le Classement au joueur le retire de SON menu seulement", () => {
    const fermes = ferme(["classement", "joueur"]);
    expect(clesFermees("joueur", fermes)).not.toContain("classement");
    expect(clesFermees("joueur", fermes)).toEqual(
      cles("joueur").filter((c) => c !== "classement")
    );
    // Le supporter garde son onglet Classement, le staff sa rangée Statistiques.
    expect(clesFermees("supporter", fermes)).toContain("supporter-classement");
    expect(clesFermees("entraineur", fermes)).toEqual(cles("entraineur"));
  });

  it("fermer un module au staff le retire du menu des entraîneurs, pas du responsable", () => {
    const fermes = ferme(
      ["effectif", "entraineur"],
      ["labo", "entraineur"],
      ["actus", "entraineur"]
    );
    const entraineur = clesFermees("entraineur", fermes);
    for (const cle of ["effectif", "labo", "actus"]) expect(entraineur).not.toContain(cle);
    expect(entraineur).toContain("accueil");
    expect(clesFermees("responsable", fermes)).toEqual(cles("responsable"));
  });

  it("le responsable (Admin) garde 100 % de son menu, même tout fermé (D104)", () => {
    expect(clesFermees("responsable", TOUT_FERME)).toEqual(cles("responsable"));
  });

  it("tout fermé : il reste l'accueil (et « Mon compte » au supporter)", () => {
    expect(clesFermees("entraineur", TOUT_FERME)).toEqual(["accueil"]);
    expect(clesFermees("joueur", TOUT_FERME)).toEqual(["accueil"]);
    expect(clesFermees("supporter", TOUT_FERME)).toEqual([
      "supporter-accueil",
      "supporter-compte",
    ]);
    // Sans club, rien ne se ferme (aucune colonne).
    expect(clesFermees(null, TOUT_FERME)).toEqual(cles(null));
  });

  it("fermer Matchs au supporter retire l'onglet fusionné", () => {
    expect(clesFermees("supporter", ferme(["matchs", "supporter"]))).not.toContain(
      "supporter-matchs"
    );
  });

  it("Statistiques fermé au staff : Calendrier et Classement prennent sa place (D98)", () => {
    const fermes = ferme(["statistiques", "entraineur"]);
    const entraineur = entreesDuMenu("entraineur", fermes);
    expect(entraineur.map((e) => e.cle)).toEqual([
      "accueil",
      "effectif",
      "calendrier",
      "classement",
      "actus",
      "entrainement",
      "evaluations",
      "quete",
      "labo",
    ]);
    expect(entraineur.find((e) => e.cle === "calendrier")).toMatchObject({
      href: "/calendrier",
      aussi: ["/evenements"],
    });
    expect(entraineur.find((e) => e.cle === "classement")?.href).toBe("/classement");
    // Seulement ceux qui restent ouverts.
    const aussiClassement = ferme(["statistiques", "entraineur"], ["classement", "entraineur"]);
    expect(clesFermees("entraineur", aussiClassement)).not.toContain("classement");
    expect(clesFermees("entraineur", aussiClassement)).toContain("calendrier");
    // Le responsable, lui, garde Statistiques et sa rangée.
    expect(clesFermees("responsable", fermes)).toEqual(cles("responsable"));
  });

  it("chaque entrée a son dessin, venu de la table unique IconeModule", () => {
    for (const role of [
      "responsable",
      "entraineur",
      "joueur",
      "supporter",
      null,
      "inconnu",
    ] as const) {
      for (const entree of entreesDuMenu(role)) {
        expect(entree.icone, entree.cle).toBeDefined();
        expect(ICONES_MODULES[entree.icone!], entree.cle).toBeDefined();
      }
    }
  });

  it("n'a plus d'entrée vers l'ancienne connexion des supporters (D102)", () => {
    for (const role of [
      "responsable",
      "entraineur",
      "joueur",
      "supporter",
      null,
      "inconnu",
    ] as const) {
      expect(entreesDuMenu(role).some((e) => e.href.startsWith("/supporter/connexion"))).toBe(
        false
      );
    }
  });
});

/** L'interface du supporter (D87) : la sienne, sans aucun module du club. */
describe("le menu et le cercle XI du supporter", () => {
  it("mène aux onglets du club suivi et au compte", () => {
    // Résultats et Calendrier fusionnés en un onglet « Matchs » (10 déc. 2026).
    expect(cles("supporter")).toEqual([
      "supporter-accueil",
      "supporter-actus",
      "supporter-matchs",
      "supporter-classement",
      "supporter-club",
      "supporter-compte",
    ]);
    expect(entreesDuMenu("supporter").find((e) => e.cle === "supporter-matchs")?.href).toBe(
      "/supporter?onglet=matchs"
    );
    for (const entree of entreesDuMenu("supporter"))
      expect(entree.href.startsWith("/supporter")).toBe(true);
  });

  it("n'ouvre aucun module du club, ni la création d'un club", () => {
    const interdits = [...DU_STAFF, "parametres", "evolution", "creer-club"];
    for (const cle of interdits) expect(cles("supporter")).not.toContain(cle);
  });

  it("n'a plus « Changer de club » : le bouton Changer de « Mon club » suffit (D90)", () => {
    expect(cles("supporter")).not.toContain("supporter-changer");
    expect(entreesDuMenu("supporter").some((e) => e.href === "/supporter/choisir")).toBe(false);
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
  it("les anciens onglets Résultats et Calendrier allument Matchs", () => {
    // `/supporter/<club>` lit `?onglet=resultats` comme `matchs` : la ligne suit.
    expect(estActive(entree("matchs"), "/supporter/abc", "matchs")).toBe(true);
    expect(estActive(entree("matchs"), "/supporter/abc", "resultats")).toBe(true);
    expect(estActive(entree("matchs"), "/supporter/abc", "calendrier")).toBe(true);
    expect(estActive(entree("accueil"), "/supporter/abc", "resultats")).toBe(false);
  });
  it("hors de l'espace d'un club, aucun onglet ne s'allume ; « Mon compte » si", () => {
    for (const chemin of ["/supporter/choisir", "/supporter/compte", "/accueil"]) {
      expect(estActive(entree("accueil"), chemin, null)).toBe(false);
    }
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
    // D98 : pour le staff, le calendrier et le classement allument Statistiques.
    ["/evenements/abc/feuille", "statistiques"],
    ["/calendrier", "statistiques"],
    ["/classement/modifier", "statistiques"],
    ["/ateliers/abc", "evaluations"],
    ["/evaluations/abc/rapport", "evaluations"],
    ["/evaluations/tests/nouveau", "evaluations"],
    ["/entrainement", "entrainement"],
    ["/club/parametres", "parametres"],
  ])("%s allume la seule ligne « %s »", (chemin, attendue) => {
    expect(allumees(chemin)).toEqual([attendue]);
  });

  it("Évaluations mène droit aux tests, seul onglet restant (D97)", () => {
    const evaluations = entreesDuMenu("responsable").find(
      (entree) => entree.cle === "evaluations"
    );
    expect(evaluations?.href).toBe("/evaluations/tests");
    expect(allumees("/evaluations")).toEqual(["evaluations"]);
  });

  it("n'allume rien sur un écran qui n'est rangé nulle part", () => {
    expect(allumees("/invitation/abc")).toEqual([]);
  });

  it("ne confond pas deux adresses qui commencent pareil", () => {
    expect(allumees("/effectifs-bis")).toEqual([]);
  });
});

/** Un nom court sous chaque tuile, comme sous une icône d'iPhone (D90). */
describe("les noms des tuiles du cercle", () => {
  it("tiennent sous une tuile (14 signes au plus), pour tous les rôles", () => {
    for (const role of [
      "responsable",
      "entraineur",
      "joueur",
      "supporter",
      null,
      "inconnu",
    ] as const) {
      for (const entree of entreesDuMenu(role))
        expect(entree.libelle.length).toBeLessThanOrEqual(14);
    }
  });

  it("raccourcit l'espace joueur, la quête et les statistiques, sans changer l'adresse", () => {
    const joueur = entreesDuMenu("joueur");
    expect(joueur.find((e) => e.cle === "evolution")).toMatchObject({
      libelle: "Évolution",
      href: "/evolution",
    });
    expect(joueur.find((e) => e.cle === "quete")).toMatchObject({
      libelle: "Quête",
      href: "/quete",
    });
    const statistiques = entreesDuMenu("entraineur").find((e) => e.cle === "statistiques");
    expect(statistiques).toMatchObject({ libelle: "Statistiques", href: "/statistiques" });
  });
});

/**
 * Le cercle XI (D90, remplace l'arc de D81) : toutes les entrées et « Se
 * déconnecter » autour du XI, en arc jusqu'à 6, en cercle complet au-delà.
 */
describe("la disposition du cercle XI", () => {
  /** Deux tuiles (icône et nom) séparées en largeur OU en hauteur, à l'arrondi près. */
  const separees = (
    a: { x: number; y: number },
    b: { x: number; y: number },
    echelle: number
  ) =>
    Math.abs(a.x - b.x) >= LARGEUR_TUILE * echelle - 0.02 ||
    Math.abs(a.y - b.y) >= HAUTEUR_TUILE * echelle - 0.02;
  /** Les entrées de chaque rôle, plus la tuile « Se déconnecter ». */
  const NOMBRES = {
    inconnu: 2,
    sansClub: 4,
    joueur: 8,
    supporter: 7,
    entraineur: 9,
    responsable: 11,
  };

  it("compte bien les tuiles de chaque rôle (entrées + déconnexion)", () => {
    expect(entreesDuMenu("inconnu").length + 1).toBe(NOMBRES.inconnu);
    expect(entreesDuMenu(null).length + 1).toBe(NOMBRES.sansClub);
    expect(entreesDuMenu("joueur").length + 1).toBe(NOMBRES.joueur);
    expect(entreesDuMenu("supporter").length + 1).toBe(NOMBRES.supporter);
    expect(entreesDuMenu("entraineur").length + 1).toBe(NOMBRES.entraineur);
    expect(entreesDuMenu("responsable").length + 1).toBe(NOMBRES.responsable);
  });

  it("garde l'arc jusqu'à 6 tuiles, passe au cercle au-delà", () => {
    for (let nombre = 1; nombre <= ENTREES_MAX_EN_ARC; nombre += 1) {
      expect(dispositionDuCercle(nombre, 30).mode).toBe("arc");
    }
    for (const nombre of [7, 8, 10, 12, 16])
      expect(dispositionDuCercle(nombre, 30).mode).toBe("cercle");
  });

  it("pose l'arc au-dessus du XI, de gauche à droite, symétrique", () => {
    const { positions } = dispositionDuCercle(NOMBRES.sansClub, 30);
    const xs = positions.map((p) => p.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    for (const p of positions) expect(p.y).toBeLessThan(0);
    expect(positions[0]?.x).toBeCloseTo(-(positions.at(-1)?.x ?? 0), 5);
    expect(positions[0]?.y).toBeCloseTo(positions.at(-1)?.y ?? 0, 5);
  });

  it("fait le tour en partant du haut, dans le sens des aiguilles d'une montre", () => {
    for (const nombre of [
      NOMBRES.joueur,
      NOMBRES.supporter,
      NOMBRES.entraineur,
      NOMBRES.responsable,
    ]) {
      const { positions, rayon } = dispositionDuCercle(nombre, 40);
      // La première : en haut, ou un demi-pas à droite du haut.
      const premier = Math.atan2(-(positions[0]?.y ?? 0), positions[0]?.x ?? 0);
      expect(premier).toBeLessThanOrEqual(Math.PI / 2 + 0.01);
      expect(premier).toBeGreaterThanOrEqual(Math.PI / 2 - Math.PI / nombre - 0.01);
      // La deuxième est à droite de la première ; toutes à la même distance du centre.
      expect(positions[1]?.x ?? 0).toBeGreaterThan(positions[0]?.x ?? 0);
      for (const p of positions) expect(Math.hypot(p.x, p.y)).toBeCloseTo(rayon, 1);
    }
  });

  it("n'écrase jamais deux tuiles, icône et nom compris, quel que soit leur nombre", () => {
    for (let nombre = 1; nombre <= 16; nombre += 1) {
      for (const place of [100, 390 / 16 - 1, 320 / 16 - 1]) {
        const { positions, echelle } = dispositionDuCercle(nombre, place);
        for (let i = 0; i < positions.length; i += 1) {
          for (let j = i + 1; j < positions.length; j += 1) {
            expect(
              separees(positions[i]!, positions[j]!, echelle),
              `${nombre} : ${i} et ${j}`
            ).toBe(true);
          }
        }
      }
    }
  });

  it("grandit avec le nombre de tuiles", () => {
    const diametres = [7, 8, 10, 12, 16].map((n) => dispositionDuCercle(n, 100).diametre);
    expect([...diametres].sort((a, b) => a - b)).toEqual(diametres);
    expect(diametres.at(-1)! > diametres[0]!).toBe(true);
  });

  it("tient dans un iPhone (390 px) et se réduit dans un petit (320 px), sans rien couper", () => {
    for (const [largeurPx, nombre] of [
      [390, NOMBRES.responsable],
      [390, NOMBRES.supporter],
      [320, NOMBRES.responsable],
      [320, NOMBRES.sansClub],
      [428, NOMBRES.responsable],
    ] as const) {
      const largeur = largeurPx / 16 - 1;
      const { positions, echelle } = dispositionDuCercle(nombre, largeur);
      for (const p of positions) {
        expect(Math.abs(p.x) + DEMI_TUILE * echelle).toBeLessThanOrEqual(largeur / 2 + 0.01);
      }
    }
    expect(dispositionDuCercle(NOMBRES.responsable, 320 / 16 - 1).echelle).toBeLessThan(1);
  });
});

/** D90 : toutes les icônes viennent de Phosphor, par un seul fichier. */
describe("les icônes de l'application", () => {
  function fichiers(dossier: string): string[] {
    return readdirSync(dossier).flatMap((nom) => {
      const chemin = join(dossier, nom);
      return statSync(chemin).isDirectory() ? fichiers(chemin) : [chemin];
    });
  }
  const sources = fichiers(join(process.cwd(), "src")).filter((f) => /\.(ts|tsx)$/u.test(f));

  it("n'importent plus jamais lucide-react", () => {
    const fautifs = sources.filter((f) => /from "lucide-react"/u.test(readFileSync(f, "utf8")));
    expect(fautifs).toEqual([]);
  });

  it("passent toutes par Pictos.tsx, seul à importer Phosphor", () => {
    const importeurs = sources
      .filter((f) => /from "@phosphor-icons\/react/u.test(readFileSync(f, "utf8")))
      .map((f) => f.slice(f.indexOf("src")));
    expect(importeurs).toEqual(["src/components/Pictos.tsx"]);
  });
});

describe("l'icône des Shorts en haut à droite (D92)", () => {
  it("pour qui a un club ou est supporter, pas pour un compte sans club", () => {
    for (const role of ["responsable", "entraineur", "joueur", "supporter"] as const) {
      expect(avecIconeShorts(role)).toBe(true);
    }
    expect(avecIconeShorts(null)).toBe(false);
    expect(avecIconeShorts("inconnu")).toBe(false);
  });
});

describe("le cercle XI seul, en bas au centre (10 déc. 2026 : barres retirées)", () => {
  const navigation = readFileSync(
    join(process.cwd(), "src", "app", "design", "navigation.css"),
    "utf8"
  );
  const menu = readFileSync(join(process.cwd(), "src", "components", "MenuApplication.tsx"), "utf8");

  it("ni barre latérale ni barre de raccourcis : les modules ne s'ouvrent que par le cercle XI", () => {
    for (const source of [navigation, menu]) {
      expect(source).not.toContain("dock-mobile");
      expect(source).not.toContain("navigation-laterale");
    }
  });

  it("le XI est au centre en bas, et l'arc du menu est centré sur lui", () => {
    expect(navigation).toMatch(/\.cercle-raccourcis \{\s*position: fixed;\s*left: 50%;/u);
    expect(navigation).toContain("transform: translateX(-50%);");
    // Plus de règle qui le range à droite, du disque.
    expect(navigation).not.toMatch(/\.cercle-raccourcis \{[^}]*right:/u);
  });
});

describe("les onglets du supporter mènent tout droit à son club (audit du 16 déc., vitesse)", () => {
  const CLUB = "ed89aaef-2ee2-4cc0-9aa6-ef9ad4d56cf9";
  const entrees = entreesDuMenu("supporter", new Set());

  it("pointe chaque onglet sur l'espace du club, sans toucher à la clé qui allume la ligne", () => {
    const menees = versLeClubSuivi(entrees, CLUB);
    const accueil = menees.find((entree) => entree.href === "/supporter?onglet=accueil");
    const matchs = menees.find((entree) => entree.href === "/supporter?onglet=matchs");
    expect(accueil?.cible).toBe(`/supporter/${CLUB}`);
    expect(matchs?.cible).toBe(`/supporter/${CLUB}?onglet=matchs`);
    expect(matchs !== undefined && estActive(matchs, `/supporter/${CLUB}`, "matchs")).toBe(true);
    // Mon compte n'est pas un onglet du club : il garde son adresse.
    expect(menees.find((entree) => entree.href === "/supporter/compte")?.cible).toBeUndefined();
  });

  it("sans club suivi, ou avec un identifiant douteux, rien ne change", () => {
    expect(versLeClubSuivi(entrees, null).every((entree) => entree.cible === undefined)).toBe(true);
    expect(versLeClubSuivi(entrees, "../club").every((entree) => entree.cible === undefined)).toBe(true);
  });
});
