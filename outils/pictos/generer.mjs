/**
 * Génère `src/components/pictos-dessins.ts` : les dessins des icônes Phosphor
 * (licence MIT) qu'utilise `src/components/Pictos.tsx`, dans les SEULES
 * épaisseurs de l'application (`regular`, `bold`, `fill`, D90).
 *
 * Pourquoi : chaque icône de la bibliothèque embarque ses 6 épaisseurs, et les
 * 118 icônes partaient vers le téléphone sur chaque page (76 Ko compressés).
 * Les tracés sont recopiés tels quels : le dessin affiché ne change pas.
 *
 * À relancer après avoir ajouté une icône dans Pictos.tsx :
 *   npm run pictos
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const pictos = readFileSync(join(racine, "src/components/Pictos.tsx"), "utf8");
// Les icônes demandées : chaque `DESSINS.Nom` de Pictos.tsx, Nom étant le nom Phosphor.
const noms = [...new Set([...pictos.matchAll(/DESSINS\.(\w+)/gu)].map((m) => m[1]))].sort();
if (noms.length === 0) throw new Error("Aucune icône DESSINS.Nom trouvée dans Pictos.tsx");

const POIDS = ["regular", "bold", "fill"];
const require = createRequire(join(racine, "package.json"));
const dossier = join(dirname(require.resolve("@phosphor-icons/react/package.json")), "dist", "defs");

/** Un faux React : `createElement` rend un objet, `Fragment` un marqueur. */
const Fragment = Symbol("Fragment");
const fauxReact = {
  Fragment,
  createElement: (type, props, ...enfants) => ({ type, props: props ?? {}, enfants: enfants.flat() }),
};

function aplatir(noeud) {
  if (noeud === null || noeud === undefined || noeud === false) return [];
  if (noeud.type === Fragment) return noeud.enfants.flatMap(aplatir);
  if (typeof noeud.type !== "string") throw new Error(`élément inattendu : ${String(noeud.type)}`);
  if (noeud.enfants.length > 0) throw new Error(`élément ${noeud.type} avec des enfants`);
  // Tous les dessins utilisés ne sont faits que de tracés `<path d="…">` : si un
  // jour une icône apporte autre chose, on s'arrête plutôt que de mal la dessiner.
  const cles = Object.keys(noeud.props);
  if (noeud.type !== "path" || cles.length !== 1 || cles[0] !== "d") {
    throw new Error(`forme non prise en charge : <${noeud.type} ${cles.join(" ")}>`);
  }
  return [noeud.props.d];
}

const sortie = {};
for (const nom of noms) {
  const source = readFileSync(join(dossier, `${nom}.es.js`), "utf8")
    .replace(/^import \* as (\w+) from "react";/mu, "const $1 = globalThis.__fauxReact;")
    .replace(/export \{\s*(\w+) as default\s*\};?/mu, "export default $1;");
  globalThis.__fauxReact = fauxReact;
  const charge = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
  const poids = charge.default;
  sortie[nom] = Object.fromEntries(POIDS.map((p) => [p, aplatir(poids.get(p))]));
}

const lignes = Object.entries(sortie).map(([nom, poids]) => `  ${nom}: ${JSON.stringify(poids)},`);
const fichier = `/**
 * FICHIER GÉNÉRÉ par \`outils/pictos/generer.mjs\` (npm run pictos) : ne pas modifier à la main.
 *
 * Les tracés des icônes Phosphor (https://phosphoricons.com, licence MIT,
 * © Phosphor Icons) utilisées par \`Pictos.tsx\`, dans les trois épaisseurs de
 * l'application seulement (D90). Chaque épaisseur : la liste des tracés \`<path d>\`.
 */
export type Trace = readonly string[];
export type Dessin = { readonly regular: Trace; readonly bold: Trace; readonly fill: Trace };

export const DESSINS = {
${lignes.join("\n")}
} as const satisfies Record<string, Dessin>;
`;
writeFileSync(join(racine, "src/components/pictos-dessins.ts"), fichier);
console.log(`${noms.length} icônes écrites dans src/components/pictos-dessins.ts`);
