import { expect, test } from "@playwright/test";

import { clientNeuf } from "../rls/aide";
import { CONFIGURE, creerClub, sInscrire } from "./aide";

/**
 * D86 — l'espace supporter. Sans compte, la page « Choisir son club » s'ouvre
 * et le dit si la 0017 manque. Après, le responsable publie, et un visiteur
 * sans compte suit le club.
 */

let migration17: boolean | null = null;

test.describe("espace supporter (D86)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    migration17 ??= (await clientNeuf().rpc("supporter_clubs")).error === null;
  });

  test("sans compte, la connexion mène à l'espace supporter", async ({ page }) => {
    await page.goto("/connexion");
    await page.getByTestId("lien-supporter").click();
    // Au premier passage, le serveur de développement compile la page : plus de 5 s.
    await expect(page).toHaveURL(/\/supporter/u, { timeout: 20_000 });
    await expect(page.getByTestId("titre-module")).toHaveText("Espace supporter");
    if (migration17 === true) {
      await expect(page.getByTestId("recherche-club")).toBeVisible();
    } else {
      await expect(page.getByTestId("supporter-pas-a-jour")).toBeVisible();
    }
  });

  test("le responsable publie, un visiteur sans compte suit le club", async ({ page, browser }) => {
    test.skip(migration17 !== true, "migration 0017_espace_supporter.sql pas encore jouée");
    await sInscrire(page, "supporter");
    await creerClub(page, "ESSAI CLUB SUPPORTER PARCOURS");
    // Sans numéro d'affiliation, la base refuse de publier.
    await page.getByTestId("basculer-supporter").click();
    await expect(page.getByTestId("message-erreur")).toBeVisible();
    await page.getByTestId("champ-affiliation").fill("123456");
    await page.getByTestId("enregistrer-fiche").click();
    await expect(page.getByTestId("champ-affiliation")).toHaveValue("123456");
    await page.getByTestId("basculer-supporter").click();
    await expect(page.getByTestId("supporter-confirme")).toBeVisible();
    const lien = await page.getByTestId("lien-supporter").getAttribute("href");
    expect(lien).not.toBeNull();

    // Un visiteur, sans compte, dans un autre navigateur.
    const visiteur = await browser.newContext();
    const onglet = await visiteur.newPage();
    await onglet.goto(lien!);
    await expect(onglet.getByTestId("titre-module")).toHaveText("ESSAI CLUB SUPPORTER PARCOURS");
    await expect(onglet.getByTestId("dernier-match")).toBeVisible();
    await onglet.getByRole("link", { name: "Club", exact: true }).click();
    await expect(onglet.getByTestId("effectif-public")).toBeVisible();
    await visiteur.close();

    // Retiré : le visiteur ne voit plus rien.
    await page.getByTestId("basculer-supporter").click();
    await expect(page.getByTestId("etat-supporter")).toContainText("Non publié");
    const apres = await browser.newContext();
    const pageApres = await apres.newPage();
    const reponse = await pageApres.goto(lien!);
    expect(reponse?.status()).toBe(404);
    await expect(pageApres.getByTestId("club-introuvable")).toBeVisible();
    await apres.close();
  });
});
