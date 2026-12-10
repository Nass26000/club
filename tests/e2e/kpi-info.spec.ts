import { expect, test, type Locator, type Page } from "@playwright/test";

import { CONFIGURE, creerClub, sInscrire } from "./aide";

/**
 * La bulle ⓘ des indicateurs (D106, `KpiInfo` → `BulleInfo`) :
 *  - au clavier : Tab jusqu'au bouton, Entrée l'ouvre, la bulle prend le focus ;
 *  - Échap la referme et rend le focus au bouton ;
 *  - un toucher dehors la referme ; Tab hors de la bulle aussi ;
 *  - zone tactile de 24 px, bulle dans l'écran.
 *
 * Elle se joue sur le premier écran du staff qui porte un ⓘ. Un club neuf n'a
 * ni match ni joueur : la bibliothèque d'exercices (catalogue livré avec
 * l'application) porte toujours les ⓘ de l'intensité et de la durée totale.
 */

const ECRANS = [
  "/entrainement/exercices",
  "/statistiques",
  "/classement",
  "/effectif",
  "/entrainement",
  "/evaluations/tests",
];

async function premierBouton(page: Page): Promise<Locator | null> {
  for (const ecran of ECRANS) {
    await page.goto(ecran);
    const bouton = page.getByTestId("kpi-info").first();
    if ((await bouton.count()) > 0 && (await bouton.isVisible())) return bouton;
  }
  return null;
}

test.describe("la bulle ⓘ des indicateurs (D106)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test("s'ouvre au clavier, se ferme par Échap, un toucher dehors ou Tab", async ({ page }) => {
    test.setTimeout(120_000);
    await sInscrire(page, "kpi-info");
    await creerClub(page, "ESSAI CLUB KPI INFO");
    const bouton = await premierBouton(page);
    // Les ⓘ sont posés (D106) : un écran du staff doit en montrer un.
    expect(bouton, "aucun ⓘ sur les écrans du staff").not.toBeNull();
    if (bouton === null) return;

    const bulle = page.getByTestId("kpi-info-bulle");
    await expect(bouton).toHaveAttribute("type", "button");
    await expect(bouton).toHaveAttribute("aria-expanded", "false");
    await expect(bouton).toHaveAttribute("aria-label", /^En savoir plus : .+/u);

    // Une zone tactile de 24 px au moins (le pseudo-élément), sans grandir la ligne.
    const zone = await bouton.evaluate((element) => {
      const avant = getComputedStyle(element, "::before");
      return { largeur: parseFloat(avant.width), hauteur: parseFloat(avant.height) };
    });
    expect(zone.largeur).toBeGreaterThanOrEqual(24);
    expect(zone.hauteur).toBeGreaterThanOrEqual(24);

    // 1. Au clavier : Tab jusqu'au bouton, puis Entrée.
    await page.getByTestId("titre-module").click();
    for (let essai = 0; essai < 80; essai += 1) {
      if (await bouton.evaluate((element) => element === document.activeElement)) break;
      await page.keyboard.press("Tab");
    }
    await expect(bouton).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(bouton).toHaveAttribute("aria-expanded", "true");
    await expect(bulle).toBeVisible();
    await expect(bulle).toHaveAttribute("role", "dialog");
    await expect(bulle).toBeFocused();
    // Le bouton désigne la bulle ; la bulle est titrée par le nom de l'indicateur.
    const idBulle = await bulle.getAttribute("id");
    await expect(bouton).toHaveAttribute("aria-controls", idBulle ?? "");
    const idTitre = await bulle.getAttribute("aria-labelledby");
    expect((await page.locator(`[id="${idTitre}"]`).innerText()).length).toBeGreaterThan(0);

    // La bulle tient dans l'écran.
    const boite = await bulle.boundingBox();
    const largeur = page.viewportSize()?.width ?? 0;
    expect(boite?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((boite?.x ?? 0) + (boite?.width ?? 0)).toBeLessThanOrEqual(largeur);

    // 2. Échap : fermée, le focus revient au bouton.
    await page.keyboard.press("Escape");
    await expect(bulle).toHaveCount(0);
    await expect(bouton).toBeFocused();
    await expect(bouton).toHaveAttribute("aria-expanded", "false");

    // 3. Un toucher dehors (le titre de l'écran, qui n'est pas un lien).
    await bouton.click();
    await expect(bulle).toBeVisible();
    await page.getByTestId("titre-module").click();
    await expect(bulle).toHaveCount(0);

    // 4. Le focus qui sort de la bulle (Tab, Tab : le bouton Fermer, puis dehors).
    await bouton.click();
    await expect(bulle).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("kpi-info-fermer")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(bulle).toHaveCount(0);

    // 5. Le bouton Fermer de la bulle rend aussi le focus.
    await bouton.click();
    await page.getByTestId("kpi-info-fermer").click();
    await expect(bulle).toHaveCount(0);
    await expect(bouton).toBeFocused();
  });
});
