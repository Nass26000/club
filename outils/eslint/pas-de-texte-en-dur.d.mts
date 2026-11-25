import type { Rule } from "eslint";

/** Greffon ESLint « clubxi » : la règle L1 (aucun texte en dur dans un composant). */
declare const greffon: {
  meta: { name: string };
  rules: { "pas-de-texte-en-dur": Rule.RuleModule };
};

export default greffon;
