import type { Config } from "tailwindcss";

import { COULEURS } from "./src/lib/charte";

/**
 * Jetons de la charte CLUB XI (docs/DESIGN.md, décision D4).
 * Les codes viennent de `src/lib/charte.ts` : une seule source de vérité.
 *
 * `colors` remplace la palette par défaut de Tailwind au lieu de l'étendre :
 * les classes hors charte (`bg-purple-500`, `text-pink-400`…) n'existent donc
 * tout simplement pas. Le violet et le magenta sont impossibles à écrire.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      ...COULEURS,
    },
    extend: {
      fontFamily: {
        titre: ["var(--police-titre)", "sans-serif"],
        texte: ["var(--police-texte)", "sans-serif"],
      },
    },
  },
};

export default config;
