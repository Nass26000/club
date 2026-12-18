import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "@playwright/test";

/**
 * Le pouls au doigt (D137), dans la maquette `/demo/sante`. La caméra est une
 * fausse caméra de Chromium qui « filme » un doigt rouge battant à 72 bpm
 * (une vidéo fabriquée ici, jamais versionnée). Le flash n'existe pas sur
 * cette caméra : l'écran doit le dire, et mesurer quand même.
 */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";
const BPM = 72;

/** Une vidéo Y4M de 40 s : un rouge fort, qui baisse un peu à chaque battement. */
function fabriquerDoigt(): string {
  const dossier = join(process.cwd(), "test-results", "pouls");
  mkdirSync(dossier, { recursive: true });
  const chemin = join(dossier, `doigt-${BPM}.y4m`);
  const [largeur, hauteur, images] = [64, 48, 40 * 30];
  const morceaux: Buffer[] = [Buffer.from(`YUV4MPEG2 W${largeur} H${hauteur} F30:1 Ip A1:1 C420jpeg\n`)];
  const periode = 60 / BPM;
  for (let n = 0; n < images; n += 1) {
    const t = n / 30;
    const d = t % periode;
    const creux = Math.exp(-((d - 0.08) ** 2) / 0.004) + 0.3 * Math.exp(-((d - 0.3) ** 2) / 0.006);
    const [r, g, b] = [205 - 25 * creux, 20, 12];
    const y = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    const u = Math.round(-0.1687 * r - 0.3313 * g + 0.5 * b + 128);
    const v = Math.round(0.5 * r - 0.4187 * g - 0.0813 * b + 128);
    morceaux.push(Buffer.from("FRAME\n"));
    morceaux.push(Buffer.alloc(largeur * hauteur, y));
    morceaux.push(Buffer.alloc((largeur * hauteur) / 4, u));
    morceaux.push(Buffer.alloc((largeur * hauteur) / 4, v));
  }
  writeFileSync(chemin, Buffer.concat(morceaux));
  return chemin;
}

// La fausse caméra se règle au lancement du navigateur : pour tout ce fichier.
test.use({
  permissions: ["camera"],
  launchOptions: {
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      `--use-file-for-fake-video-capture=${DEMO_ALLUMEE ? fabriquerDoigt() : "/dev/null"}`,
    ],
  },
});

test.describe("Pouls au doigt (maquette, D137)", () => {
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");

  test("mesure 72 bpm avec sa marge, rien ne part au serveur, la caméra s'éteint", async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto("/demo/sante");
    await expect(page.getByTestId("activer-sante")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("accord-sante").check();
    await page.getByTestId("activer").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Ton suivi santé est activé.");

    const carte = page.getByTestId("pouls");
    await expect(carte).toBeVisible();
    await expect(carte.getByTestId("pouls-pas-medical")).toContainText("pas un appareil médical");
    await expect(carte.getByTestId("pouls-prive")).toContainText("jamais gardée");

    const envois: string[] = [];
    page.on("request", (requete) => {
      if (requete.method() !== "GET") envois.push(requete.url());
    });

    // Arrêter en cours de route : rien n'est gardé, la caméra s'éteint.
    await carte.getByTestId("mesurer-pouls").click();
    await expect(carte.getByTestId("doigt-pouls")).toHaveText("Doigt bien posé", { timeout: 15_000 });
    await carte.getByTestId("arreter-pouls").click();
    await expect(carte.getByTestId("avis-pouls")).toContainText("Mesure arrêtée");
    await expect(carte.getByTestId("apercu-pouls")).toHaveJSProperty("srcObject", null);

    // La vraie mesure : 30 secondes.
    await carte.getByTestId("mesurer-pouls").click();
    await expect(carte.getByTestId("reste-pouls")).toBeVisible({ timeout: 15_000 });
    await expect(carte.getByTestId("pouls-sans-flash")).toBeVisible();
    await expect(carte.getByTestId("courbe-pouls").locator("polyline")).toHaveCount(1, { timeout: 10_000 });
    await expect(carte.getByTestId("reste-pouls")).toHaveText("24 s", { timeout: 15_000 });
    await carte.getByTestId("arreter-pouls").scrollIntoViewIfNeeded();
    await page.screenshot({ path: "docs/maquettes/D137-pouls-mesure.jpg", quality: 80 });

    await expect(carte.getByTestId("resultat-pouls")).toBeVisible({ timeout: 45_000 });
    const bpm = Number(await carte.getByTestId("bpm-pouls").innerText());
    expect(bpm).toBeGreaterThanOrEqual(BPM - 3);
    expect(bpm).toBeLessThanOrEqual(BPM + 3);
    await expect(carte.getByTestId("resultat-pouls")).toContainText("bpm ±");
    await expect(carte.getByTestId("apercu-pouls")).toHaveJSProperty("srcObject", null);
    await carte.getByTestId("resultat-pouls").scrollIntoViewIfNeeded();
    await page.screenshot({ path: "docs/maquettes/D137-pouls-resultat.jpg", quality: 80 });

    await carte.getByTestId("enregistrer-pouls").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Mesure du pouls enregistrée.");
    await expect(carte.getByTestId("mesure-pouls-gardee")).toHaveCount(1);
    await expect(carte.getByTestId("mesure-pouls-gardee")).toContainText(`${bpm} bpm ±`);

    // Gardé dans le téléphone, rien envoyé.
    const garde = await page.evaluate(() => localStorage.getItem("clubxi.sante.v1.maquette.maquette"));
    expect(JSON.parse(garde ?? "{}").pouls).toHaveLength(1);
    expect(envois).toEqual([]);

    // Relu après rechargement, puis effacé avec tout le reste.
    await page.reload();
    await expect(page.getByTestId("mesure-pouls-gardee")).toHaveCount(1, { timeout: 30_000 });
    await page.getByTestId("effacer-sante").locator("summary").click();
    await page.getByTestId("confirmer-effacer-sante").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Ton suivi santé est effacé.");
    expect(await page.evaluate(() => localStorage.getItem("clubxi.sante.v1.maquette.maquette"))).toBeNull();
  });

  test("arrêtée pendant l'ouverture de la caméra, ou écran masqué : la caméra s'éteint vraiment", async ({ page }) => {
    test.setTimeout(90_000);
    // La caméra met 2 s à s'ouvrir ; chaque flux ouvert est noté pour vérifier qu'il est coupé.
    await page.addInitScript(() => {
      const ouvrir = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      const flux: MediaStream[] = [];
      Object.assign(window, { __flux: flux });
      navigator.mediaDevices.getUserMedia = async (contraintes) => {
        await new Promise((fin) => setTimeout(fin, 2000));
        const ouvert = await ouvrir(contraintes);
        flux.push(ouvert);
        return ouvert;
      };
    });
    const toutesCoupees = () =>
      page.evaluate(() =>
        (window as unknown as { __flux: MediaStream[] }).__flux.flatMap((f) => f.getTracks()).every((p) => p.readyState === "ended")
      );
    const ouverts = () => page.evaluate(() => (window as unknown as { __flux: MediaStream[] }).__flux.length);

    await page.goto("/demo/sante");
    await expect(page.getByTestId("activer-sante")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("accord-sante").check();
    await page.getByTestId("activer").click();
    const carte = page.getByTestId("pouls");

    // « Arrêter » pendant « J'ouvre la caméra… ».
    await carte.getByTestId("mesurer-pouls").click();
    await expect(carte.getByTestId("mesure-pouls")).toContainText("J'ouvre la caméra");
    await carte.getByTestId("arreter-pouls").click();
    await expect(carte.getByTestId("avis-pouls")).toContainText("Mesure arrêtée");
    await expect.poll(ouverts, { timeout: 10_000 }).toBe(1);
    await expect.poll(toutesCoupees).toBe(true);
    await page.waitForTimeout(1_000);
    await expect(carte.getByTestId("mesurer-pouls")).toBeVisible();
    await expect(carte.getByTestId("reste-pouls")).toHaveCount(0);

    // L'écran se masque pendant une mesure.
    await carte.getByTestId("mesurer-pouls").click();
    await expect(carte.getByTestId("reste-pouls")).toBeVisible({ timeout: 15_000 });
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(carte.getByTestId("avis-pouls")).toContainText("Mesure arrêtée");
    await expect.poll(toutesCoupees).toBe(true);
    await expect(carte.getByTestId("apercu-pouls")).toHaveJSProperty("srcObject", null);
  });
});
