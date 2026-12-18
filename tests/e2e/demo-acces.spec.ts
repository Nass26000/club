import { expect, test } from "@playwright/test";

/**
 * L'accès rapide de démonstration (D105) : les 4 boutons ouvrent le bon espace.
 *
 * Sauté sans l'interrupteur (`DEMO_LOGIN_ENABLED=true`) ou sans les comptes
 * (`npm run demo:preparer`, qui demande `DEMO_MOT_DE_PASSE`). Le mot de passe
 * n'est jamais lu ici : le serveur le prend dans ses propres variables.
 */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";
const COMPTES_PRETS = (process.env.DEMO_MOT_DE_PASSE ?? "").length >= 16;

test.describe("accès rapide de démonstration (D105)", () => {
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint (DEMO_LOGIN_ENABLED)");
  test.skip(!COMPTES_PRETS, "comptes de démo absents : lancer npm run demo:preparer");

  const PROFILS = [
    { profil: "admin", arrivee: /\/accueil$/u },
    { profil: "coach", arrivee: /\/accueil$/u },
    { profil: "joueur", arrivee: /\/evolution\?onglet=profil$/u },
    { profil: "supporter", arrivee: /\/supporter(\/[0-9a-f-]+)?(\?.*)?$/u },
  ] as const;

  for (const { profil, arrivee } of PROFILS) {
    test(`« ${profil} » ouvre son espace`, async ({ page }) => {
      await page.goto("/connexion");
      const zone = page.getByTestId("acces-rapide");
      await expect(zone).toBeVisible();
      await zone.getByTestId(`demo-${profil}`).getByRole("button").click();
      await expect(page).toHaveURL(arrivee, { timeout: 30_000 });
      if (profil === "joueur") {
        // La fiche de Karim Amrani (spec, critère 3).
        await expect(page.locator("body")).toContainText("Amrani", { timeout: 20_000 });
      }
    });
  }

  test("« Découvrir l'application » ouvre la vraie application, remplie (D118)", async ({ page }) => {
    await page.goto("/connexion");
    // La page doit être branchée avant le clic : sur une page déjà compilée, le
    // test cliquait avant React, et le formulaire ne partait pas.
    await page.waitForLoadState("networkidle");
    await page.getByTestId("decouvrir").getByRole("button").click();
    await expect(page).toHaveURL(/\/accueil$/u, { timeout: 30_000 });
    await expect(page.getByTestId("nom-club-actif")).toHaveText("XI Démo FC");
    await page.goto("/effectif");
    // Le onze, les remplaçants et les réservistes : 30 joueurs notés.
    await expect(page.getByTestId("carte-joueur")).toHaveCount(30, { timeout: 30_000 });
    await page.goto("/statistiques");
    await expect(page.locator("main")).toContainText("28 buts", { timeout: 30_000 });
  });

  test("le bouton n'accepte que les 4 profils (jamais un e-mail du navigateur)", async ({ page }) => {
    await page.goto("/connexion");
    const formulaires = page.getByTestId("acces-rapide").locator("form");
    await expect(formulaires).toHaveCount(4);
    await expect(page.getByTestId("acces-rapide").locator('input[type="email"], input[type="password"]')).toHaveCount(0);
  });
});
