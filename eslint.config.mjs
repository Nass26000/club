import vitalesWeb from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

import clubxi from "./outils/eslint/pas-de-texte-en-dur.mjs";

const configuration = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "next-env.d.ts",
    ],
  },
  ...vitalesWeb,
  ...typescript,
  {
    // Règle L1 : aucun texte d'interface écrit en dur dans un composant.
    name: "clubxi/regle-l1",
    files: ["src/**/*.tsx"],
    plugins: { clubxi },
    rules: { "clubxi/pas-de-texte-en-dur": "error" },
  },
];

export default configuration;
