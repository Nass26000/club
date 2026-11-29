import { expect, test } from "@playwright/test";

import { tableExiste } from "../rls/aide";
import { CONFIGURE, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Entraînement (D74) : la catégorie qui remplace Présence, Bibliothèque de
 * tests et « Changer de club ou de rôle » dans le menu.
 *
 * Le staff programme un entraînement depuis l'écran ; il apparaît dans « À
 * venir », ouvre sa page (lieu, objectif, bilan, annulation) et revient à
 * l'écran Entraînement. Aucune trace de convocation ni de pointage.
 */

let tablesPretes: boolean | null = null;

function demain(): string {
  const date = new Date(Date.now() + 36 * 3600 * 1000);
  return date.toISOString().slice(0, 10);
}

test.describe("Entraînement", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    tablesPretes ??= await tableExiste("evenements");
    test.skip(!tablesPretes, "migration 0005 pas encore jouée");
  });

  test("le staff programme un entraînement, qui apparaît à venir", async ({ page }) => {
    await sInscrire(page, "entrainement");
    await creerClub(page, "ESSAI CLUB ENTRAINEMENT");

    // Le menu : Entraînement, et plus rien de l'ancienne présence.
    await page.goto("/accueil");
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-entrainement")).toBeVisible();
    for (const disparu of ["lien-presence", "lien-protocoles", "lien-contexte"]) {
      await expect(page.getByTestId(disparu)).toHaveCount(0);
    }
    await page.getByTestId("lien-entrainement").click();
    await expect(page).toHaveURL(/\/entrainement$/u);
    await expect(page.getByTestId("aucun-a-venir")).toBeVisible();

    // Programmer : le formulaire s'ouvre avec le type « Entraînement » déjà choisi.
    await page.getByTestId("programmer-entrainement").click();
    await expect(page.getByTestId("champ-type")).toHaveValue("seance");
    await expect(page.getByTestId("convoquer-toute")).toHaveCount(0);
    await page.getByTestId("champ-date").fill(demain());
    await page.getByTestId("champ-heure").fill("19:30");
    await page.getByTestId("champ-lieu").fill("Stade municipal");
    await page.getByTestId("champ-objectif").fill("Pressing à la perte");
    await page.getByTestId("creer-evenement").click();

    // Sa page : plus de convoqués ni de pointage ; le retour mène à Entraînement.
    await expect(page.getByTestId("titre-evenement")).toContainText("Entraînement");
    await expect(page.getByTestId("section-convoques")).toHaveCount(0);
    await expect(page.getByTestId("section-pointage")).toHaveCount(0);
    await expect(page.getByTestId("section-bilan")).toBeVisible();
    await page.getByTestId("retour-evenement").click();
    await expect(page).toHaveURL(/\/entrainement$/u);

    const carte = page.getByTestId("entrainements-a-venir").getByTestId("entrainement");
    await expect(carte).toHaveCount(1);
    await expect(carte).toContainText("19:30");
    await expect(carte).toContainText("Stade municipal");
    await expect(carte).toContainText("Pressing à la perte");

    // Il est aussi dans le calendrier du mois, sous le nom « Entraînement ».
    await page.goto(`/calendrier?mois=${demain().slice(0, 7)}`);
    await expect(page.getByTestId("evenement").filter({ hasText: "Stade municipal" })).toContainText("Entraînement");

    // Bilan puis annulation, depuis sa page.
    await page.goto("/entrainement");
    await carte.click();
    await page.getByTestId("champ-bilan").fill("Bonne intensité");
    await page.getByTestId("enregistrer-bilan").click();
    await expect(page.getByTestId("enregistre")).toBeVisible();
    await expect(page.getByTestId("champ-bilan")).toHaveValue("Bonne intensité");
    await page.getByTestId("basculer-annulation").click();
    await expect(page.getByTestId("evenement-annule")).toBeVisible();
    await page.getByTestId("retour-evenement").click();
    await expect(carte.getByTestId("etat-entrainement")).toHaveText("Annulé");

    // Rien ne dépasse en largeur sur un téléphone.
    const debordement = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(debordement).toBeLessThanOrEqual(0);

    // Les anciennes adresses n'existent plus.
    expect((await page.goto("/presence"))?.status()).toBe(404);
  });
});
