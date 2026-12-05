import { expect, test } from "@playwright/test";

test.describe("accès aux écrans", () => {
  test("l'accueil renvoie vers E01 quand personne n'est connecté", async ({ page }) => {
    await page.goto("/accueil");
    await expect(page).toHaveURL(/\/connexion$/u);
    await expect(page.getByTestId("formulaire-authentification")).toBeVisible();
  });

  test("la racine mène aussi à E01 sans compte", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/connexion$/u);
  });

  test("E01 est en français et aux couleurs de la charte", async ({ page }) => {
    await page.goto("/connexion");

    // `exact` : sans lui, « Ajouter CLUB XI à l'écran d'accueil » répond aussi.
    await expect(page.getByRole("heading", { name: "CLUB XI", exact: true })).toBeVisible();
    await expect(page.getByTestId("onglet-connexion")).toHaveText("Se connecter");
    await expect(page.getByTestId("onglet-inscription")).toHaveText("Créer un compte");

    // Fond noir profond de la charte (#050A09 = rgb(5, 10, 9)).
    const fond = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(fond).toBe("rgb(5, 10, 9)");

    // Bouton vert → texte noir.
    const bouton = page.getByTestId("envoyer");
    await expect(bouton).toHaveCSS("background-color", "rgb(90, 245, 2)");
    await expect(bouton).toHaveCSS("color", "rgb(5, 10, 9)");
  });

  test("E01 montre l'aide « ajouter à l'écran d'accueil » sur iPhone", async ({ page }) => {
    // Le projet Playwright joue le parcours avec l'identité d'un iPhone.
    await page.goto("/connexion");

    const aide = page.getByTestId("aide-iphone");
    await expect(aide).toBeVisible();
    await expect(aide).toContainText("Sur l'écran d'accueil");
    await expect(aide).toContainText("palier 4");
  });

  test("rien ne dépasse à la largeur d'un iPhone", async ({ page }) => {
    await page.goto("/connexion");
    const debordement = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(debordement).toBeLessThanOrEqual(0);
  });

  // Onglet « Auto » (D95) : les parcours tournent avec `npm run dev`, donc il est là.
  test("E01 propose l'onglet Auto : trois boutons, un clic connecte au compte d'essai", async ({
    page,
  }) => {
    await page.goto("/connexion");
    await expect(async () => {
      await page.getByTestId("onglet-auto").click();
      await expect(page.getByTestId("connexion-auto")).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 60_000 });
    for (const profil of ["staff", "joueur", "supporter"]) {
      await expect(page.getByTestId(`auto-${profil}`)).toBeVisible();
    }
    // Ni e-mail ni mot de passe dans la page, renseignés ou non.
    await expect(page.getByTestId("connexion-auto")).not.toContainText("@");

    const renseigne =
      (process.env.ESSAI_STAFF_EMAIL ?? "").trim().length > 0 &&
      (process.env.ESSAI_STAFF_MOT_DE_PASSE ?? "").length > 0;
    if (!renseigne) {
      await expect(page.getByTestId("auto-staff")).toBeDisabled();
      test.info().annotations.push({
        type: "Connexion Auto non exercée",
        description: "compte staff non renseigné dans .env.local",
      });
      return;
    }
    await page.getByTestId("auto-staff").click();
    await expect(page).toHaveURL(/\/accueil$/u, { timeout: 30_000 });
  });
});
