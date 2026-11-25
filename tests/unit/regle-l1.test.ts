import { join } from "node:path";

import parserTypeScript from "@typescript-eslint/parser";
import { ESLint, RuleTester } from "eslint";
import { describe, expect, it } from "vitest";

import greffon from "../../outils/eslint/pas-de-texte-en-dur.mjs";

/**
 * Règle L1 (CLAUDE.md) : aucun texte français écrit en dur dans un composant.
 *
 * Deux niveaux de vérification :
 *  1. la règle elle-même, cas par cas (rapide) ;
 *  2. la règle telle qu'elle est branchée dans le projet : on lance le VRAI eslint
 *     avec la VRAIE configuration, pour prouver que `npm run lint` échouerait.
 */

const regle = greffon.rules["pas-de-texte-en-dur"];

const banc = new RuleTester({
  languageOptions: {
    parser: parserTypeScript,
    parserOptions: {
      ecmaFeatures: { jsx: true },
      ecmaVersion: "latest",
      sourceType: "module",
    },
  },
});

describe("règle L1 : la règle elle-même", () => {
  it("accepte les composants qui lisent leurs textes, refuse ceux qui les écrivent", () => {
    banc.run("pas-de-texte-en-dur", regle, {
      valid: [
        // Texte lu dans src/textes/fr.ts : la bonne façon de faire.
        { code: "const A = () => <p>{textes.connexion.titre}</p>;" },
        { code: "const A = () => <button aria-label={textes.labo.imageSuivante}>◀</button>;" },
        // Ponctuation, symboles et nombres seuls : ce n'est pas du texte.
        { code: "const A = () => <p> : </p>;" },
        { code: "const A = () => <p>240</p>;" },
        { code: "const A = () => <p>· ± ▶</p>;" },
        // Attributs techniques : ils ne s'affichent pas.
        { code: 'const A = () => <div className="panneau mt-4" />;' },
        { code: 'const A = () => <a href="/labo/video">{textes.accueil.lienLaboVideo}</a>;' },
        { code: 'const A = () => <input type="email" autoComplete="email" />;' },
        // Une variable qui contient le texte reste permise.
        { code: "const A = ({ nom }: { nom: string }) => <p>{nom}</p>;" },
      ],
      invalid: [
        {
          code: "const A = () => <p>Se connecter</p>;",
          errors: [{ messageId: "texteEnDur" }],
        },
        {
          code: 'const A = () => <p>{"Mot de passe oublié"}</p>;',
          errors: [{ messageId: "texteEnDur" }],
        },
        {
          code: "const A = () => <p>{`Temps de vol`}</p>;",
          errors: [{ messageId: "texteEnDur" }],
        },
        {
          code: 'const A = () => <input placeholder="Adresse e-mail" />;',
          errors: [{ messageId: "attributEnDur" }],
        },
        {
          code: 'const A = () => <img src="/x.png" alt="Un joueur qui saute" />;',
          errors: [{ messageId: "attributEnDur" }],
        },
        {
          code: 'const A = () => <button title="Image suivante">▶</button>;',
          errors: [{ messageId: "attributEnDur" }],
        },
        {
          code: "const A = () => <div><span>Décollage</span><span>Atterrissage</span></div>;",
          errors: [{ messageId: "texteEnDur" }, { messageId: "texteEnDur" }],
        },
      ],
    });

    // `RuleTester.run` lève à la première différence : arriver ici suffit.
    expect(true).toBe(true);
  });
});

describe("règle L1 : branchée dans le projet", () => {
  it("fait échouer `npm run lint` sur un texte en dur dans src/", async () => {
    const eslint = new ESLint({ cwd: process.cwd() });
    const resultats = await eslint.lintText(
      `export function Essai() {
           return <p>Se connecter</p>;
         }`,
      { filePath: join(process.cwd(), "src/components/ExempleDeTest.tsx") }
    );

    const messages = resultats.flatMap((resultat) => resultat.messages);
    const erreurs = messages.filter((message) => message.severity === 2);

    expect(erreurs.length).toBeGreaterThan(0);
    expect(messages.map((message) => message.ruleId)).toContain("clubxi/pas-de-texte-en-dur");
  }, 180_000);

  it("laisse passer un composant qui lit ses textes dans src/textes/fr.ts", async () => {
    const eslint = new ESLint({ cwd: process.cwd() });
    const resultats = await eslint.lintText(
      `import { textes } from "@/textes/fr";

         export function Essai() {
           return <p>{textes.connexion.boutonConnexion}</p>;
         }`,
      { filePath: join(process.cwd(), "src/components/ExempleDeTest.tsx") }
    );

    const erreurs = resultats
      .flatMap((resultat) => resultat.messages)
      .filter((message) => message.severity === 2);

    expect(erreurs).toEqual([]);
  }, 180_000);
});
