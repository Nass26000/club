import { describe, expect, it } from "vitest";

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import config from "../../next.config";
import {
  destinationDuSupporter,
  destinationSure,
  estDestinationSupporter,
} from "@/lib/club/destination";

/** Une seule page de connexion (D102), et les pages de pur renvoi remplacées par `next.config.ts`. */

const RACINE = process.cwd();

function pages(dossier: string): string[] {
  const trouvees: string[] = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) trouvees.push(...pages(chemin));
    else if (nom === "page.tsx") trouvees.push(relative(RACINE, chemin).split(sep).join("/"));
  }
  return trouvees;
}

describe("une seule page de connexion (D102)", () => {
  it("seule src/app/connexion/page.tsx est une page de connexion", () => {
    const connexions = pages(join(RACINE, "src", "app")).filter((page) => page.includes("connexion"));
    expect(connexions).toEqual(["src/app/connexion/page.tsx"]);
    expect(existsSync(join(RACINE, "src", "app", "supporter", "connexion"))).toBe(false);
  });

  it("les pages de pur renvoi sont parties", () => {
    expect(existsSync(join(RACINE, "src", "app", "evaluations", "page.tsx"))).toBe(false);
    expect(existsSync(join(RACINE, "src", "app", "evaluations", "nouvelle"))).toBe(false);
    expect(existsSync(join(RACINE, "src", "app", "page.tsx"))).toBe(false);
  });

  it("next.config.ts renvoie les anciennes adresses, sans les figer dans le navigateur", async () => {
    const renvois = (await config.redirects?.()) ?? [];
    const vers = Object.fromEntries(renvois.map((renvoi) => [renvoi.source, renvoi.destination]));
    expect(vers["/supporter/connexion"]).toBe("/connexion?espace=supporter");
    expect(vers["/evaluations"]).toBe("/evaluations/tests");
    expect(vers["/evaluations/nouvelle"]).toBe("/evaluations/tests");
    expect(vers["/"]).toBe("/accueil");
    for (const renvoi of renvois) expect("permanent" in renvoi && renvoi.permanent).toBe(false);
  });

  it("le formulaire choisit club ou supporter par un état, plus par une prop", () => {
    const code = readFileSync(join(RACINE, "src", "components", "FormulaireAuthentification.tsx"), "utf8");
    expect(code).toContain("supporterParDefaut");
    expect(code).not.toMatch(/espaceSupporter\??:\s*boolean/u);
    expect(code).toContain('data-test={`choix-${valeur}`}');
    expect(code).toContain('rpc("devenir_supporter"');
  });

  it("la page de connexion montre « compte supprimé » et ne pointe plus vers l'ancienne page", () => {
    const code = readFileSync(join(RACINE, "src", "app", "connexion", "page.tsx"), "utf8");
    expect(code).toContain('data-test="compte-supprime"');
    expect(code).not.toContain("/supporter/connexion");
    expect(code).not.toContain("lien-supporter");
  });
});

describe("« Je suis supporter » choisi d'avance (D102)", () => {
  it("reconnaît une destination de l'espace supporter ou des Shorts", () => {
    expect(estDestinationSupporter("/supporter")).toBe(true);
    expect(estDestinationSupporter("/supporter/choisir")).toBe(true);
    expect(estDestinationSupporter("/supporter?onglet=actus")).toBe(true);
    expect(estDestinationSupporter("/shorts")).toBe(true);
    expect(estDestinationSupporter("/shorts?fil=tous")).toBe(true);
  });

  it("refuse le reste, et toute adresse qui sortirait de l'application", () => {
    expect(estDestinationSupporter(undefined)).toBe(false);
    expect(estDestinationSupporter(null)).toBe(false);
    expect(estDestinationSupporter("/accueil")).toBe(false);
    expect(estDestinationSupporter("/supporterX")).toBe(false);
    expect(estDestinationSupporter("/shortsxyz")).toBe(false);
    expect(estDestinationSupporter("//autre-site.fr/supporter")).toBe(false);
    expect(estDestinationSupporter("/\\autre-site.fr/supporter")).toBe(false);
  });

  it("garde le même filtre que la destination après connexion", () => {
    expect(destinationSure("https://autre-site.fr")).toBe("/accueil");
    expect(destinationDuSupporter("/supporter", "/supporter/choisir")).toBe("/supporter");
    expect(destinationDuSupporter("/accueil", "/supporter/choisir")).toBe("/supporter/choisir");
  });
});
