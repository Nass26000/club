import { type BrowserContext, expect, type Page, test } from "@playwright/test";

import { sansVisiteQuete } from "./aide";

/**
 * La course à pied suivie au GPS (D131), sur la maquette : la position est
 * simulée par le navigateur (aucune vraie position), elle avance de 11 m par
 * seconde vers le nord. Tout reste dans le téléphone (localStorage).
 */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";
const M_LAT = 1 / 111_195;

async function avancer(
  context: BrowserContext,
  page: Page,
  depart: { lat: number },
  secondes: number
) {
  for (let s = 0; s < secondes; s += 1) {
    depart.lat += 11 * M_LAT;
    await context.setGeolocation({ latitude: depart.lat, longitude: 2.25, accuracy: 5 });
    await page.waitForTimeout(1000);
  }
}

function nombre(texte: string): number {
  return Number(texte.replace(",", ".").replace(/[^\d.]/gu, ""));
}

test.describe("XI Quête : la course à pied au GPS (D131)", () => {
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
  test.beforeEach(async ({ page, context }) => {
    await sansVisiteQuete(page);
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 48.85, longitude: 2.25, accuracy: 5 });
  });

  test("départ, pause, appui long sur Terminer, bilan, Enregistrer ; le footing du jour se coche", async ({
    page,
    context,
  }) => {
    test.setTimeout(180_000);
    // Le footing de la quête du jour, s'il y en a un (le samedi, il n'y en a pas).
    await page.goto("/demo/quete?onglet=aujourdhui");
    await expect(page.getByTestId("quete-du-jour")).toBeVisible();
    const lien = page.getByTestId("lancer-course");
    const numero =
      (await lien.count()) > 0
        ? new URL(
            (await lien.first().getAttribute("href")) ?? "",
            "http://exemple.test"
          ).searchParams.get("n")
        : null;

    // Un objectif court (500 m en 14 min) pour que le test dure moins d'une minute.
    await page.goto(`/demo/quete/course?n=${numero ?? "93"}&km=0.5&min=14`);
    await expect(page.getByTestId("etat-gps")).toContainText("GPS prêt", { timeout: 20_000 });
    await expect(page.getByTestId("course-objectif")).toContainText("0,5 km en 14 min");
    await page.getByTestId("demarrer-course").click();
    const position = { lat: 48.85 };
    await avancer(context, page, position, 12);
    expect(nombre(await page.getByTestId("course-distance").innerText())).toBeGreaterThan(0.08);
    await expect(page.getByTestId("course-allure")).not.toHaveText("-:--");

    // Pause : le chrono et la distance s'arrêtent.
    await page.getByTestId("pause-course").click();
    const duree = await page.getByTestId("course-duree").innerText();
    await avancer(context, page, position, 3);
    await expect(page.getByTestId("course-duree")).toHaveText(duree);
    await page.getByTestId("reprendre-course").click();

    // Un rechargement de la page : la course reprend où elle en était.
    await avancer(context, page, position, 6);
    await page.reload();
    await expect(page.getByTestId("course-reprise")).toBeVisible();
    await expect(page.getByTestId("terminer-course")).toBeVisible();
    await avancer(context, page, position, 40);

    // Un appui court ne termine pas ; une seconde, si.
    const terminer = page.getByTestId("terminer-course");
    await terminer.hover();
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.mouse.up();
    await expect(page.getByTestId("bilan-course")).toHaveCount(0);
    await page.mouse.down();
    await page.waitForTimeout(1400);
    await page.mouse.up();

    await expect(page.getByTestId("bilan-course")).toBeVisible();
    await expect(page.getByTestId("titre-bilan")).toContainText("Course à pied");
    expect(nombre(await page.getByTestId("bilan-distance").innerText())).toBeGreaterThan(0.5);
    await expect(page.getByTestId("bilan-objectif")).toContainText("Objectif atteint");
    // Ni calories, ni fréquence cardiaque (D127, choix du 17 décembre).
    await expect(page.getByTestId("bilan-course")).not.toContainText(
      /kcal|bpm|calorie|cardiaque/iu
    );

    await page.getByTestId("enregistrer-course").click();
    await expect(page).toHaveURL(/\/demo\/quete$/u);
    const garde = await page.evaluate(() =>
      window.localStorage.getItem("clubxi.course.v1.demo.demo")
    );
    expect(JSON.parse(garde ?? "{}").courses).toHaveLength(1);
    if (numero !== null) {
      await expect(page.getByTestId("lancer-course").first()).toContainText("objectif atteint");
      const ligne = page.getByTestId("lancer-course").first().locator("xpath=..");
      await expect(ligne.locator('input[name="exercice"]')).toBeChecked();
    }
  });

  test("la position n'est ouverte qu'à la page de la course (D131)", async ({ request }) => {
    const course = await request.get("/demo/quete/course");
    expect(course.headers()["permissions-policy"]).toContain("geolocation=(self)");
    const quete = await request.get("/demo/quete");
    expect(quete.headers()["permissions-policy"]).toContain("geolocation=()");
  });

  test("Supprimer au bilan : rien n'est gardé dans le téléphone", async ({ page, context }) => {
    test.setTimeout(60_000);
    await page.goto("/demo/quete/course");
    await expect(page.getByTestId("course-objectif")).toContainText("Course libre");
    await expect(page.getByTestId("etat-gps")).toContainText("GPS prêt", { timeout: 20_000 });
    await page.getByTestId("demarrer-course").click();
    await avancer(context, page, { lat: 48.85 }, 5);
    await page.getByTestId("terminer-course").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("bilan-course")).toBeVisible();
    await expect(page.getByTestId("bilan-objectif")).toHaveCount(0);
    await page.getByTestId("supprimer-course").click();
    await page.getByTestId("confirmer-supprimer-course").click();
    await expect(page.getByTestId("demarrer-course")).toBeVisible();
    expect(
      await page.evaluate(() => window.localStorage.getItem("clubxi.course.v1.demo.demo"))
    ).toBeNull();
  });
});
