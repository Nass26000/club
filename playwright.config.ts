import { defineConfig, devices } from "@playwright/test";
import { config as chargerEnv } from "dotenv";

chargerEnv({ path: ".env.local", quiet: true });

const ADRESSE = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 60_000,
  // Le serveur de développement fabrique chaque page à sa première visite : 7,4 s
  // mesurées pour la saisie d'un atelier. 5 s (la valeur d'office) ne suffisent pas.
  expect: { timeout: 15_000 },
  use: {
    baseURL: ADRESSE,
    testIdAttribute: "data-test",
    trace: "retain-on-failure",
  },
  projects: [
    // Téléphone d'abord : le parcours est joué à la taille d'un iPhone.
    { name: "telephone", use: { ...devices["iPhone 13"], browserName: "chromium" } },
  ],
  webServer: {
    command: "npm run dev -- --port 3100",
    url: ADRESSE,
    reuseExistingServer: !process.env.CI,
    // Les parcours testent l'application elle-même, sans le cadre d'iPhone (D107).
    env: { APERCU_IPHONE: "non" },
    timeout: 180_000,
  },
});
