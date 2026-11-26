import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/rls/**/*.test.ts"],
    setupFiles: ["tests/configuration.ts"],
    // Les tests de permissions créent de vrais comptes et peuvent attendre
    // que la limite d'inscriptions de Supabase se relâche.
    testTimeout: 30_000,
    hookTimeout: 600_000,
  },
});
