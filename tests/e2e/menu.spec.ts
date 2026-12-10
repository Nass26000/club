import { expect, test } from "@playwright/test";

import { CONFIGURE, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * La navigation XI : dock mobile, menu circulaire et barre latérale sur ordinateur.
 */

/** `/demo` n'est ouvert qu'avec l'accès de démonstration allumé (D105). */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";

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

  test("l'accès de démonstration éteint : pas de menu de l'aperçu (D105)", async ({ page }) => {
    test.skip(DEMO_ALLUMEE, "accès de démonstration allumé sur ce poste");
    const reponse = await page.goto("/demo");
    expect(reponse?.status()).toBe(404);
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

  test("l'application utilise toute la fenêtre de l'ordinateur", async ({ page }) => {
    await page.goto("/connexion");
    const boite = await page.getByTestId("appareil").boundingBox();
    expect(boite?.width).toBe(1280);
    expect(boite?.x).toBe(0);
    expect(boite?.height).toBeGreaterThanOrEqual(900);
  });

  test("l'aperçu affiche une navigation latérale et un contenu large", async ({ page }) => {
    test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/demo");
    await expect(
      page.getByRole("complementary", { name: "Navigation principale" })
    ).toBeVisible();
    const ecran = await page.getByTestId("appareil-ecran").boundingBox();
    expect(ecran?.width).toBe(1440 - 248);
    expect(ecran?.x).toBe(248);
    await expect(
      page.getByRole("navigation", { name: "Accès rapide", exact: true })
    ).toBeHidden();
    await page
      .getByRole("navigation", { name: "Modules", exact: true })
      .getByRole("link", { name: "Effectif", exact: true })
      .click();
    await expect(page).toHaveURL(/\/demo\/effectif$/u);
    await expect(page.getByTestId("joueur")).toHaveCount(40);
    await expect(
      page
        .getByRole("navigation", { name: "Modules", exact: true })
        .getByRole("link", { name: "Vue d’ensemble" })
    ).not.toHaveAttribute("aria-current", "page");
  });

  test("la page défile, le menu reste accessible et la navigation remonte en haut", async ({
    page,
  }) => {
    test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
    await page.goto("/demo/effectif");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(page.getByTestId("bouton-xi")).toBeInViewport();
    await ouvrirMenu(page);
    await page.getByTestId("lien-evolution").click();
    await expect(page).toHaveURL(/\/demo\/evolution$/u);
    await expect(page.getByTestId("titre-module")).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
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

    // Le cercle XI occupe le dernier emplacement du dock mobile.
    const boite = await bouton.boundingBox();
    const taille = page.viewportSize();
    // Une cible de 52 px, supérieure au minimum tactile de 44 px.
    expect(boite?.width ?? 0).toBeGreaterThanOrEqual(50);
    expect(boite?.width ?? 999).toBeLessThanOrEqual(54);
    expect((boite?.x ?? 0) + (boite?.width ?? 0) / 2).toBeGreaterThan(
      (taille?.width ?? 0) * 0.75
    );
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

  test("sans club : quatre tuiles en arc au-dessus du XI, déconnexion comprise", async ({
    page,
  }) => {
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
        const separees =
          a.x + a.l <= b.x || b.x + b.l <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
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
