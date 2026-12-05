import { expect, test } from "@playwright/test";

import { CONFIGURE, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Le menu du cercle XI (D90, il remplace le ☰ de D64) et l'écran de téléphone.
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
    await expect(page.getByTestId("bouton-xi")).toHaveCount(0);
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
    // Un iPhone 12 Pro Max (D91) : 428 px d'écran et 12 px de bord de chaque côté ;
    // 950 px de haut (926 + les bords), ramenés à la fenêtre (900 − 2 × 16).
    expect(boite?.width).toBe(452);
    expect(boite?.x).toBe((1280 - 452) / 2);
    expect(boite?.height).toBe(868);
    expect(boite?.y).toBe((900 - 868) / 2);
  });

  test("dans une fenêtre assez haute, le téléphone a la taille d'un iPhone 12 Pro Max", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/connexion");
    const ecran = await page.getByTestId("appareil-ecran").boundingBox();
    expect(ecran?.width).toBe(428);
    expect(ecran?.height).toBe(926);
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
    // Le cercle XI n'a pas bougé : le menu reste à portée en bas de l'écran.
    await expect(page.getByTestId("bouton-xi")).toBeInViewport();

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

/** Les boîtes des icônes (le carré arrondi) de toutes les tuiles ouvertes. */
async function boitesDesTuiles(page: import("@playwright/test").Page) {
  return page.locator(".tuile-icone").evaluateAll((elements) =>
    elements.map((element) => {
      const boite = element.getBoundingClientRect();
      return { x: boite.x, y: boite.y, l: boite.width, h: boite.height };
    })
  );
}

test.describe("le menu du cercle XI", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test("fermé par défaut, il s'ouvre au XI et se referme de trois façons", async ({ page }) => {
    await sInscrire(page, "menu");
    const bouton = page.getByTestId("bouton-xi");
    const menu = page.getByTestId("menu-application");

    // Plus de ☰ en haut : le cercle XI est le seul menu (D90).
    await expect(page.getByTestId("bouton-menu")).toHaveCount(0);
    await expect(menu).toHaveCount(0);
    await expect(bouton).toHaveAttribute("aria-expanded", "false");

    // Le cercle reste petit, en bas au centre.
    const boite = await bouton.boundingBox();
    const taille = page.viewportSize();
    // 5 rem (80 px) : agrandi d'un tiers le 5 déc. 2026 (avant : 3,75 rem, 60 px).
    expect(boite?.width ?? 0).toBeGreaterThanOrEqual(78);
    expect(boite?.width ?? 999).toBeLessThanOrEqual(82);
    expect(Math.abs((boite?.x ?? 0) + (boite?.width ?? 0) / 2 - (taille?.width ?? 0) / 2)).toBeLessThan(4);
    expect((boite?.y ?? 0) + (boite?.height ?? 0)).toBeGreaterThan((taille?.height ?? 0) - 40);

    // 1. La touche Échap : la main revient au XI.
    await ouvrirMenu(page);
    await expect(bouton).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(bouton).toBeFocused();

    // 2. Toucher à côté.
    await ouvrirMenu(page);
    await page.mouse.click(8, (taille?.height ?? 600) / 2);
    await expect(menu).toHaveCount(0);

    // 3. Choisir une tuile, même celle de l'écran où l'on est.
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-accueil")).toHaveAttribute("aria-current", "page");
    await page.getByTestId("lien-accueil").click();
    await expect(menu).toHaveCount(0);
  });

  test("sans club : quatre tuiles en arc au-dessus du XI, déconnexion comprise", async ({ page }) => {
    await sInscrire(page, "roles");
    await ouvrirMenu(page);
    await expect(page.getByTestId("menu-cercle")).toHaveAttribute("data-mode", "arc");
    await expect(page.getByTestId("lien-creer-club")).toBeInViewport();
    await expect(page.getByTestId("lien-effectif")).toHaveCount(0);
    await expect(page.getByTestId("deconnexion")).toBeInViewport();
    await expect(page.getByTestId("email-personne")).toBeVisible();
    // Toutes au-dessus du XI.
    const xi = await page.getByTestId("bouton-xi").boundingBox();
    for (const tuile of await boitesDesTuiles(page)) {
      expect(tuile.y + tuile.h).toBeLessThan((xi?.y ?? 0) + (xi?.height ?? 0));
    }
    if (process.env.CAPTURES_CERCLE !== undefined) {
      await page.screenshot({ path: `${process.env.CAPTURES_CERCLE}/arc-sans-club.png` });
    }
  });

  test("responsable : toutes ses tuiles en cercle complet, sans chevauchement, chacune au bon écran", async ({
    page,
  }) => {
    // Onze écrans ouverts l'un après l'autre : chacun compile au premier passage.
    test.setTimeout(240_000);
    await sInscrire(page, "cercle");
    await creerClub(page, "ESSAI PARCOURS CERCLE");
    await page.goto("/accueil");
    await ouvrirMenu(page);
    await expect(page.getByTestId("menu-cercle")).toHaveAttribute("data-mode", "cercle");
    // Au milieu, le grand XI referme ; celui du bas s'efface.
    await expect(page.getByTestId("fermer-menu")).toBeVisible();

    const attendus = {
      accueil: "/accueil",
      effectif: "/effectif",
      statistiques: "/statistiques", // range aussi Calendrier et Classement (D98)
      actus: "/club/actus", // D96
      entrainement: "/entrainement",
      evaluations: "/evaluations/tests",
      quete: "/quete",
      labo: "/labo/video",
      shorts: "/club/shorts",
      parametres: "/club/parametres",
    };
    for (const [cle, adresse] of Object.entries(attendus)) {
      const lien = page.getByTestId(`lien-${cle}`);
      await expect(lien).toBeInViewport({ ratio: 0.99 });
      await expect(lien).toHaveAttribute("href", adresse);
    }
    await expect(page.getByTestId("deconnexion")).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByTestId("lien-accueil")).toHaveAttribute("aria-current", "page");

    // Deux tuiles ne se touchent jamais.
    await page.waitForTimeout(600); // la fin de l'ouverture
    const tuiles = await boitesDesTuiles(page);
    expect(tuiles).toHaveLength(Object.keys(attendus).length + 1); // + Déconnexion
    for (let i = 0; i < tuiles.length; i += 1) {
      for (let j = i + 1; j < tuiles.length; j += 1) {
        const a = tuiles[i]!;
        const b = tuiles[j]!;
        const separees = a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(separees, `tuiles ${i} et ${j}`).toBe(true);
      }
    }
    if (process.env.CAPTURES_CERCLE !== undefined) {
      await page.screenshot({ path: `${process.env.CAPTURES_CERCLE}/cercle-responsable.png` });
    }

    // Au clavier, le focus fait le tour des tuiles puis du grand XI ; le sortir du
    // menu le referme (il ne se perd pas derrière le voile).
    await page.getByTestId("deconnexion").focus();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("fermer-menu")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("menu-application")).toHaveCount(0);
    await ouvrirMenu(page);

    // Le grand XI du centre referme, et rend la main au XI du bas.
    await page.getByTestId("fermer-menu").click();
    await expect(page.getByTestId("menu-application")).toHaveCount(0);
    await expect(page.getByTestId("bouton-xi")).toBeFocused();

    // Chaque tuile ouvre son écran, et le cercle se referme.
    for (const [cle, adresse] of Object.entries(attendus)) {
      await ouvrirMenu(page);
      await page.getByTestId(`lien-${cle}`).click();
      // Au premier passage, le serveur de développement compile l'écran : plus de 5 s.
      await expect(page).toHaveURL(new RegExp(`${adresse}$`, "u"), { timeout: 30_000 });
      await expect(page.getByTestId("menu-application")).toHaveCount(0);
    }
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-parametres")).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("lien-creer-club")).toHaveCount(0);
  });
});
