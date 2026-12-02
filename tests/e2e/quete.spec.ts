import { expect, test } from "@playwright/test";

/**
 * La maquette de XI Quête (D79) : un joueur fictif au rang C, palier 5, avec
 * 12 jours de série. Chaque onglet montre quelque chose ; cocher et valider
 * marchent (en mémoire) ; rien ne ressemble à une note sur 100 ni à un radar.
 */
test.describe("XI Quête (maquette D79)", () => {
  test("les quatre onglets ont du contenu, sans note, radar ni « séance »", async ({ page }) => {
    const verifierSansNote = async () => {
      const texte = await page.locator("main").innerText();
      expect(texte).not.toMatch(/\/\s*100|séance|monarque/iu);
      await expect(page.locator("polygon")).toHaveCount(0);
    };

    await page.goto("/demo/quete");
    await expect(page.getByTestId("bandeau-demo")).toContainText("données fictives");
    await expect(page.getByTestId("lettre-rang")).toHaveText("C");
    await expect(page.getByTestId("titre-rang")).toHaveText("Confirmé");
    await expect(page.getByTestId("titres")).toContainText("Discipliné");
    await expect(page.getByTestId("quete-privee")).toBeVisible();
    await verifierSansNote();

    await page.goto("/demo/quete?onglet=progression");
    await expect(page.getByTestId("rang-actuel")).toContainText("Confirmé");
    await expect(page.getByTestId("axe")).not.toHaveCount(0);
    await expect(page.getByTestId("test-entree")).toHaveCount(2);
    await verifierSansNote();

    await page.goto("/demo/quete?onglet=exercices");
    await expect(page.getByTestId("fiche-quete")).toHaveCount(100);
    await page.getByTestId("section-VIII").click();
    await expect(page.getByTestId("fiche-quete")).toHaveCount(10);
    await page.getByTestId("rang-B").click();
    await expect(page.getByTestId("fiche-quete")).toHaveCount(2);
    await page.getByTestId("fiche-quete").first().locator("summary").click();
    await expect(page.getByTestId("palier-du-joueur").first()).toBeVisible();
    await verifierSansNote();

    await page.goto("/demo/quete?onglet=guide");
    for (const partie of ["guide-lois", "guide-rangs", "guide-semaine", "guide-cardio", "guide-prevention"]) {
      await expect(page.getByTestId(partie)).toBeVisible();
    }
    await verifierSansNote();
  });

  test("la quête du jour se coche, se valide et allonge la série", async ({ page }) => {
    await page.goto("/demo/quete?onglet=aujourdhui");
    // Une autre validation a pu passer avant (mémoire partagée) : on repart d'une journée ouverte.
    const annuler = page.getByTestId("annuler-journee");
    if (await annuler.isVisible()) {
      await annuler.click();
      await expect(page.getByTestId("quete-du-jour")).toBeVisible();
    }
    const serieAvant = await page.getByTestId("serie").innerText();

    // La checklist allège la quête sans rien enregistrer : « pas 20 minutes » → version courte.
    const lignesCompletes = await page.getByTestId("ligne-quete").count();
    await page.getByTestId("checklist-temps-non").click();
    await expect(page.getByTestId("allegement-temps")).toBeVisible();
    await expect(page.getByTestId("ligne-quete")).not.toHaveCount(lignesCompletes);
    await page.getByTestId("checklist-temps-oui").click();
    await expect(page.getByTestId("ligne-quete")).toHaveCount(lignesCompletes);

    await expect(page.getByTestId("valider-quete")).toBeDisabled();
    for (const boite of await page.locator('input[name="exercice"]').all()) await boite.check();
    await page.getByTestId("defi-mur").check();
    await expect(page.getByTestId("valider-quete")).toBeEnabled();
    const xpAnnoncee = (await page.getByTestId("xp-a-gagner").innerText()).replace(/\D/gu, "");
    await page.getByTestId("valider-quete").click();

    await expect(page.getByTestId("quete-validee")).toBeVisible();
    await expect(page.getByTestId("xp-gagnee")).toContainText(xpAnnoncee);
    expect(Number.parseInt(await page.getByTestId("serie").innerText(), 10)).toBe(
      Number.parseInt(serieAvant, 10) + 1
    );

    // Annuler rouvre la journée.
    await page.getByTestId("annuler-journee").click();
    await expect(page.getByTestId("quete-du-jour")).toBeVisible();
  });
});
