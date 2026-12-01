import { expect, type Page, test } from "@playwright/test";

import { CONFIGURE, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Captures de tous les écrans, à la taille d'un iPhone, pour comparer le
 * rendu au modèle (refonte visuelle D77). Ne tourne que si l'on demande les
 * captures : `CAPTURES_TOUT=<dossier>`. Sinon, le parcours est sauté.
 */

const DOSSIER = process.env.CAPTURES_TOUT;

function dansNJours(jours: number): string {
  return new Date(Date.now() + jours * 24 * 3600 * 1000).toISOString().slice(0, 10);
}

async function capturer(page: Page, nom: string): Promise<void> {
  await page.waitForLoadState("networkidle");
  // L'écran tel qu'on le voit (barre du bas en place), puis la page entière.
  await page.screenshot({ path: `${DOSSIER}/${nom}.png` });
  await page.screenshot({ path: `${DOSSIER}/${nom}-entier.png`, fullPage: true });
}

async function programmer(page: Page, type: string, jours: number): Promise<string> {
  await page.goto(`/evenements/nouveau?type=${type}`);
  await page.getByTestId("champ-type").selectOption(type);
  await page.getByTestId("champ-date").fill(dansNJours(jours));
  await page.getByTestId("champ-heure").fill(type === "match" ? "15:00" : "19:30");
  if (type === "match") await page.getByTestId("champ-adversaire").fill("Adversaire");
  await page.getByTestId("creer-evenement").click();
  await expect(page.getByTestId("titre-evenement")).toBeVisible();
  return page.url();
}

test.describe("Captures de tous les écrans", () => {
  test.skip(!CONFIGURE || DOSSIER === undefined, "captures non demandées (CAPTURES_TOUT)");
  test.setTimeout(300_000);

  test("chaque écran, à 390 px", async ({ page }) => {
    await page.goto("/connexion");
    await capturer(page, "01-connexion");

    await sInscrire(page, "captures");
    await creerClub(page, "CLUB CAPTURES");
    await capturer(page, "02-club-parametres");

    const entrainement = await programmer(page, "seance", 2);
    await capturer(page, "03-evenement-entrainement");
    const match = await programmer(page, "match", 4);
    await capturer(page, "04-evenement-match");
    await page.goto(`${match}/feuille`);
    await capturer(page, "05-feuille-de-match");
    await page.goto(`${entrainement}`);

    const ecrans: [string, string][] = [
      ["06-accueil", "/accueil"],
      ["07-calendrier", "/calendrier"],
      ["08-entrainement", "/entrainement"],
      ["09-exercices", "/entrainement/exercices"],
      ["10-exercice-nouveau", "/entrainement/exercices/nouveau"],
      ["11-evenement-nouveau", "/evenements/nouveau"],
      ["12-effectif", "/effectif"],
      ["13-evaluations", "/evaluations"],
      ["14-evaluations-tests", "/evaluations/tests"],
      ["15-evaluation-nouvelle", "/evaluations/nouvelle"],
      ["16-statistiques", "/statistiques"],
      ["17-labo-video", "/labo/video"],
    ];
    for (const [nom, adresse] of ecrans) {
      await page.goto(adresse);
      await capturer(page, nom);
    }

    await page.goto("/accueil");
    await ouvrirMenu(page);
    await page.screenshot({ path: `${DOSSIER}/18-menu.png` });
  });
});
