import { expect, test } from "@playwright/test";

import { CONFIGURE, creerClub, sInscrire } from "./aide";

/**
 * Les bugs trouvés par l'audit du 12 décembre 2026 (D111) : chacun a son
 * parcours, pour qu'il ne revienne pas.
 */
test.describe("audit D111", () => {
  test.skip(!CONFIGURE, "le projet Supabase « dev » n'est pas configuré");
  test.setTimeout(240_000);

  test("calendrier « Toutes les équipes », feuille de match, test refusé", async ({ page }) => {
    await sInscrire(page, "audit");
    await creerClub(page, "ESSAI CLUB AUDIT E2E");

    // Le filtre, aller et retour : « Toutes » envoie `equipe=` vide.
    await page.goto("/calendrier");
    const filtre = page.getByTestId("filtre-equipe");
    await filtre.getByRole("combobox").selectOption({ index: 1 });
    await filtre.getByRole("button").click();
    await expect(page).toHaveURL(/equipe=[0-9a-f-]{36}/u);
    await filtre.getByRole("combobox").selectOption("");
    await filtre.getByRole("button").click();
    await expect(page).toHaveURL(/equipe=$/u);
    await expect(page.getByTestId("grille-calendrier")).toBeVisible();
    await expect(page.getByTestId("message-erreur")).toHaveCount(0);

    // Des joueurs fictifs, puis un match.
    await page.goto("/effectif?onglet=liste");
    await page.getByTestId("remplir-demo").click();
    await expect(page.getByTestId("joueur")).not.toHaveCount(0, { timeout: 30_000 });
    await page.goto("/evenements/nouveau?type=match");
    await page.getByTestId("champ-type").selectOption("match");
    await page.getByTestId("champ-date").fill("2027-03-07");
    await page.getByTestId("champ-adversaire").fill("Adversaire");
    await page.getByTestId("creer-evenement").click();
    await expect(page.getByTestId("titre-evenement")).toBeVisible();

    // Un titulaire buteur sans minute d'entrée, un remplaçant averti jamais entré.
    await page.goto(`${page.url().split("?")[0]}/feuille`);
    const lignes = page.getByTestId("ligne-feuille");
    await lignes.nth(0).getByLabel("Titulaire").check();
    await lignes.nth(0).getByLabel("Buts").fill("2");
    const nomDuBanc = (await lignes.nth(1).locator("p").first().innerText()).split("· ").pop() ?? "";
    await lignes.nth(1).getByLabel("Jaunes").fill("1");
    await page.getByTestId("enregistrer-feuille").click();
    await expect(page.getByTestId("enregistre")).toBeVisible();
    await expect(page.getByTestId("stats-sans-entree")).toContainText(nomDuBanc);
    await expect(page.getByTestId("total-feuille")).toContainText("2 Buts");

    // Et une deuxième fois : les lignes existent déjà, elles sont modifiées.
    await page.getByTestId("ligne-feuille").nth(0).getByLabel("Buts").fill("3");
    await page.getByTestId("enregistrer-feuille").click();
    await expect(page.getByTestId("total-feuille")).toContainText("3 Buts");

    // Le titulaire décoché : son « 0 » resté dans la case ne lui compte pas 90 minutes.
    await page.getByTestId("ligne-feuille").nth(0).getByLabel("Titulaire").uncheck();
    await page.getByTestId("ligne-feuille").nth(0).getByLabel("Buts").fill("0");
    await page.getByTestId("enregistrer-feuille").click();
    await expect(page.getByTestId("total-feuille")).toContainText("0 titulaires · 0 entrés");
    await expect(page.getByTestId("message-erreur")).toHaveCount(0);

    // Un test vidéo dans une unité qu'une vidéo ne mesure pas : refusé, et dit.
    await page.goto("/evaluations/tests/nouveau");
    await page.locator("#nom").fill("Test audit");
    await page.locator("#dimension").fill("Vitesse");
    await page.locator("#unite").fill("km/h");
    await page.locator("#erreurType").fill("0,5");
    await page.locator("#methode").selectOption("video");
    await page.getByTestId("enregistrer-protocole").click();
    await expect(page.getByTestId("message-erreur")).toContainText("détente");

    // Une adresse inconnue répond en français, avec un retour.
    expect((await page.goto("/page-inconnue"))?.status()).toBe(404);
    await expect(page.getByTestId("page-introuvable")).toContainText("Page introuvable");
  });
});
