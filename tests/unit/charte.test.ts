import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { COULEURS } from "@/lib/charte";

/**
 * Critère de la spec : « aucune couleur hors du tableau de DESIGN.md dans le
 * code ; bouton vert = texte noir ; aucun violet ni magenta ».
 */

const JETONS_ATTENDUS = [
  "fond",
  "carte",
  "accent",
  "texte",
  "secondaire",
  "cyan",
  "incertain",
  "erreur",
] as const;

const CODES_DE_LA_CHARTE = new Set(Object.values(COULEURS).map((code) => code.toLowerCase()));

function fichiersSous(dossier: string, extensions: string[]): string[] {
  const trouves: string[] = [];
  for (const entree of readdirSync(dossier)) {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) {
      trouves.push(...fichiersSous(chemin, extensions));
    } else if (extensions.some((extension) => entree.endsWith(extension))) {
      trouves.push(chemin);
    }
  }
  return trouves;
}

const SOURCES = fichiersSous(join(process.cwd(), "src"), [".ts", ".tsx", ".css"]).filter(
  (chemin) =>
    !chemin.endsWith(join("lib", "charte.ts")) &&
    // D107 : le dessin d'un iPhone 15 Pro et de Safari (titane, verre noir,
    // bleu de Safari) autour de l'application, outil de développement, 404 en
    // production. L'application, elle, reste dans la charte.
    !chemin.endsWith(join("app", "apercu-iphone", "route.ts"))
);

describe("charte graphique (D4)", () => {
  it("définit les huit jetons attendus, aux codes exacts de DESIGN.md", () => {
    expect(Object.keys(COULEURS).sort()).toEqual([...JETONS_ATTENDUS].sort());
    expect(COULEURS.fond).toBe("#050A09");
    expect(COULEURS.carte).toBe("#0F1A17");
    expect(COULEURS.accent).toBe("#5AF502");
    expect(COULEURS.texte).toBe("#F2F7F5");
    expect(COULEURS.secondaire).toBe("#8A9A95");
    expect(COULEURS.cyan).toBe("#20DDE8");
    expect(COULEURS.incertain).toBe("#FFB020");
    expect(COULEURS.erreur).toBe("#FF4D4F");
  });

  it("expose les huit jetons à Tailwind, et remplace la palette par défaut", () => {
    const configuration = readFileSync(join(process.cwd(), "tailwind.config.ts"), "utf8");
    // Les codes viennent de src/lib/charte.ts : une seule source de vérité.
    expect(configuration).toContain("COULEURS");
    // `colors` hors de `extend` : la palette livrée par Tailwind est remplacée (D17),
    // donc `bg-purple-500` n'existe pas. Le test de classes ci-dessous le suppose.
    const avantExtend = configuration.slice(0, configuration.indexOf("extend:"));
    expect(avantExtend).toContain("colors:");

    // Et la feuille de style charge bien cette configuration.
    const styles = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    expect(styles).toContain('@config "../../tailwind.config.ts"');
  });

  it("les polices de la charte sont déclarées : Montserrat titres, Inter texte", () => {
    const miseEnPage = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(miseEnPage).toContain("Montserrat");
    expect(miseEnPage).toContain('weight: "900"');
    expect(miseEnPage).toContain('style: "italic"');
    expect(miseEnPage).toContain("Inter");

    const styles = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    // Titres en MAJUSCULES et chiffres tabulaires pour les mesures (DESIGN.md).
    expect(styles).toContain("text-transform: uppercase");
    expect(styles).toContain("font-variant-numeric: tabular-nums");
  });

  it("n'écrit aucune couleur hors charte dans le code", () => {
    const hors: string[] = [];
    for (const chemin of SOURCES) {
      const contenu = readFileSync(chemin, "utf8");
      for (const trouvaille of contenu.matchAll(/#[0-9a-fA-F]{3,8}\b/gu)) {
        const code = trouvaille[0].toLowerCase();
        if (!CODES_DE_LA_CHARTE.has(code)) hors.push(`${chemin} : ${trouvaille[0]}`);
      }
    }
    expect(hors).toEqual([]);
  });

  it("n'utilise aucune classe de couleur hors charte (ni violet, ni magenta)", () => {
    const interdites =
      /\b(?:bg|text|border|from|to|via|ring|fill|stroke|decoration|outline|shadow)-(?:purple|violet|fuchsia|pink|magenta|rose|indigo|red|green|blue|yellow|orange|amber|lime|emerald|teal|sky|slate|gray|grey|zinc|neutral|stone)\b/u;
    const fautifs = SOURCES.filter((chemin) => interdites.test(readFileSync(chemin, "utf8")));
    expect(fautifs).toEqual([]);
  });

  it("garde le texte des boutons verts en noir (classe bouton-principal)", () => {
    const styles = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
    const bloc = styles.slice(styles.indexOf(".bouton-principal"));
    const corps = bloc.slice(0, bloc.indexOf("}"));
    expect(corps).toContain("bg-accent");
    expect(corps).toContain("text-fond");
  });
});
