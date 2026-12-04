import { expect, test, type Page } from "@playwright/test";

import { tableExiste } from "../rls/aide";
import { compteJetable, CONFIGURE, creerClub, sInscrire } from "./aide";

/**
 * D86, D87 puis D88 — l'espace supporter, avec son compte à lui.
 *   · sans compte, on arrive sur la connexion de l'espace supporter ;
 *   · le responsable publie le club (personne n'écrit d'actu : D88) ;
 *   · un supporter s'inscrit (case 15 ans), choisit le club, ouvre Actus
 *     (Actu club, Actu football), puis supprime son compte.
 */

let migration18: boolean | null = null;
let migration20: boolean | null = null;

/** Une vraie petite vidéo WebM (1,5 s), filmée par le navigateur d'une toile qui change de couleur. */
async function petiteVideo(page: Page): Promise<Buffer> {
  const octets = await page.evaluate(async () => {
    const toile = document.createElement("canvas");
    toile.width = 180;
    toile.height = 320;
    const dessin = toile.getContext("2d");
    const flux = toile.captureStream(15);
    const enregistreur = new MediaRecorder(flux, { mimeType: "video/webm" });
    const morceaux: Blob[] = [];
    enregistreur.ondataavailable = (evenement) => morceaux.push(evenement.data);
    const fini = new Promise((resoudre) => (enregistreur.onstop = resoudre));
    enregistreur.start();
    for (let image = 0; image < 22; image += 1) {
      if (dessin !== null) {
        dessin.fillStyle = image % 2 === 0 ? "#5AF502" : "#050A09";
        dessin.fillRect(0, 0, 180, 320);
      }
      await new Promise((resoudre) => setTimeout(resoudre, 70));
    }
    enregistreur.stop();
    await fini;
    return Array.from(new Uint8Array(await new Blob(morceaux).arrayBuffer()));
  });
  return Buffer.from(octets);
}

test.describe("espace supporter (D86, D87)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    migration18 ??= await tableExiste("supporters");
    migration20 ??= await tableExiste("shorts");
  });

  test("sans compte, l'espace supporter demande de se connecter", async ({ page }) => {
    await page.goto("/supporter");
    // Au premier passage, le serveur de développement compile la page : plus de 5 s.
    await expect(page).toHaveURL(/\/supporter\/connexion$/u, { timeout: 20_000 });
    await expect(page.getByTestId("titre-supporter")).toBeVisible();

    await page.goto("/connexion");
    await page.getByTestId("lien-supporter").click();
    await expect(page).toHaveURL(/\/supporter\/connexion$/u, { timeout: 20_000 });
    await page.getByTestId("espace-du-club").click();
    await expect(page).toHaveURL(/\/connexion$/u);
  });

  test("le club publie, un supporter inscrit ouvre ses actus puis supprime son compte", async ({
    page,
    browser,
  }) => {
    test.skip(migration18 !== true, "migration 0018_supporter_compte.sql pas encore jouée");
    const nomClub = `ESSAI CLUB FANS ${Date.now()}`;

    // Le responsable : club, numéro d'affiliation, publication.
    await sInscrire(page, "resp-fans");
    await creerClub(page, nomClub);
    await page.getByTestId("champ-affiliation").fill("123456");
    await page.getByTestId("enregistrer-fiche").click();
    await expect(page.getByTestId("champ-affiliation")).toHaveValue("123456");
    await page.getByTestId("basculer-supporter").click();
    await expect(page.getByTestId("supporter-confirme")).toBeVisible();

    // Les Shorts (D89) : le responsable envoie une petite vidéo, case « accord » cochée.
    if (migration20 === true) {
      await page.goto("/club/shorts");
      await page.getByTestId("fichier-short").setInputFiles({
        name: "essai.webm",
        mimeType: "video/webm",
        buffer: await petiteVideo(page),
      });
      await expect(page.getByTestId("duree-short")).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId("publier-short")).toBeDisabled();
      await page.getByTestId("case-accord-image").check();
      await page.getByTestId("publier-short").click();
      await expect(page.getByTestId("short-publie")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("short-du-club")).toHaveCount(1);
    }

    // Le supporter, dans un autre navigateur.
    const contexte = await browser.newContext();
    const fan = await contexte.newPage();
    const compte = compteJetable("fan");
    await fan.goto("/supporter/connexion");
    await expect(async () => {
      await fan.getByTestId("onglet-inscription").click();
      await expect(fan.getByTestId("case-quinze-ans")).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 60_000 });
    await fan.getByLabel("Nom et prénom").fill(compte.nom);
    await fan.getByLabel("Adresse e-mail").fill(compte.email);
    await fan.getByLabel("Mot de passe").fill(compte.motDePasse);
    // Sans la case « 15 ans ou plus », pas de compte.
    await fan.getByTestId("envoyer").click();
    await expect(fan.getByTestId("erreur")).toBeVisible();
    await fan.getByTestId("case-quinze-ans").check();
    await fan.getByTestId("envoyer").click();
    await expect(fan).toHaveURL(/\/supporter\/choisir/u, { timeout: 20_000 });

    await fan.getByTestId("recherche-club").fill(nomClub);
    await fan.getByTestId("recherche-club").press("Enter");
    const ligne = fan.getByRole("listitem").filter({ hasText: nomClub });
    await expect(ligne).toHaveCount(1);
    await ligne.getByTestId("suivre-club").click();
    await expect(fan.getByTestId("mon-club")).toContainText(nomClub, { timeout: 20_000 });
    await expect(fan.getByTestId("titre-module")).toHaveText(nomClub);

    // Son interface : le menu du supporter (cercle XI, sans « Changer de club » :
    // D90), puis l'onglet Actus.
    await fan.getByTestId("bouton-xi").click();
    await expect(fan.getByTestId("lien-supporter-actus")).toBeVisible();
    await expect(fan.getByTestId("lien-supporter-changer")).toHaveCount(0);
    await expect(fan.getByTestId("deconnexion")).toBeVisible();
    await fan.keyboard.press("Escape");
    await fan.goto("/supporter?onglet=actus");
    // Actu club : tirée des matchs et du classement ; ce club neuf n'en a pas encore.
    await expect(fan.getByTestId("fil-club")).toHaveAttribute("aria-current", "true", {
      timeout: 20_000,
    });
    await expect(fan.getByTestId("aucune-actu")).toBeVisible();
    // Actu football : des liens officiels, qui s'ouvrent ailleurs.
    await fan.getByTestId("fil-football").click();
    const lien = fan.getByTestId("lien-officiel").first();
    await expect(lien).toHaveAttribute("href", "https://www.fff.fr/");
    await expect(lien).toHaveAttribute("target", "_blank");
    // Shorts (D89) : en plein écran façon TikTok, avec J'aime et Partager seulement.
    if (migration20 === true) {
      await fan.getByTestId("fil-shorts").click();
      const short = fan.getByTestId("short");
      await expect(short).toHaveCount(1, { timeout: 20_000 });
      await expect(fan.getByTestId("plein-ecran-shorts")).toBeVisible();
      // Une vidéo occupe tout l'écran (sur ordinateur, tout le faux téléphone).
      const hauteur = (await short.boundingBox())?.height ?? 0;
      const ecran = (await fan.getByTestId("plein-ecran-shorts").boundingBox())?.height ?? -1;
      expect(hauteur).toBeGreaterThan(400);
      expect(Math.abs(hauteur - ecran)).toBeLessThan(2);
      await expect(short.getByRole("button")).toHaveCount(2);
      // La vidéo visible se lance seule. Si le navigateur refuse le son, elle part
      // muette avec « Touchez pour le son » ; toucher met le son, puis la pause.
      const video = short.locator("video");
      const etat = () =>
        video.evaluate((v: HTMLVideoElement) => ({ pause: v.paused, muet: v.muted }));
      await expect.poll(async () => (await etat()).pause, { timeout: 20_000 }).toBe(false);
      if ((await etat()).muet) {
        await expect(fan.getByTestId("toucher-pour-le-son")).toBeVisible();
        await video.click();
        await expect.poll(async () => (await etat()).muet).toBe(false);
        await expect(fan.getByTestId("toucher-pour-le-son")).toHaveCount(0);
      }
      await video.click();
      await expect.poll(async () => (await etat()).pause).toBe(true);
      await video.click();
      await expect.poll(async () => (await etat()).pause).toBe(false);
      await expect(fan.getByTestId("partager-short")).toBeVisible();
      await expect(fan.getByTestId("nombre-jaime")).toHaveText("0 j'aime");
      await fan.getByTestId("jaime-short").click();
      await expect(fan.getByTestId("jaime-short")).toHaveAttribute("aria-pressed", "true");
      await expect(fan.getByTestId("nombre-jaime")).toHaveText("1 j'aime");
      await expect(async () => {
        await fan.reload();
        await expect(fan.getByTestId("nombre-jaime")).toHaveText("1 j'aime", { timeout: 2_000 });
      }).toPass({ timeout: 20_000 });
      // La flèche du haut ramène à Actus.
      await fan.getByTestId("fermer-shorts").click();
      await expect(fan.getByTestId("plein-ecran-shorts")).toHaveCount(0, { timeout: 20_000 });
      await expect(fan.getByTestId("fils-actus")).toBeVisible();
    }
    // Plus de module pour écrire des actus (D88).
    const reponse = await page.goto("/club/actus");
    expect(reponse?.status()).toBe(404);

    // Il supprime son compte : retour à la connexion, avec un mot.
    await fan.goto("/supporter/compte");
    await expect(fan.getByTestId("club-suivi")).toContainText(nomClub);
    await fan.getByTestId("confirmer-suppression").check();
    await fan.getByTestId("supprimer").click();
    await expect(fan.getByTestId("compte-supprime")).toBeVisible({ timeout: 20_000 });
    await contexte.close();

    // Le responsable retire son Short, puis le club. Le « j'aime » est parti
    // avec le compte supprimé du supporter.
    if (migration20 === true) {
      await page.goto("/club/shorts");
      await expect(page.getByTestId("jaime-du-club")).toHaveText("0 j'aime");
      await page.getByTestId("retirer-short").click();
      await expect(page.getByTestId("short-retire")).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId("aucun-short")).toBeVisible();
    }

    // Le responsable retire le club : il n'est plus proposé.
    await page.goto("/club/parametres");
    await page.getByTestId("basculer-supporter").click();
    await expect(page.getByTestId("etat-supporter")).toContainText("Non publié");
  });
});
