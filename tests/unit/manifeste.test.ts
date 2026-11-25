import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { COULEURS } from "@/lib/charte";
import manifest from "@/app/manifest";
import { textes } from "@/textes/fr";

/**
 * Manifeste et icônes de l'application installée sur l'écran d'accueil (E01).
 * Fond `#050A09`, nom CLUB XI, aucun logo de ligue ou de club tiers.
 */
describe("manifeste de l'application", () => {
  const manifeste = manifest();

  it("porte le nom CLUB XI", () => {
    expect(manifeste.name).toBe(textes.application.nom);
    expect(manifeste.short_name).toBe(textes.application.nom);
    expect(manifeste.lang).toBe("fr");
  });

  it("utilise le noir profond de la charte en fond et en couleur de thème", () => {
    expect(manifeste.background_color).toBe(COULEURS.fond);
    expect(manifeste.background_color).toBe("#050A09");
    expect(manifeste.theme_color).toBe(COULEURS.fond);
  });

  it("s'ouvre comme une application, sur l'accueil", () => {
    expect(manifeste.display).toBe("standalone");
    expect(manifeste.start_url).toBe("/accueil");
  });

  it("déclare des icônes qui existent vraiment", () => {
    const icones = manifeste.icons ?? [];
    expect(icones.length).toBeGreaterThanOrEqual(2);

    for (const icone of icones) {
      const chemin = join(process.cwd(), "public", icone.src);
      expect(existsSync(chemin), `icône absente : ${icone.src}`).toBe(true);
      // En-tête PNG : les huit premiers octets.
      const entete = readFileSync(chemin).subarray(0, 8);
      expect([...entete]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    }

    expect(icones.map((icone) => icone.sizes)).toContain("192x192");
    expect(icones.map((icone) => icone.sizes)).toContain("512x512");
    expect(icones.some((icone) => icone.purpose === "maskable")).toBe(true);
  });

  it("fournit l'icône que l'iPhone pose sur l'écran d'accueil", () => {
    expect(existsSync(join(process.cwd(), "src/app/apple-icon.png"))).toBe(true);
    expect(existsSync(join(process.cwd(), "src/app/icon.png"))).toBe(true);
  });
});
