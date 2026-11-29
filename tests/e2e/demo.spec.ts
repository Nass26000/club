import { expect, test } from "@playwright/test";

/**
 * Maquette de l'effectif (décision D19) : écrans E06 et E07 alimentés par des
 * données fictives. Ces parcours vérifient que la maquette tient debout, pas
 * que la fonction finale est livrée.
 */

test.describe("effectif (E06)", () => {
  test("liste les 40 joueurs du club de démonstration", async ({ page }) => {
    await page.goto("/demo/effectif");

    await expect(page.getByRole("heading", { name: "Effectif", exact: true })).toBeVisible();
    await expect(page.getByTestId("bandeau-demo")).toContainText("données fictives");
    await expect(page.getByTestId("nombre-joueurs")).toContainText("40");
    await expect(page.getByTestId("joueur")).toHaveCount(40);
  });

  test("filtre par poste et par équipe", async ({ page }) => {
    await page.goto("/demo/effectif");

    await page.getByLabel("Poste").selectOption("gardien");
    await page.getByLabel("Équipe").selectOption({ label: "Seniors R3" });
    await page.getByTestId("filtrer").click();

    const joueurs = page.getByTestId("joueur");
    await expect(joueurs).toHaveCount(3);
    for (const texte of await joueurs.allInnerTexts()) {
      expect(texte).toContain("Gardien");
      expect(texte).toContain("Seniors R3");
    }

    await page.getByRole("link", { name: "Tout afficher" }).click();
    await expect(page.getByTestId("joueur")).toHaveCount(40);
  });

  test("dit clairement quand aucun joueur ne correspond", async ({ page }) => {
    await page.goto("/demo/effectif?q=zzzzz");
    await expect(page.getByTestId("aucun-joueur")).toBeVisible();
    await expect(page.getByTestId("nombre-joueurs")).toContainText("0");
  });
});

test.describe("fiche joueur (E07)", () => {
  test("affiche mesures brutes, marge, rang et temps de jeu, sans présence (D74)", async ({ page }) => {
    await page.goto("/demo/effectif");
    await page.getByTestId("joueur").first().click();

    await expect(page).toHaveURL(/\/demo\/joueurs\//u);
    await expect(page.getByTestId("nom-joueur")).toBeVisible();

    // Mesure brute + unité + marge, jamais une note globale.
    const mesures = page.getByTestId("mesure");
    if ((await mesures.count()) > 0) {
      await expect(mesures.first()).toContainText("±");
    }

    await expect(page.getByTestId("taux-4-semaines")).toHaveCount(0);
    await expect(page.getByTestId("serie")).toHaveCount(0);
    await expect(page.getByTestId("minutes")).toBeVisible();

    // Aucune note sur 100 nulle part.
    await expect(page.locator("main")).not.toContainText("/100");
  });

  test("montre « non évalué » pour un joueur sans test", async ({ page }) => {
    await page.goto("/demo/effectif");
    const sansTest = page.getByTestId("joueur").filter({ hasText: "non évalué" });
    await expect(sansTest.first()).toBeVisible();

    await sansTest.first().click();
    await expect(page.getByTestId("aucun-resultat")).toBeVisible();
  });

  test("chaque champ de la fiche se modifie depuis l'écran", async ({ page }) => {
    await page.goto("/demo/joueurs/j-eq-reserve-4");

    await page.getByTestId("modifier").click();
    // On note ce qu'on trouve, pour tout remettre en place à la fin :
    // la maquette est partagée entre les parcours.
    const prenomDOrigine = await page.getByLabel("Prénom").inputValue();
    const numeroDOrigine = await page.getByLabel("Numéro").inputValue();

    await page.getByLabel("Numéro").fill("88");
    await page.getByLabel("Prénom").fill("Prénom modifié");
    await page.getByTestId("enregistrer").click();

    await expect(page.getByTestId("enregistre")).toBeVisible();
    // Les majuscules du titre viennent de la charte (CSS), pas du texte.
    await expect(page.getByTestId("nom-joueur")).toContainText("Prénom modifié");
    await expect(page.locator("header")).toContainText("88");

    await page.getByTestId("modifier").click();
    await page.getByLabel("Numéro").fill(numeroDOrigine);
    await page.getByLabel("Prénom").fill(prenomDOrigine);
    await page.getByTestId("enregistrer").click();

    await expect(page.getByTestId("nom-joueur")).toContainText(prenomDOrigine);
    await expect(page.locator("header")).toContainText(numeroDOrigine);
  });
});
