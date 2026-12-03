import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { PASSES_AFFICHES, separerEntrainements } from "@/lib/evenements/entrainements";
import type { Evenement } from "@/lib/evenements/types";

/**
 * D74 : Présence, Bibliothèque de tests et « Changer de club ou de rôle » ont
 * été retirés de l'application. Ce garde-fou empêche qu'ils reviennent par
 * petits bouts (un lien oublié, une convocation, un texte).
 */

const RACINE = join(import.meta.dirname, "..", "..");

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : /\.(tsx?|css)$/.test(chemin) ? [chemin] : [];
  });
}

const INTERDITS = [
  /convoc/iu,
  /whatsapp/iu,
  /pointage/iu,
  /["'`]\/contexte/u,
  /\/protocoles/u,
  /\/presence\b/u,
  /taux de présence|série de présence|seuil de sélection/iu,
  /biblioth[eè]que de tests/iu,
];

describe("D74 : plus de présence, de bibliothèque ni de changement de rôle", () => {
  it("les écrans supprimés n'existent plus", () => {
    for (const dossier of ["presence", "protocoles", "contexte"]) {
      expect(existsSync(join(RACINE, "src", "app", dossier)), dossier).toBe(false);
    }
    expect(existsSync(join(RACINE, "src", "app", "entrainement", "page.tsx"))).toBe(true);
    expect(existsSync(join(RACINE, "src", "app", "evaluations", "tests", "page.tsx"))).toBe(true);
  });

  it("le code n'en parle plus, sauf pour dire qu'ils sont retirés (D74)", () => {
    const traces: string[] = [];
    for (const chemin of fichiers(join(RACINE, "src"))) {
      readFileSync(chemin, "utf8")
        .split("\n")
        .forEach((ligne, index) => {
          if (ligne.includes("D74")) return;
          if (INTERDITS.some((motif) => motif.test(ligne))) {
            traces.push(`${chemin.slice(RACINE.length + 1)}:${index + 1} ${ligne.trim()}`);
          }
        });
    }
    expect(traces).toEqual([]);
  });
});

function evenement(partiel: Partial<Evenement> & { id: string; date: string }): Evenement {
  return {
    clubId: "c",
    equipeId: "e",
    equipeNom: "Seniors",
    type: "seance",
    heure: null,
    lieu: null,
    objectif: null,
    bilan: null,
    adversaire: null,
    competition: null,
    domicile: null,
    scorePour: null,
    scoreContre: null,
    annuleLe: null,
    ...partiel,
  };
}

describe("écran Entraînement : à venir et passés", () => {
  const aujourdhui = "2027-03-10";

  it("le jour même est à venir ; la veille est passée", () => {
    const { aVenir, passes } = separerEntrainements(
      [evenement({ id: "veille", date: "2027-03-09" }), evenement({ id: "jour", date: "2027-03-10", heure: "23:00" })],
      aujourdhui
    );
    expect(aVenir.map((e) => e.id)).toEqual(["jour"]);
    expect(passes.map((e) => e.id)).toEqual(["veille"]);
  });

  it("à venir du plus proche au plus lointain, passés du plus récent au plus ancien", () => {
    const liste = [
      evenement({ id: "p-ancien", date: "2027-02-01" }),
      evenement({ id: "v-loin", date: "2027-04-01" }),
      evenement({ id: "p-recent", date: "2027-03-08", heure: "19:00" }),
      evenement({ id: "v-pres-soir", date: "2027-03-11", heure: "20:00" }),
      evenement({ id: "v-pres-matin", date: "2027-03-11", heure: "09:00" }),
    ];
    const { aVenir, passes } = separerEntrainements(liste, aujourdhui);
    expect(aVenir.map((e) => e.id)).toEqual(["v-pres-matin", "v-pres-soir", "v-loin"]);
    expect(passes.map((e) => e.id)).toEqual(["p-recent", "p-ancien"]);
  });

  it("ne garde que les entraînements ; un annulé reste à sa place", () => {
    const { aVenir } = separerEntrainements(
      [
        evenement({ id: "match", date: "2027-03-12", type: "match" }),
        evenement({ id: "annule", date: "2027-03-12", annuleLe: "2027-03-05T10:00:00Z" }),
      ],
      aujourdhui
    );
    expect(aVenir.map((e) => e.id)).toEqual(["annule"]);
  });

  it("limite les passés aux plus récents et dit combien sont masqués", () => {
    const liste = Array.from({ length: PASSES_AFFICHES + 3 }, (_, i) =>
      evenement({ id: `p${i}`, date: `2026-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}` })
    );
    const { passes, passesMasques } = separerEntrainements(liste, aujourdhui);
    expect(passes).toHaveLength(PASSES_AFFICHES);
    expect(passesMasques).toBe(3);
  });
});

describe("le mot « Séance » n'apparaît plus à l'écran (D74)", () => {
  it("aucun texte de l'interface ne le contient", () => {
    const textes = readFileSync(join(RACINE, "src", "textes", "fr.ts"), "utf8");
    const lignes = textes.split("\n").filter((ligne) => /séance/iu.test(ligne) && !ligne.trim().startsWith("//"));
    expect(lignes).toEqual([]);
  });
});
