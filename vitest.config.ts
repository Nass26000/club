import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    setupFiles: ["tests/configuration.ts"],
    projects: [
      {
        resolve: {
          alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
        },
        test: {
          name: "unitaires",
          environment: "node",
          include: ["tests/unit/**/*.test.ts"],
          setupFiles: ["tests/configuration.ts"],
          // Du calcul pur : une seconde est déjà beaucoup.
          testTimeout: 10_000,
        },
      },
      {
        resolve: {
          alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
        },
        test: {
          name: "permissions",
          environment: "node",
          include: ["tests/rls/**/*.test.ts"],
          setupFiles: ["tests/configuration.ts"],
          /*
           * Ces tests créent de VRAIS comptes sur le projet Supabase « dev »,
           * et Supabase limite les inscriptions par tranche de temps. Quand la
           * limite est atteinte, `creerCompte` attend 30 s, puis 60, puis 90.
           *
           * Avec une limite de 30 s par test, la suite devenait rouge au hasard
           * — et une suite rouge au hasard, on finit par ne plus la lire. La
           * limite atteinte est une condition d'infrastructure passagère, pas
           * un résultat de test : on laisse le temps d'attendre.
           */
          testTimeout: 300_000,
          // Un fichier à la fois : ensemble, ils dépassaient la limite
          // d'inscriptions de Supabase et échouaient au hasard (D111).
          fileParallelism: false,
          hookTimeout: 600_000,
        },
      },
    ],
  },
});
