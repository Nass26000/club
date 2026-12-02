import { expect, test } from "@playwright/test";

import { CONFIGURE, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Le menu ☰ et l'écran de téléphone (D64).
 */

/** Un ordinateur : une souris et une grande fenêtre. */
const ORDINATEUR = {
  viewport: { width: 1280, height: 900 },
  isMobile: false,
  hasTouch: false,
  deviceScaleFactor: 1,
} as const;

async function largeurAppareil(page: import("@playwright/test").Page) {
  const boite = await page.getByTestId("appareil").boundingBox();
  return boite?.width ?? 0;
}

test.describe("sans compte", () => {
  test("il n'y a ni barre ni menu avant d'être connecté", async ({ page }) => {
    await page.goto("/connexion");
    await expect(page.getByTestId("onglet-inscription")).toBeVisible();
    await expect(page.getByTestId("bouton-menu")).toHaveCount(0);
  });

  test("sur un téléphone, l'application prend tout l'écran", async ({ page }) => {
    await page.goto("/connexion");
    expect(await largeurAppareil(page)).toBe(page.viewportSize()?.width);
  });
});

// Assez grands pour le cadre, mais tactiles : c'est le doigt qui les en écarte.
for (const [nom, viewport] of [
  ["une tablette", { width: 768, height: 1024 }],
  ["un grand téléphone tenu en largeur", { width: 932, height: 640 }],
] as const) {
  test.describe(nom, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test("pas de faux téléphone, plein écran", async ({ page }) => {
      await page.goto("/connexion");
      expect(await largeurAppareil(page)).toBe(viewport.width);
    });
  });
}

test.describe("sur un ordinateur", () => {
  test.use(ORDINATEUR);

  test("l'application s'affiche dans un écran de téléphone au centre", async ({ page }) => {
    await page.goto("/connexion");
    const boite = await page.getByTestId("appareil").boundingBox();
    expect(boite?.width).toBe(414);
    expect(boite?.x).toBe((1280 - 414) / 2);
    expect(boite?.height).toBe(844);
    expect(boite?.y).toBe((900 - 844) / 2);
  });

  test("seul l'intérieur du téléphone défile, et un nouvel écran repart du haut", async ({
    page,
  }) => {
    test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");
    await sInscrire(page, "cadre");
    await creerClub(page, "ESSAI PARCOURS CADRE");

    const interieur = page.getByTestId("appareil-ecran");
    await interieur.evaluate((element) => element.scrollTo(0, element.scrollHeight));
    expect(await interieur.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    // La page elle-même n'a rien à faire défiler.
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight - document.documentElement.clientHeight
      )
    ).toBeLessThanOrEqual(0);
    // La barre n'a pas bougé : le menu reste à portée en bas de page.
    await expect(page.getByTestId("bouton-menu")).toBeInViewport();

    await ouvrirMenu(page);
    await page.getByTestId("lien-effectif").click();
    await expect(page).toHaveURL(/\/effectif$/u);
    await expect.poll(() => interieur.evaluate((element) => element.scrollTop)).toBe(0);

    // Un PETIT défilement : le haut de l'écran suivant reste alors visible dans
    // la fenêtre, et Next croit n'avoir rien à remonter. L'écran d'arrivée est
    // long exprès : sur un écran court, le navigateur remonterait tout seul.
    await page.goto("/evaluations/tests/nouveau");
    await interieur.evaluate((element) => element.scrollTo(0, 60));
    await expect.poll(() => interieur.evaluate((element) => element.scrollTop)).toBe(60);
    await ouvrirMenu(page);
    await page.getByTestId("lien-parametres").click();
    await expect(page.getByTestId("saison-active")).toBeVisible();
    expect(
      await interieur.evaluate((element) => element.scrollHeight - element.clientHeight)
    ).toBeGreaterThan(60);
    await expect.poll(() => interieur.evaluate((element) => element.scrollTop)).toBe(0);
  });
});

test.describe("le menu", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test("fermé par défaut, il se déroule et se referme de trois façons", async ({ page }) => {
    await sInscrire(page, "menu");
    const bouton = page.getByTestId("bouton-menu");
    const menu = page.getByTestId("menu-application");

    await expect(menu).toHaveCount(0);
    await expect(bouton).toHaveAttribute("aria-expanded", "false");

    // 1. La touche Échap.
    await ouvrirMenu(page);
    await expect(bouton).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(bouton).toBeFocused();

    // 2. Toucher à côté.
    await ouvrirMenu(page);
    const taille = page.viewportSize();
    await page.mouse.click(10, (taille?.height ?? 600) - 10);
    await expect(menu).toHaveCount(0);

    // 3. Choisir une ligne, même celle de l'écran où l'on est.
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-accueil")).toHaveAttribute("aria-current", "page");
    await page.getByTestId("lien-accueil").click();
    await expect(menu).toHaveCount(0);
  });

  test("un compte sans club puis un responsable n'ont pas les mêmes lignes", async ({ page }) => {
    await sInscrire(page, "roles");
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-creer-club")).toBeVisible();
    await expect(page.getByTestId("lien-effectif")).toHaveCount(0);

    await creerClub(page, "ESSAI PARCOURS MENU");
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-effectif")).toBeVisible();
    await expect(page.getByTestId("lien-parametres")).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("lien-creer-club")).toHaveCount(0);
    await expect(page.getByTestId("deconnexion")).toBeInViewport();
  });

  test("le cercle XI ouvre les raccourcis, et chacun mène au bon écran (D81)", async ({ page }) => {
    await sInscrire(page, "cercle");
    await creerClub(page, "ESSAI PARCOURS CERCLE");
    await page.goto("/accueil");
    const cercle = page.getByTestId("bouton-xi");
    await expect(cercle).toBeInViewport();
    await expect(page.getByTestId("raccourcis")).toHaveCount(0);
    await expect(cercle).toHaveAttribute("aria-expanded", "false");

    // Le cercle reste petit, en bas au centre.
    const boite = await cercle.boundingBox();
    const taille = page.viewportSize();
    expect(boite?.width ?? 999).toBeLessThanOrEqual(64);
    expect(Math.abs((boite?.x ?? 0) + (boite?.width ?? 0) / 2 - (taille?.width ?? 0) / 2)).toBeLessThan(4);
    expect((boite?.y ?? 0) + (boite?.height ?? 0)).toBeGreaterThan((taille?.height ?? 0) - 40);

    // Les mêmes raccourcis et les mêmes adresses que l'ancienne barre du staff.
    const attendus = {
      accueil: "/accueil",
      calendrier: "/calendrier",
      entrainement: "/entrainement",
      effectif: "/effectif",
      statistiques: "/statistiques",
    };
    await cercle.click();
    await expect(cercle).toHaveAttribute("aria-expanded", "true");
    for (const [cle, adresse] of Object.entries(attendus)) {
      const lien = page.getByTestId(`raccourci-${cle}`);
      await expect(lien).toBeInViewport();
      await expect(lien).toHaveAttribute("href", adresse);
    }
    await expect(page.getByTestId("raccourci-accueil")).toHaveAttribute("aria-current", "page");
    if (process.env.CAPTURES_CERCLE !== undefined) {
      await page.screenshot({ path: `${process.env.CAPTURES_CERCLE}/cercle-ouvert.png` });
    }

    // Chaque raccourci ouvre son écran, et le cercle se referme.
    await page.keyboard.press("Escape");
    for (const [cle, adresse] of Object.entries(attendus)) {
      await page.getByTestId("bouton-xi").click();
      await page.getByTestId(`raccourci-${cle}`).click();
      await expect(page).toHaveURL(new RegExp(`${adresse}$`, "u"));
      await expect(page.getByTestId("raccourcis")).toHaveCount(0);
    }
    if (process.env.CAPTURES_CERCLE !== undefined) {
      await page.screenshot({ path: `${process.env.CAPTURES_CERCLE}/cercle-ferme.png` });
    }

    // Il se referme aussi avec Échap et en touchant à côté.
    await page.getByTestId("bouton-xi").click();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("raccourcis")).toHaveCount(0);
    await expect(page.getByTestId("bouton-xi")).toBeFocused();
    await page.getByTestId("bouton-xi").click();
    await page.mouse.click(20, 120);
    await expect(page.getByTestId("raccourcis")).toHaveCount(0);
  });
});
