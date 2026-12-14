import { expect, test } from "@playwright/test";

/** `/demo` n'est ouvert qu'avec l'accès de démonstration allumé (D105). */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";

test.describe("les anciennes adresses de l'aperçu (D118)", () => {
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
  for (const adresse of ["/demo", "/demo/effectif", "/demo/joueurs/j-eq-seniors-1"]) {
    test(`${adresse} ramène à la connexion, qui ouvre la vraie application`, async ({ page }) => {
      await page.goto(adresse);
      await expect(page).toHaveURL(/\/connexion$/u);
      await expect(page.getByTestId("decouvrir")).toBeVisible();
    });
  }
});

/**
 * La maquette de l'espace joueur « XI Évolution » (D78) : chaque onglet
 * montre quelque chose, et rien ne ressemble à une
 * note sur 100.
 */
test.describe("XI Évolution (maquette D78)", () => {
  // La maquette vit sous `/demo`, fermé sans l'interrupteur (D105).
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
  test("chaque onglet a du contenu, sans note ni « séance »", async ({ page }) => {
    await page.goto("/demo/evolution");
    await expect(page.getByTestId("bandeau-demo")).toContainText("données fictives");
    await expect(page.getByTestId("nom-joueur")).toBeVisible();
    await expect(page.getByTestId("bilan-progres")).toHaveText("3");
    await expect(page.getByTestId("ligne-mesure")).toHaveCount(5);
    await expect(page.getByTestId("courbe")).toBeVisible();

    const verifierSansNote = async () => {
      const texte = await page.locator("main").innerText();
      expect(texte).not.toMatch(/\/\s*100|séance|niveau global/iu);
    };
    await verifierSansNote();

    await page.getByTestId("onglet-evolution-evaluations").click();
    await expect(page.getByTestId("evaluation-test")).toHaveCount(5);
    await verifierSansNote();

    await page.getByTestId("onglet-evolution-progression").click();
    await expect(page.getByTestId("meilleur-rang")).toContainText("2e");
    await expect(page.getByTestId("points-forts").getByTestId("repere")).toHaveCount(3);
    await expect(page.getByTestId("axes-travail").getByTestId("repere")).toHaveCount(1);
    await page.getByTestId("choix-test").first().click();
    await expect(page).toHaveURL(/test=/u);
    await expect(page.getByTestId("courbe")).toBeVisible();
    await verifierSansNote();

    await page.getByTestId("onglet-evolution-entrainement").click();
    await expect(page.getByTestId("rendez-vous")).not.toHaveCount(0);
    await expect(page.getByTestId("prochain-match")).toContainText("FC Exemple");

    // Les mêmes onglets que la vraie page, sans « Plus » (D118).
    await expect(page.getByTestId("onglet-evolution-plus")).toHaveCount(0);
    await page.getByTestId("onglet-evolution-statistiques").click();
    await expect(page.getByTestId("stat-buts")).toContainText("4");
    await verifierSansNote();
  });
});
