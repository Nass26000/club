import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Sur un ordinateur, l'application s'affiche dans un faux téléphone de 390 px
 * (D64) alors que la fenêtre est large : « md: », « lg: », « xl: » y
 * déclencheraient une mise en page large dans un écran étroit (colonnes
 * écrasées, texte sur les icônes). On écrit « large: » à la place (D73).
 */
function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : /\.(tsx?|css)$/.test(chemin) ? [chemin] : [];
  });
}

describe("mise en page dans le faux téléphone (D73)", () => {
  it("aucune classe sm:, md:, lg:, xl: ou 2xl: dans le code ni dans les styles", () => {
    const fautifs = fichiers(join(import.meta.dirname, "..", "..", "src")).filter((chemin) =>
      /["'`\s](sm|md|lg|xl|2xl):[a-z-]/.test(readFileSync(chemin, "utf8"))
    );
    expect(fautifs).toEqual([]);
  });
});
