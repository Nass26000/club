import { expect, test } from "@playwright/test";

import { compteJetable, CONFIGURE, creerClub, sInscrire } from "./aide";

/**
 * D112. Les écrans de la vérification d'adresse : elle est éteinte sur la base
 * de développement, on imite donc la réponse de Supabase (compte créé, pas de
 * session). Puis l'effacement d'un joueur depuis sa fiche.
 */
test.describe("adresse à confirmer et effacement (D112)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test("l'inscription attend le lien, l'e-mail se renvoie, un supporter reste supporter", async ({ page }) => {
    const retours: string[] = [];
    await page.route("**/auth/v1/signup**", async (route) => {
      retours.push(new URL(route.request().url()).searchParams.get("redirect_to") ?? "");
      await route.fulfill({
        json: {
          id: "00000000-0000-0000-0000-000000000001",
          aud: "authenticated",
          role: "",
          email: "a@clubxi-test.fr",
          identities: [],
        },
      });
    });
    await page.route("**/auth/v1/resend**", async (route) => {
      retours.push(new URL(route.request().url()).searchParams.get("redirect_to") ?? "");
      await route.fulfill({ json: {} });
    });
    const compte = compteJetable("a-confirmer");
    await page.goto("/connexion");
    await expect(async () => {
      await page.getByTestId("onglet-inscription").click();
      await expect(page.getByLabel("Nom et prénom")).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 60_000 });
    await page.getByTestId("choix-supporter").click();
    await page.getByTestId("case-quinze-ans").check();
    await page.getByLabel("Nom et prénom").fill(compte.nom);
    await page.getByLabel("Adresse e-mail").fill(compte.email);
    await page.getByLabel("Mot de passe").fill(compte.motDePasse);
    await page.getByTestId("envoyer").click();

    const ecran = page.getByTestId("adresse-a-confirmer");
    await expect(ecran).toContainText(compte.email);
    await page.getByTestId("renvoyer-lien").click();
    await expect(ecran).toContainText("E-mail renvoyé.");
    // Les deux liens ramènent à la connexion, puis à l'espace supporter.
    expect(retours).toHaveLength(2);
    for (const retour of retours) {
      const adresse = new URL(retour);
      expect(adresse.pathname).toBe("/connexion");
      expect(adresse.searchParams.get("suite")).toBe("/supporter");
    }
    await page.getByTestId("retour-connexion").click();
    await expect(page.getByTestId("envoyer")).toBeVisible();
  });

  test("se connecter trop tôt propose de renvoyer le lien ; le retour du lien est expliqué", async ({ page }) => {
    await page.route("**/auth/v1/token**", (route) =>
      route.fulfill({
        status: 400,
        json: { code: 400, error_code: "email_not_confirmed", msg: "Email not confirmed" },
      })
    );
    await page.goto("/connexion?confirme=1");
    await expect(page.getByTestId("lien-confirme")).toBeVisible();
    await page.getByLabel("Adresse e-mail").fill("a@clubxi-test.fr");
    await page.getByLabel("Mot de passe").fill("motdepasse-essai");
    await page.getByTestId("envoyer").click();
    await expect(page.getByTestId("erreur")).toContainText("pas encore confirmée");
    await expect(page.getByTestId("renvoyer-lien")).toBeVisible();

    await page.goto("/connexion?confirme=1&error_code=otp_expired");
    await expect(page.getByTestId("lien-perime")).toBeVisible();
  });

  test("le responsable efface un joueur depuis sa fiche, après avoir tapé SUPPRIMER", async ({ page }) => {
    test.setTimeout(120_000);
    await sInscrire(page, "efface-fiche");
    await creerClub(page, "ESSAI CLUB EFFACER E2E");
    await page.goto("/effectif?onglet=liste");
    await page.getByTestId("remplir-demo").click();
    await expect(page.getByTestId("compte")).toContainText("40", { timeout: 30_000 });
    const joueur = await page.getByTestId("ouvrir-joueur").first().getAttribute("data-joueur");
    await page.goto(`/joueurs/${joueur ?? ""}`);
    await page.getByTestId("supprimer-fiche").click();
    const fenetre = page.getByTestId("confirmation-suppression");
    await expect(fenetre.getByTestId("confirmer-suppression")).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(fenetre).toHaveCount(0);
    await page.getByTestId("supprimer-fiche").click();
    await fenetre.getByTestId("saisie-confirmation").fill("supprimer");
    await page.screenshot({ path: "test-results/effacer-fiche.png" });
    await fenetre.getByTestId("confirmer-suppression").click();
    await expect(page).toHaveURL(/\/effectif\?onglet=liste$/u, { timeout: 20_000 });
    await expect(page.getByTestId("compte")).toContainText("39");
  });
});
