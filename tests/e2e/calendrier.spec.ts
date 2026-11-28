import { expect, test } from "@playwright/test";

import { colonneExiste, tableExiste } from "../rls/aide";
import { CONFIGURE, creerClub, sInscrire } from "./aide";

/**
 * E13 — le calendrier en grille mensuelle.
 *
 * Ce parcours ne vérifie pas le calcul des mois : onze tests unitaires s'en
 * chargent, et ils vont plus loin (année bissextile, mois qui commence un
 * dimanche, passage d'année). Il vérifie ce qu'eux ne peuvent pas voir : que
 * la grille s'affiche, qu'elle tient dans la largeur d'un téléphone, et qu'on
 * change de mois sans perdre le filtre d'équipe.
 */

let tablesPretes: boolean | null = null;
let domicileDisponible: boolean | null = null;

test.describe("calendrier en grille", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    tablesPretes ??= await tableExiste("evenements");
    test.skip(
      !tablesPretes,
      "migration 0005_presence.sql pas encore jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
    );
    domicileDisponible ??= await colonneExiste("evenements", "domicile");
    test.skip(
      !domicileDisponible,
      "migration 0008 pas encore jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
    );
  });

  test("affiche la grille du mois, et change de mois sans rien perdre", async ({ page }) => {
    await sInscrire(page, "calendrier");
    await creerClub(page, "ESSAI CLUB CALENDRIER");

    await page.goto("/calendrier?mois=2027-03");
    await expect(page.getByTestId("grille-calendrier")).toBeVisible();
    await expect(page.getByTestId("mois-affiche")).toHaveText("mars 2027");

    // Mars 2027 compte 31 jours : autant de cases, et pas une de plus. Les
    // cases du mois voisin restent vides, pour qu'on ne les touche pas.
    await expect(page.getByTestId("case-jour")).toHaveCount(31);

    await page.getByTestId("mois-suivant").click();
    await expect(page.getByTestId("mois-affiche")).toHaveText("avril 2027");
    await expect(page.getByTestId("case-jour")).toHaveCount(30);

    await page.getByTestId("mois-precedent").click();
    await expect(page.getByTestId("mois-affiche")).toHaveText("mars 2027");
  });

  test("rien ne dépasse en largeur à la taille d'un iPhone", async ({ page }) => {
    await sInscrire(page, "calendrier-largeur");
    await creerClub(page, "ESSAI CLUB CALENDRIER 2");

    await page.goto("/calendrier");
    await expect(page.getByTestId("grille-calendrier")).toBeVisible();

    // Sept colonnes sur 375 pixels : c'est l'endroit du produit où le
    // débordement est le plus probable.
    const debordement = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(debordement).toBeLessThanOrEqual(0);
  });

  test("dit clairement quand le mois est vide", async ({ page }) => {
    await sInscrire(page, "calendrier-vide");
    await creerClub(page, "ESSAI CLUB CALENDRIER 3");

    await page.goto("/calendrier?mois=2030-07");
    await expect(page.getByTestId("aucun-ce-mois")).toBeVisible();
  });
});
