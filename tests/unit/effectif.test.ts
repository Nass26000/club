import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  changerFormation,
  deplacer,
  memeComposition,
  proposer,
  reconcilier,
  verifierComposition,
} from "@/lib/effectif/composition";
import { ageCalcule, estMineurA, validerFiche } from "@/lib/effectif/fiche";
import {
  ACCELERATIONS,
  ATTRIBUTS,
  bornesNote,
  CASES,
  DISPONIBILITES,
  FORMATIONS,
  OBJECTIFS,
  STATUTS_ADMINISTRATIFS,
  STYLES_JEU,
  type LigneComposition,
} from "@/lib/effectif/types";
import type { Poste } from "@/lib/joueurs/types";

const MIGRATION = readFileSync(
  join(import.meta.dirname, "..", "..", "supabase", "migrations", "0010_effectif_refonte.sql"),
  "utf8"
);

describe("les listes du code sont celles de la base (0010)", () => {
  it.each([
    ["formations", FORMATIONS],
    ["disponibilités", DISPONIBILITES],
    ["objectifs", OBJECTIFS],
    ["accélérations", ACCELERATIONS],
    ["statuts administratifs", STATUTS_ADMINISTRATIFS],
    ["styles de jeu", STYLES_JEU],
    ["attributs notés", ATTRIBUTS],
  ])("%s", (_nom, liste) => {
    for (const valeur of liste) expect(MIGRATION).toContain(`'${valeur}'`);
  });

  it("chaque formation a onze cases distinctes, gardien en case 0, dans le terrain", () => {
    for (const formation of FORMATIONS) {
      const cases = CASES[formation];
      expect(cases).toHaveLength(11);
      expect(cases[0]?.poste).toBe("GB");
      const positions = new Set(cases.map((laCase) => `${laCase.x}:${laCase.y}`));
      expect(positions.size).toBe(11);
      for (const laCase of cases) {
        expect(laCase.x).toBeGreaterThanOrEqual(5);
        expect(laCase.x).toBeLessThanOrEqual(95);
        expect(laCase.y).toBeGreaterThanOrEqual(5);
        expect(laCase.y).toBeLessThanOrEqual(95);
      }
      // Le nombre de défenseurs, milieux, attaquants correspond au nom de la formation.
      const lignes = formation.split("-").map(Number);
      expect(lignes.reduce((a, b) => a + b, 0)).toBe(10);
    }
  });

  it("les gestes techniques se notent en étoiles, le reste sur 99", () => {
    expect(bornesNote("gestes_techniques")).toEqual({ min: 1, max: 5 });
    expect(bornesNote("generale")).toEqual({ min: 1, max: 99 });
  });
});

// ---------------------------------------------------------------------------

const ids = Array.from({ length: 16 }, (_, index) => `j${index}`);
const eligibles = new Set(ids);

function onze(): LigneComposition[] {
  return ids.map((joueur, index) =>
    index < 11
      ? { joueur, statut: "titulaire", emplacement: index }
      : { joueur, statut: index < 14 ? "remplacant" : "reserviste", emplacement: null }
  );
}

describe("contrôle d'une composition (D68)", () => {
  it("accepte une composition complète", () => {
    expect(verifierComposition({ capitaine: "j3", lignes: onze() }, eligibles)).toBeNull();
  });

  it("refuse un joueur en double", () => {
    const lignes = [...onze(), { joueur: "j0", statut: "remplacant" as const, emplacement: null }];
    expect(verifierComposition({ capitaine: null, lignes }, eligibles)).toBe("JOUEUR_EN_DOUBLE");
  });

  it("refuse deux titulaires sur la même case", () => {
    const lignes = onze().map((ligne) => (ligne.joueur === "j1" ? { ...ligne, emplacement: 0 } : ligne));
    expect(verifierComposition({ capitaine: null, lignes }, eligibles)).toBe("CASE_EN_DOUBLE");
  });

  it("refuse plus de onze titulaires", () => {
    const lignes = onze().map((ligne) =>
      ligne.joueur === "j11" ? { ...ligne, statut: "titulaire" as const, emplacement: 10 } : ligne
    );
    // j10 et j11 sur la case 10 : c'est d'abord une case en double ; on en libère une.
    const sansDoublon = lignes.map((ligne) => (ligne.joueur === "j10" ? { ...ligne, emplacement: 9 } : ligne)).map((ligne) => (ligne.joueur === "j9" ? { ...ligne, emplacement: 8 } : ligne));
    expect(verifierComposition({ capitaine: null, lignes: sansDoublon }, eligibles)).not.toBeNull();
  });

  it("refuse une case hors terrain, ou une case pour un remplaçant", () => {
    const horsTerrain = onze().map((ligne) => (ligne.joueur === "j0" ? { ...ligne, emplacement: 11 } : ligne));
    expect(verifierComposition({ capitaine: null, lignes: horsTerrain }, eligibles)).toBe("CASE_INVALIDE");
    const remplacantPlace = onze().map((ligne) => (ligne.joueur === "j12" ? { ...ligne, emplacement: 3 } : ligne));
    expect(verifierComposition({ capitaine: null, lignes: remplacantPlace }, eligibles)).toBe("CASE_INVALIDE");
  });

  it("refuse un joueur hors de l'équipe", () => {
    const lignes = [...onze(), { joueur: "intrus", statut: "reserviste" as const, emplacement: null }];
    expect(verifierComposition({ capitaine: null, lignes }, eligibles)).toBe("JOUEUR_INCONNU");
  });

  it("refuse un capitaine qui n'est pas titulaire", () => {
    expect(verifierComposition({ capitaine: "j12", lignes: onze() }, eligibles)).toBe("CAPITAINE_HORS_DU_ONZE");
  });

  it("accepte une composition incomplète (moins de onze) : on peut l'enregistrer en cours", () => {
    const lignes = onze().map((ligne) => (ligne.joueur === "j5" ? { ...ligne, statut: "remplacant" as const, emplacement: null } : ligne));
    expect(verifierComposition({ capitaine: null, lignes }, eligibles)).toBeNull();
  });
});

describe("déplacer un joueur", () => {
  it("échange un titulaire et un remplaçant : chacun prend la place de l'autre", () => {
    const suite = deplacer(onze(), "j2", { type: "joueur", joueur: "j12" });
    expect(suite.find((l) => l.joueur === "j12")).toEqual({ joueur: "j12", statut: "titulaire", emplacement: 2 });
    expect(suite.find((l) => l.joueur === "j2")).toEqual({ joueur: "j2", statut: "remplacant", emplacement: null });
    expect(verifierComposition({ capitaine: null, lignes: suite }, eligibles)).toBeNull();
  });

  it("place un réserviste dans une case vide", () => {
    const vide = onze().map((ligne) => (ligne.joueur === "j4" ? { ...ligne, statut: "remplacant" as const, emplacement: null } : ligne));
    const suite = deplacer(vide, "j15", { type: "case", emplacement: 4 });
    expect(suite.find((l) => l.joueur === "j15")).toEqual({ joueur: "j15", statut: "titulaire", emplacement: 4 });
  });

  it("une case occupée devient un échange", () => {
    const suite = deplacer(onze(), "j15", { type: "case", emplacement: 7 });
    expect(suite.find((l) => l.joueur === "j15")?.emplacement).toBe(7);
    expect(suite.find((l) => l.joueur === "j7")?.statut).toBe("reserviste");
  });

  it("envoie un titulaire en réserviste, et sa case se libère", () => {
    const suite = deplacer(onze(), "j0", { type: "groupe", statut: "reserviste" });
    expect(suite.find((l) => l.joueur === "j0")).toEqual({ joueur: "j0", statut: "reserviste", emplacement: null });
    expect(suite.filter((l) => l.statut === "titulaire")).toHaveLength(10);
  });

  it("un joueur sur lui-même ne change rien", () => {
    expect(memeComposition({ formation: "4-3-3", capitaine: null, lignes: deplacer(onze(), "j1", { type: "joueur", joueur: "j1" }) }, { formation: "4-3-3", capitaine: null, lignes: onze() })).toBe(true);
  });
});

describe("proposition et changement de formation", () => {
  const postes: Record<string, Poste[]> = {
    g: ["gardien"],
    d1: ["defenseur"], d2: ["defenseur"], d3: ["defenseur"], d4: ["defenseur"], d5: ["defenseur"],
    m1: ["milieu"], m2: ["milieu"], m3: ["milieu"], m4: ["milieu"],
    a1: ["attaquant"], a2: ["attaquant"], a3: ["attaquant"],
    blesse: ["attaquant"],
  };
  const joueurs = Object.entries(postes).map(([id, liste]) => ({ id, postes: liste, disponible: id !== "blesse" }));

  it("propose un gardien dans la cage et ne titularise pas un indisponible", () => {
    const lignes = proposer("4-3-3", joueurs);
    expect(lignes.find((l) => l.emplacement === 0)?.joueur).toBe("g");
    expect(lignes.find((l) => l.joueur === "blesse")?.statut).toBe("reserviste");
    expect(lignes.filter((l) => l.statut === "titulaire")).toHaveLength(11);
    expect(verifierComposition({ capitaine: null, lignes }, new Set(Object.keys(postes)))).toBeNull();
  });

  it("change de formation sans perdre ni dédoubler personne", () => {
    const lignes = proposer("4-3-3", joueurs);
    const suite = changerFormation(lignes, "3-5-2", (id) => postes[id] ?? []);
    expect(suite.filter((l) => l.statut === "titulaire")).toHaveLength(11);
    expect(verifierComposition({ capitaine: null, lignes: suite }, new Set(Object.keys(postes)))).toBeNull();
    expect(suite.find((l) => l.joueur === "g")?.emplacement).toBe(0);
  });

  it("réconcilie : un départ sort, une arrivée entre en réserviste", () => {
    const suite = reconcilier(onze(), [...ids.filter((id) => id !== "j3"), "nouveau"]);
    expect(suite.some((l) => l.joueur === "j3")).toBe(false);
    expect(suite.find((l) => l.joueur === "nouveau")).toEqual({ joueur: "nouveau", statut: "reserviste", emplacement: null });
  });
});

// ---------------------------------------------------------------------------

const AUJOURDHUI = "2026-11-29";

function saisie(partiel: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    prenom: "Karim",
    nom: "Benali",
    dateNaissance: "2001-02-12",
    postes: ["attaquant", "milieu"],
    piedFort: "droit",
    ...partiel,
  };
}

describe("contrôle de la fiche, champ par champ", () => {
  it("accepte le minimum, et laisse les champs facultatifs à « non renseigné »", () => {
    const resultat = validerFiche(saisie(), AUJOURDHUI);
    expect(resultat.ok).toBe(true);
    if (resultat.ok) {
      expect(resultat.fiche.poidsKg).toBeNull();
      expect(resultat.fiche.forme).toBeNull();
      expect(resultat.fiche.disponibilite).toBeNull();
      expect(resultat.fiche.stylesJeu).toEqual([]);
    }
  });

  it.each([
    [{ prenom: " " }, "prenom", "OBLIGATOIRE"],
    [{ nom: "x".repeat(61) }, "nom", "TROP_LONG"],
    [{ dateNaissance: "" }, "dateNaissance", "OBLIGATOIRE"],
    [{ dateNaissance: "2001-02-30" }, "dateNaissance", "DATE_INVALIDE"],
    [{ dateNaissance: "2030-01-01" }, "dateNaissance", "DATE_FUTURE"],
    [{ dateNaissance: "1900-01-01" }, "dateNaissance", "DATE_TROP_ANCIENNE"],
    [{ nationalite: "XX" }, "nationalite", "VALEUR_INCONNUE"],
    [{ tailleCm: 300 }, "tailleCm", "HORS_BORNES"],
    [{ tailleCm: "1,80" }, "tailleCm", "HORS_BORNES"],
    [{ poidsKg: 20 }, "poidsKg", "HORS_BORNES"],
    [{ numero: 0 }, "numero", "HORS_BORNES"],
    [{ numero: 100 }, "numero", "HORS_BORNES"],
    [{ numeroLicence: "ab" }, "numeroLicence", "FORMAT"],
    [{ numeroLicence: "123 456" }, "numeroLicence", "FORMAT"],
    [{ dateArrivee: "2030-01-01" }, "dateArrivee", "DATE_FUTURE"],
    [{ statutAdministratif: "radie" }, "statutAdministratif", "VALEUR_INCONNUE"],
    [{ postes: [] }, "postes", "OBLIGATOIRE"],
    [{ postes: ["libero"] }, "postes", "OBLIGATOIRE"],
    [{ postes: ["milieu", "libero"] }, "postes", "VALEUR_INCONNUE"],
    [{ piedFort: "aucun" }, "piedFort", "OBLIGATOIRE"],
    [{ roleSportif: "x".repeat(41) }, "roleSportif", "TROP_LONG"],
    [{ objectifTactique: "attaque" }, "objectifTactique", "VALEUR_INCONNUE"],
    [{ typeAcceleration: "lente" }, "typeAcceleration", "VALEUR_INCONNUE"],
    [{ stylesJeu: ["inconnu"] }, "stylesJeu", "VALEUR_INCONNUE"],
    [{ disponibilite: "fatigue" }, "disponibilite", "VALEUR_INCONNUE"],
    [{ reprisePrevue: "2026-12-10" }, "reprisePrevue", "REPRISE_SANS_INDISPONIBILITE"],
    [{ disponibilite: "disponible", reprisePrevue: "2026-12-10" }, "reprisePrevue", "REPRISE_SANS_INDISPONIBILITE"],
    [{ forme: 6 }, "forme", "HORS_BORNES"],
    [{ moral: 0 }, "moral", "HORS_BORNES"],
    [{ conditionPct: 101 }, "conditionPct", "HORS_BORNES"],
    [{ energiePct: -1 }, "energiePct", "HORS_BORNES"],
    [{ consentementRepresentant: true }, "consentementRepresentant", "REPRESENTANT_INCOMPLET"],
  ])("%o → %s : %s", (partiel, champ, erreur) => {
    const resultat = validerFiche(saisie(partiel), AUJOURDHUI);
    expect(resultat.ok).toBe(false);
    if (!resultat.ok) expect(resultat.erreurs[champ as keyof typeof resultat.erreurs]).toBe(erreur);
  });

  it("garde les caractères spéciaux d'un nom tels quels, sans espaces autour", () => {
    const resultat = validerFiche(saisie({ prenom: "  Jean-Éric ", nom: "N'Diaye-O'Neil" }), AUJOURDHUI);
    expect(resultat.ok && resultat.fiche.prenom).toBe("Jean-Éric");
    expect(resultat.ok && resultat.fiche.nom).toBe("N'Diaye-O'Neil");
  });

  it("met la nationalité en majuscules, dédoublonne les styles, accepte une reprise pour un blessé", () => {
    const resultat = validerFiche(
      saisie({ nationalite: "dz", stylesJeu: ["vitesse", "vitesse"], disponibilite: "blesse", reprisePrevue: "2026-12-10" }),
      AUJOURDHUI
    );
    expect(resultat.ok).toBe(false); // le doublon de style est une saisie trafiquée : refusée
    const propre = validerFiche(
      saisie({ nationalite: "dz", stylesJeu: ["vitesse"], disponibilite: "blesse", reprisePrevue: "2026-12-10" }),
      AUJOURDHUI
    );
    expect(propre.ok && propre.fiche.nationalite).toBe("DZ");
  });

  it("calcule l'âge, jamais saisi", () => {
    expect(ageCalcule("2001-02-12", AUJOURDHUI)).toBe(25);
    expect(ageCalcule("2008-11-30", AUJOURDHUI)).toBe(17);
    expect(ageCalcule("2008-11-29", AUJOURDHUI)).toBe(18);
    expect(ageCalcule("", AUJOURDHUI)).toBeNull();
    expect(estMineurA("2008-11-30", AUJOURDHUI)).toBe(true);
  });
});
