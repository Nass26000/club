import { expect, test } from "@playwright/test";

import { colonneExiste, tableExiste } from "../rls/aide";
import { CONFIGURE, creerClub, sInscrire } from "./aide";

/**
 * Parcours de l'onglet « Gestion d'équipe » (D66) et de la fenêtre joueur (D65).
 *
 * Un club fictif, son effectif fictif, un match avec onze titulaires cochés :
 * le terrain montre les onze, le bandeau Remplaçants les autres convoqués, et
 * un appui sur un joueur ouvre sa fenêtre sans quitter l'écran.
 */

const CAPTURES = process.env.CAPTURES_EQUIPE;

let pret: boolean | null = null;

test.describe("gestion d'équipe et fenêtre joueur", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    pret ??=
      (await tableExiste("feuille_match")) && (await colonneExiste("joueurs", "taille_cm"));
    test.skip(!pret, "migrations 0006 et 0008 pas encore jouées");
  });

  test("titulaires, remplaçants, puis la fenêtre d'un joueur", async ({ page }) => {
    test.setTimeout(120_000);

    await sInscrire(page, "equipe");
    await creerClub(page, "ESSAI CLUB GESTION");

    await page.goto("/effectif?onglet=liste");
    await page.getByTestId("remplir-demo").click();
    await expect(page.getByTestId("compte")).toContainText("40");

    // Un match demain, toute l'équipe convoquée.
    const demain = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    await page.goto("/evenements/nouveau");
    await page.getByTestId("champ-type").selectOption("match");
    const equipe = await page
      .getByTestId("champ-equipe")
      .locator("option")
      .evaluateAll((options) =>
        options.map((option) => (option as HTMLOptionElement).value).filter((v) => v.length > 0)
      );
    await page.getByTestId("champ-equipe").selectOption(equipe[0] ?? "");
    await page.getByTestId("champ-date").fill(demain);
    await page.getByTestId("champ-adversaire").fill("AS Essai");
    await page.getByTestId("convoquer-toute").check();
    await page.getByTestId("creer-evenement").click();

    // Onze titulaires cochés sur la feuille de match.
    await page.getByTestId("lien-feuille").click({ timeout: 30_000 });
    const lignes = page.getByTestId("ligne-feuille");
    await expect(lignes.first()).toBeVisible({ timeout: 30_000 });
    const convoques = await lignes.count();
    expect(convoques).toBeGreaterThan(11);
    for (let index = 0; index < 11; index += 1) {
      await lignes.nth(index).locator("input[name^=titulaire-]").check();
    }
    await page.getByTestId("enregistrer-feuille").click();
    await expect(page.getByTestId("enregistre")).toBeVisible();

    // L'onglet « Gestion d'équipe » est celui qui s'ouvre par défaut.
    await page.goto(`/effectif?equipe=${equipe[0] ?? ""}`);
    await expect(page.getByTestId("onglet-actif")).toHaveText("Gestion d'équipe");
    await expect(page.getByTestId("match-retenu")).toContainText("AS Essai");

    const terrain = page.getByTestId("terrain-titulaires");
    await expect(terrain.getByTestId("carte-joueur")).toHaveCount(11);
    await expect(
      page.getByTestId("bandeau-remplacants").getByTestId("carte-joueur")
    ).toHaveCount(convoques - 11);
    await expect(page.getByTestId("bandeau-reservistes")).toBeVisible();

    // Rien ne dépasse en largeur sur un iPhone.
    const deborde = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(deborde).toBe(false);
    if (CAPTURES !== undefined) {
      await page.screenshot({ path: `${CAPTURES}/equipe.png`, fullPage: true });
    }

    // La fenêtre s'ouvre tout de suite avec le nom, puis les mesures.
    const carte = terrain.getByTestId("carte-joueur").first();
    const nom = ((await carte.getByTestId("nom-sur-terrain").textContent()) ?? "").trim();
    const debut = Date.now();
    await carte.click();
    const fenetre = page.getByTestId("fenetre-joueur");
    await expect(fenetre.getByTestId("nom-fenetre")).toHaveText(nom);
    const ouverture = Date.now() - debut;
    await expect(fenetre.getByTestId("apercu-joueur")).toBeVisible({ timeout: 15_000 });
    await expect(fenetre.getByTestId("mesures-fenetre")).toBeVisible();
    await expect(fenetre.getByTestId("presence-fenetre")).toBeVisible();
    await expect(fenetre.getByTestId("temps-de-jeu-fenetre")).toBeVisible();
    await expect(fenetre.getByTestId("pays-fenetre")).toBeVisible();
    console.log(`fenêtre ouverte en ${ouverture} ms`);
    if (CAPTURES !== undefined) {
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${CAPTURES}/fenetre.png` });
    }

    // Échap la referme ; on reste sur l'écran.
    await page.keyboard.press("Escape");
    await expect(fenetre).toHaveCount(0);

    // Rouvrir le même joueur : les mesures sont déjà là, sans squelette.
    await carte.click();
    await expect(fenetre.getByTestId("apercu-joueur")).toBeVisible();
    await expect(fenetre.getByTestId("squelette")).toHaveCount(0);
    await fenetre.getByTestId("fermer-fenetre").click();
    await expect(fenetre).toHaveCount(0);

    // Un remplaçant s'ouvre aussi.
    await page.getByTestId("bandeau-remplacants").getByTestId("carte-joueur").first().click();
    await expect(page.getByTestId("fenetre-joueur").getByTestId("nom-fenetre")).toBeVisible();
  });
});
