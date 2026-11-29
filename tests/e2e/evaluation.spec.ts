import { expect, test } from "@playwright/test";

import { CONFIGURE, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Centre d'évaluation : les écrans tiennent-ils debout sur un téléphone ?
 *
 * Ces parcours ne vérifient pas les permissions — c'est le travail des tests
 * de `tests/rls/`, et eux seuls peuvent le faire sérieusement. Ils vérifient ce
 * que personne d'autre ne regarde : que l'écran s'ouvre, qu'il est en français,
 * que le bouton principal est ATTEIGNABLE à la hauteur d'un iPhone, et que rien
 * ne dépasse en largeur.
 *
 * Cette dernière vérification n'est pas de la coquetterie : trois défauts réels
 * ont déjà été trouvés comme ça, dont un bouton d'enregistrement hors de
 * l'écran sur un iPhone — l'écran marchait parfaitement, sauf qu'on ne pouvait
 * pas s'en servir.
 */

const ECRANS_PROTEGES = [
  "/evaluations/tests",
  "/evaluations/tests/nouveau",
  "/evaluations",
  "/evaluations/nouvelle",
  "/ateliers/00000000-0000-0000-0000-000000000000",
  "/evaluations/00000000-0000-0000-0000-000000000000",
  "/evaluations/00000000-0000-0000-0000-000000000000/rapport",
];

test.describe("accès au centre d'évaluation", () => {
  for (const adresse of ECRANS_PROTEGES) {
    test(`${adresse} renvoie vers E01 quand personne n'est connecté`, async ({ page }) => {
      await page.goto(adresse);
      await expect(page).toHaveURL(/\/connexion/u);
    });
  }
});

test.describe("les écrans d'évaluation sur un téléphone", () => {
  test.skip(!CONFIGURE, "le projet Supabase « dev » n'est pas configuré");

  test.beforeEach(async ({ page }) => {
    await sInscrire(page, "eval");
    await creerClub(page, "ESSAI CLUB EVAL E2E");
  });

  test("les journées et les tests s'ouvrent, en français, par leurs onglets (D74)", async ({ page }) => {
    await page.goto("/evaluations");
    await expect(page.getByRole("heading", { name: "Évaluations" })).toBeVisible();
    await expect(page.getByTestId("onglet-evaluations-journees")).toHaveAttribute("aria-current", "page");

    await page.getByTestId("onglet-evaluations-tests").click();
    await expect(page).toHaveURL(/\/evaluations\/tests$/u);
    await expect(page.getByTestId("onglet-evaluations-tests")).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("nouveau-protocole")).toBeVisible();

    // L'ancienne adresse de la bibliothèque n'existe plus.
    expect((await page.goto("/protocoles"))?.status()).toBe(404);
  });

  test("le formulaire d'un test tient dans l'écran, bouton compris", async ({ page }) => {
    await page.goto("/evaluations/tests/nouveau");
    await expect(page.getByTestId("formulaire-protocole")).toBeVisible();

    // Atteignable : on doit pouvoir le faire venir sous les yeux et le cliquer.
    const bouton = page.getByTestId("enregistrer-protocole");
    await bouton.scrollIntoViewIfNeeded();
    await expect(bouton).toBeVisible();
    await expect(bouton).toBeEnabled();

    // Bouton vert, texte noir : la charte, vérifiée et pas seulement écrite.
    await expect(bouton).toHaveCSS("background-color", "rgb(90, 245, 2)");
    await expect(bouton).toHaveCSS("color", "rgb(5, 10, 9)");
  });

  test("le formulaire d'une journée aussi", async ({ page }) => {
    await page.goto("/evaluations/nouvelle");
    await expect(page.getByTestId("formulaire-journee")).toBeVisible();

    const bouton = page.getByTestId("enregistrer-journee");
    await bouton.scrollIntoViewIfNeeded();
    await expect(bouton).toBeVisible();
    await expect(bouton).toBeEnabled();
  });

  test("rien ne dépasse en largeur sur les écrans d'évaluation", async ({ page }) => {
    for (const adresse of [
      "/evaluations/tests",
      "/evaluations/tests/nouveau",
      "/evaluations",
      "/evaluations/nouvelle",
    ]) {
      await page.goto(adresse);
      const debordement = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(debordement, adresse).toBeLessThanOrEqual(0);
    }
  });

  test("le menu du staff mène au centre d'évaluation", async ({ page }) => {
    await page.goto("/accueil");
    await ouvrirMenu(page);
    await page.getByTestId("lien-evaluations").click();
    await expect(page).toHaveURL(/\/evaluations$/u);
  });
});
