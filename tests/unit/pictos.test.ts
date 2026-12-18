import type { IconProps } from "@phosphor-icons/react";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as Phosphor from "@phosphor-icons/react/ssr";
import { describe, expect, it } from "vitest";

import { DESSINS } from "@/components/pictos-dessins";
import * as Pictos from "@/components/Pictos";

/**
 * Les icônes allégées (3 épaisseurs au lieu de 6) dessinent EXACTEMENT ce que
 * dessinait Phosphor : même `<svg>`, mêmes tracés, pour chaque icône et chaque
 * épaisseur de l'application.
 */
const POIDS = ["regular", "bold", "fill"] as const;

describe("les icônes allégées (Pictos)", () => {
  const noms = Object.keys(DESSINS) as (keyof typeof DESSINS)[];

  it("couvrent au moins une centaine d'icônes, chacune dans ses trois épaisseurs", () => {
    expect(noms.length).toBeGreaterThan(100);
    for (const nom of noms) for (const poids of POIDS) expect(DESSINS[nom][poids].length).toBeGreaterThan(0);
  });

  it("dessinent le même SVG que Phosphor, épaisseur par épaisseur", () => {
    const bibliotheque = Phosphor as unknown as Record<string, ComponentType<IconProps> | undefined>;
    for (const nom of noms) {
      const original = bibliotheque[`${nom}Icon`];
      expect(original, nom).toBeDefined();
      if (original === undefined) continue;
      for (const poids of POIDS) {
        const attendu = renderToStaticMarkup(createElement(original, { weight: poids, className: "size-6" }));
        // Les tracés gardés sont exactement ceux que Phosphor dessine, dans le même ordre.
        const traces = DESSINS[nom][poids].map((d) => `<path d="${d}"></path>`).join("");
        expect(attendu, `${nom} ${poids}`).toContain(traces);
      }
    }
  });

  it("gardent le rendu de Phosphor : taille, couleur, grille, retournement, titre", () => {
    const attendu = renderToStaticMarkup(
      createElement(Phosphor.ArrowLeftIcon, { weight: "fill", size: 20, mirrored: true, alt: "Retour", className: "a" })
    );
    const obtenu = renderToStaticMarkup(
      createElement(Pictos.ArrowLeft, { weight: "fill", size: 20, mirrored: true, alt: "Retour", className: "a" })
    );
    expect(obtenu).toBe(attendu);
    // Sans épaisseur : `regular`, et `bold` pour les petites tailles (D90).
    expect(renderToStaticMarkup(createElement(Pictos.ArrowLeft, { className: "size-6" }))).toBe(
      renderToStaticMarkup(createElement(Phosphor.ArrowLeftIcon, { weight: "regular", className: "size-6" }))
    );
    expect(renderToStaticMarkup(createElement(Pictos.ArrowLeft, { className: "size-4" }))).toBe(
      renderToStaticMarkup(createElement(Phosphor.ArrowLeftIcon, { weight: "bold", className: "size-4" }))
    );
  });
});
