import { expect, test } from "@playwright/test";

/**
 * Maquette de l'effectif (décision D19) : écrans E06 et E07 alimentés par des
 * données fictives. Ces parcours vérifient que la maquette tient debout, pas
 * que la fonction finale est livrée.
 */

/** `/demo` n'est ouvert qu'avec l'accès de démonstration allumé (D105). */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";

test.describe("effectif (E06)", () => {
  // La maquette vit sous `/demo`, fermé sans l'interrupteur (D105).
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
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
  // La maquette vit sous `/demo`, fermé sans l'interrupteur (D105).
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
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

/**
 * La maquette de l'espace joueur « XI Évolution » (D78) : chaque onglet et
 * chaque rubrique de « Plus » montre quelque chose, et rien ne ressemble à une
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

    await page.getByTestId("onglet-evolution-plus").click();
    await expect(page.getByTestId("defis")).toBeVisible();
    await expect(page.getByTestId("quete")).toHaveCount(3);
    await expect(page.getByTestId("avertissement-maquette")).toBeVisible();
    await page.getByTestId("rubrique-conseils").click();
    await expect(page.getByTestId("conseil")).toHaveCount(3);
    await expect(page.getByTestId("pastille-maquette")).toBeVisible();
    await page.getByTestId("rubrique-recommandations").click();
    await expect(page.getByTestId("conseil")).toHaveCount(3);
    await page.getByTestId("rubrique-statistiques").click();
    await expect(page.getByTestId("stat-buts")).toContainText("4");
    await verifierSansNote();
  });
});
