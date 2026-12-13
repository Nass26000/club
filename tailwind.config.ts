import type { Config } from "tailwindcss";

import { COULEURS } from "./src/lib/charte";

/**
 * Jetons du design system CLUB XI (docs/DESIGN.md, décision D113).
 * Les codes viennent de `src/lib/charte.ts` : une seule source de vérité.
 *
 * `colors` remplace la palette par défaut de Tailwind au lieu de l'étendre :
 * les classes hors charte (`bg-purple-500`, `text-pink-400`…) n'existent donc
 * tout simplement pas.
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
        titre: ["var(--police-interface)"],
        texte: ["var(--police-interface)"],
      },
    },
  },
};

export default config;
