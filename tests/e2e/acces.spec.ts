import { expect, test } from "@playwright/test";

/** L'accès rapide de démonstration n'est allumé qu'avec `DEMO_LOGIN_ENABLED=true` (D105). */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";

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

    // Fond noir profond de la charte (#030B10 = rgb(3, 11, 16)).
    const fond = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(fond).toBe("rgb(3, 11, 16)");

    // Bouton vert → texte noir.
    const bouton = page.getByTestId("envoyer");
    await expect(bouton).toHaveCSS("background-color", "rgb(90, 245, 2)");
    await expect(bouton).toHaveCSS("color", "rgb(3, 11, 16)");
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

  test("un écran d'un module, sans compte, mène à la connexion puis y revient (D104)", async ({
    page,
  }) => {
    await page.goto("/effectif");
    await expect(page).toHaveURL(/\/connexion\?suite=%2Feffectif$/u, { timeout: 20_000 });
  });

  test("le Labo vidéo reste ouvert aux visiteurs (10 déc.)", async ({ page }) => {
    const reponse = await page.goto("/labo/video");
    expect(reponse?.status()).toBe(200);
    await expect(page).toHaveURL(/\/labo\/video$/u);
  });

  test("une seule page de connexion : l'ancienne adresse y renvoie (D102)", async ({ page }) => {
    await page.goto("/supporter/connexion");
    await expect(page).toHaveURL(/\/connexion\?espace=supporter$/u, { timeout: 20_000 });
    await expect(page.getByTestId("formulaire-authentification")).toBeVisible();
  });

  test("les anciennes adresses d'Évaluations mènent aux tests (D97)", async ({ page }) => {
    await page.goto("/evaluations");
    // Sans compte, les tests renvoient à leur tour vers la connexion.
    await expect(page).toHaveURL(/\/connexion\?suite=%2Fevaluations%2Ftests$/u, { timeout: 20_000 });
  });

  test("sans l'interrupteur, ni accès rapide ni /demo (D105)", async ({ page }) => {
    test.skip(DEMO_ALLUMEE, "accès de démonstration allumé sur ce poste");
    await page.goto("/connexion");
    await expect(page.getByTestId("formulaire-authentification")).toBeVisible();
    // Absente du HTML, pas seulement cachée.
    expect(await page.content()).not.toContain('data-test="acces-rapide"');
    const reponse = await page.goto("/demo/evolution");
    expect(reponse?.status()).toBe(404);
  });
});
