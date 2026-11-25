import { join } from "node:path";

import { expect, test } from "@playwright/test";

const FIXTURES = join(process.cwd(), "tests/fixtures");

test.describe("laboratoire vidéo (E17, prototype)", () => {
  test("mesure une détente sur la vidéo d'exemple à 240 images/s", async ({ page }) => {
    await page.goto("/labo/video");

    await page.getByTestId("fichier-video").setInputFiles(join(FIXTURES, "detente-240ips.mp4"));

    // La cadence est lue dans le fichier, pas devinée.
    await expect(page.getByTestId("cadence-enregistrement")).toContainText("240");
    await expect(page.getByTestId("nombre-images")).toContainText("264");
    await expect(page.getByTestId("erreur-video")).toHaveCount(0);

    // Avance image par image.
    await expect(page.getByTestId("image-courante")).toHaveText("0");
    for (let pas = 0; pas < 10; pas++) {
      await page.getByTestId("image-suivante").click();
    }
    await expect(page.getByTestId("image-courante")).toHaveText("10");

    await page.getByTestId("marquer-decollage").click();
    await expect(page.getByTestId("marque-decollage")).toHaveText("10");

    for (let pas = 0; pas < 20; pas++) {
      await page.getByTestId("image-suivante").click();
    }
    await expect(page.getByTestId("image-courante")).toHaveText("30");

    await page.getByTestId("marquer-atterrissage").click();
    await expect(page.getByTestId("marque-atterrissage")).toHaveText("30");

    // 20 images à 240 images/s = 0,083 s ; h = g·t²/8 = 0,9 cm.
    await expect(page.getByTestId("temps-de-vol")).toHaveText("0,083 s ± 0,009 s");
    await expect(page.getByTestId("hauteur")).toHaveText("0,9 cm ± 0,2 cm");

    // Le retour en arrière marche aussi.
    await page.getByTestId("image-precedente").click();
    await expect(page.getByTestId("image-courante")).toHaveText("29");
  });

  test("refuse une vidéo à 30 images/s en affichant la cadence lue", async ({ page }) => {
    await page.goto("/labo/video");

    await page
      .getByTestId("fichier-video")
      .setInputFiles(join(FIXTURES, "video-ordinaire-30ips.mp4"));

    await expect(page.getByTestId("cadence-enregistrement")).toContainText("30");
    await expect(page.getByTestId("erreur-video")).toContainText(
      "30 images/s : trop lent pour mesurer une détente."
    );
    await expect(page.getByTestId("marquer-decollage")).toBeDisabled();
  });

  test("refuse un fichier dont la cadence n'est pas lisible, sans la deviner", async ({
    page,
  }) => {
    await page.goto("/labo/video");

    await page.getByTestId("fichier-video").setInputFiles({
      name: "pas-une-video.mp4",
      mimeType: "video/mp4",
      buffer: Buffer.from("ceci n'est pas une vidéo"),
    });

    await expect(page.getByTestId("erreur-video")).toContainText("Cadence inconnue");
    await expect(page.getByTestId("panneau-cadence")).toHaveCount(0);
  });

  test("refuse un atterrissage marqué avant le décollage", async ({ page }) => {
    await page.goto("/labo/video");

    await page.getByTestId("fichier-video").setInputFiles(join(FIXTURES, "detente-240ips.mp4"));
    await expect(page.getByTestId("cadence-enregistrement")).toContainText("240");

    // On marque l'atterrissage à l'image 5, puis le décollage à l'image 10 :
    // l'atterrissage se retrouve AVANT le décollage.
    for (let pas = 0; pas < 5; pas++) {
      await page.getByTestId("image-suivante").click();
    }
    await page.getByTestId("marquer-atterrissage").click();
    for (let pas = 0; pas < 5; pas++) {
      await page.getByTestId("image-suivante").click();
    }
    await page.getByTestId("marquer-decollage").click();

    await expect(page.getByTestId("erreur-marques")).toContainText(
      "L'atterrissage doit venir après le décollage."
    );
    await expect(page.getByTestId("hauteur")).toHaveCount(0);
  });
});
