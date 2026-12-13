import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { COULEURS } from "@/lib/charte";

/**
 * Le design system (D113, qui remplace la palette de D4) : aucune couleur hors
 * du tableau de DESIGN.md dans le code ; bouton vert = texte noir ; le violet et
 * le magenta existent, mais seulement par leurs jetons.
 */

const JETONS_ATTENDUS = [
  "fond",
  "carte",
  "accent",
  "texte",
  "secondaire",
  "cyan",
  "turquoise",
  "violet",
  "magenta",
  "incertain",
  "erreur",
] as const;

/** Toutes les feuilles du design system, dans l'ordre où `globals.css` les charge. */
const ENTREE = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");
const FEUILLES = [...ENTREE.matchAll(/@import "\.\/(design\/[a-z]+\.css)";/gu)].map((m) => m[1] ?? "");
const STYLES = FEUILLES.map((feuille) =>
  readFileSync(join(process.cwd(), "src/app", feuille), "utf8")
).join("\n");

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
    // bleu de Safari) autour de l'application. L'application, elle, reste
    // dans la charte.
    !chemin.endsWith(join("app", "apercu-iphone", "route.ts"))
);

describe("charte graphique (D113)", () => {
  it("définit les onze jetons attendus, aux codes exacts de DESIGN.md", () => {
    expect(Object.keys(COULEURS).sort()).toEqual([...JETONS_ATTENDUS].sort());
    expect(COULEURS.fond).toBe("#030B10");
    expect(COULEURS.carte).toBe("#0B1920");
    expect(COULEURS.accent).toBe("#5AF502");
    expect(COULEURS.texte).toBe("#F4F8FA");
    expect(COULEURS.secondaire).toBe("#9DABB5");
    expect(COULEURS.cyan).toBe("#20DDE8");
    expect(COULEURS.turquoise).toBe("#14D9BC");
    expect(COULEURS.violet).toBe("#B884FF");
    expect(COULEURS.magenta).toBe("#E24DFF");
    expect(COULEURS.incertain).toBe("#FFB020");
    expect(COULEURS.erreur).toBe("#FF4D4F");
  });

  it("expose les jetons à Tailwind, et remplace la palette par défaut", () => {
    const configuration = readFileSync(join(process.cwd(), "tailwind.config.ts"), "utf8");
    // Les codes viennent de src/lib/charte.ts : une seule source de vérité.
    expect(configuration).toContain("COULEURS");
    // `colors` hors de `extend` : la palette livrée par Tailwind est remplacée (D17),
    // donc `bg-purple-500` n'existe pas. Le test de classes ci-dessous le suppose.
    const avantExtend = configuration.slice(0, configuration.indexOf("extend:"));
    expect(avantExtend).toContain("colors:");

    // Et la feuille de style charge bien cette configuration.
    expect(ENTREE).toContain('@config "../../tailwind.config.ts"');
  });

  it("les polices sont déclarées : Montserrat pour le logo, Inter pour l'interface", () => {
    const miseEnPage = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(miseEnPage).toContain("Montserrat");
    expect(miseEnPage).toContain('weight: "900"');
    expect(miseEnPage).toContain('style: "italic"');
    expect(miseEnPage).toContain("Inter");

    // Chiffres tabulaires pour les mesures (DESIGN.md).
    expect(STYLES).toContain("font-variant-numeric: tabular-nums");
  });

  it("assemble tout le design system, et `globals.css` ne contient aucune règle", () => {
    const presentes = readdirSync(join(process.cwd(), "src/app/design")).filter((f) => f.endsWith(".css"));
    expect([...FEUILLES].sort()).toEqual(presentes.map((f) => `design/${f}`).sort());
    expect(ENTREE.replace(/\/\*[\s\S]*?\*\//gu, "")).not.toContain("{");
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

  it("n'utilise aucune classe de couleur hors charte (la palette de Tailwind)", () => {
    const interdites =
      /\b(?:bg|text|border|from|to|via|ring|fill|stroke|decoration|outline|shadow)-(?:purple|fuchsia|pink|rose|indigo|red|green|blue|yellow|orange|amber|lime|emerald|teal|sky|slate|gray|grey|zinc|neutral|stone)\b|-(?:violet|magenta|turquoise)-\d/u;
    const fautifs = SOURCES.filter((chemin) => interdites.test(readFileSync(chemin, "utf8")));
    expect(fautifs).toEqual([]);
  });

  it("garde le texte des boutons verts en noir (classe bouton-principal)", () => {
    const bloc = STYLES.slice(STYLES.indexOf(".bouton-principal {"));
    const corps = bloc.slice(0, bloc.indexOf("}"));
    expect(corps).toContain("bg-accent");
    expect(corps).toContain("text-fond");
  });
});
