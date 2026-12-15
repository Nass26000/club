import { expect, test } from "@playwright/test";

import { CONFIGURE, compteJetable, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Le module Santé (D83, D122, D124), sa propre page `/sante` : repas (photo,
 * kcal), eau, sommeil, poids et IMC, GARDÉS DANS LE TÉLÉPHONE du joueur.
 * D'abord la maquette, puis un vrai joueur d'un vrai club.
 */
/** `/demo` n'est ouvert qu'avec l'accès de démonstration allumé (D105). */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";

test.describe("Module Santé (maquette, D122, D124)", () => {
  // La maquette vit sous `/demo`, fermé sans l'interrupteur (D105).
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
  test("exemple, accord, puis repas, eau, sommeil et poids gardés dans le téléphone", async ({ page }) => {
    test.setTimeout(90_000);
    const kcalDuJour = async () =>
      Number((await page.getByTestId("kcal-du-jour").innerText()).replace(/\D/gu, ""));

    // L'ancien onglet de XI Quête mène à la page du module (D124).
    await page.goto("/demo/quete?onglet=sante");
    await expect(page).toHaveURL(/\/demo\/sante$/u);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Santé");
    await expect(page.getByTestId("sante-privee")).toBeVisible();
    await expect(page.getByTestId("sante-telephone")).toContainText("ce téléphone");
    await expect(page.getByTestId("carte-rang")).toHaveCount(0);

    // Premier passage : l'explication, une semaine d'exemple marquée comme telle, l'accord.
    await expect(page.getByTestId("sante-explication")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("badge-exemple")).toHaveText("Exemple");
    await expect(page.getByTestId("activer-sante")).toBeVisible();
    await expect(page.getByTestId("nutrition")).toHaveCount(0);
    await page.getByTestId("taille-activation").fill("181");
    await page.getByTestId("accord-sante").check();
    await page.getByTestId("activer").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Ton suivi santé est activé.");
    // Toujours rien de noté : l'exemple reste, jusqu'à la première saisie.
    await expect(page.getByTestId("sante-exemple")).toBeVisible();

    // L'eau : rien ne part au serveur, tout reste dans le téléphone.
    const envois: string[] = [];
    page.on("request", (requete) => {
      if (requete.method() !== "GET") envois.push(requete.url());
    });
    await page.getByTestId("ajouter-eau-50").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Eau ajoutée.");
    await expect(page.getByTestId("sante-exemple")).toHaveCount(0);
    await page.getByTestId("ajouter-eau-25").click();
    await expect(page.getByTestId("litres-du-jour")).toHaveText("0,75 L sur 2 L");
    await page.getByTestId("retirer-eau").click();
    await expect(page.getByTestId("litres-du-jour")).toHaveText("0,5 L sur 2 L");

    // Un repas : il s'ajoute au total. La photo reste dans le téléphone (champ sans nom).
    await expect(page.getByTestId("champ-photo")).not.toHaveAttribute("name");
    await expect(page.getByTestId("estimation-a-venir")).toBeVisible();
    await page.getByTestId("libelle-repas").fill("Omelette, pain complet");
    await page.getByTestId("kcal-repas").fill("430");
    await page.getByTestId("ajouter-repas").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Repas ajouté.");
    expect(await kcalDuJour()).toBe(430);
    await expect(page.getByTestId("kcal-repas")).toHaveValue("");
    await expect(page.getByTestId("jour-historique").first()).toContainText("Omelette, pain complet");

    // Une nuit qui passe minuit.
    await page.getByTestId("heure-coucher").fill("23:30");
    await page.getByTestId("heure-lever").fill("07:15");
    await page.getByTestId("enregistrer-nuit").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Nuit enregistrée.");
    await expect(page.getByTestId("duree-nuit")).toHaveText("7 h 45");

    // Le poids du jour ; IMC à 181 cm.
    await page.getByTestId("poids-du-jour").fill("74,8");
    await page.getByTestId("enregistrer-poids").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Poids enregistré.");
    await expect(page.getByTestId("dernier-poids")).toContainText("74,8 kg");
    await expect(page.getByTestId("imc-actuel")).toHaveText("22,8 kg/m²");
    expect(envois).toEqual([]);

    // La page rechargée retrouve tout : c'est le téléphone qui garde.
    await page.reload();
    await expect(page.getByTestId("litres-du-jour")).toHaveText("0,5 L sur 2 L", { timeout: 30_000 });
    await expect(page.getByTestId("duree-nuit")).toHaveText("7 h 45");
    expect(await kcalDuJour()).toBe(430);
    const cles = await page.evaluate(() => Object.keys(window.localStorage).filter((cle) => cle.startsWith("clubxi.sante.")));
    expect(cles).toEqual(["clubxi.sante.v1.maquette.maquette"]);

    const texte = await page.locator("main").innerText();
    expect(texte).not.toMatch(/\/\s*100|séance|surpoids|obésité|nombre de pas/iu);

    // Tout effacer : plus rien dans le téléphone, retour à l'accord.
    await page.getByTestId("effacer-sante").locator("summary").click();
    await page.getByTestId("confirmer-effacer-sante").click();
    await expect(page.getByTestId("activer-sante")).toBeVisible();
    const restent = await page.evaluate(() => Object.keys(window.localStorage).filter((cle) => cle.startsWith("clubxi.sante.")));
    expect(restent).toEqual([]);
  });
});

test.describe("Module Santé (vrai club, D83, D84, D122, D124)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test("le joueur active son suivi dans son téléphone ; le staff n'a pas le module", async ({ page, browser }) => {
    test.setTimeout(120_000);

    await sInscrire(page, "s-resp");
    await creerClub(page, "ESSAI CLUB SANTE");
    await page.getByTestId("invitation-role").selectOption("joueur");
    await page.getByTestId("creer-invitation").click();
    const lienInvitation = await page.getByTestId("lien-invitation").first().textContent();

    const contexte = await browser.newContext();
    const joueur = await contexte.newPage();
    await joueur.goto(lienInvitation ?? "");
    await joueur.getByTestId("lien-connexion").click();
    const compte = compteJetable("s-joueur");
    await joueur.getByTestId("onglet-inscription").click();
    await joueur.getByLabel("Nom et prénom").fill(compte.nom);
    await joueur.getByLabel("Adresse e-mail").fill(compte.email);
    await joueur.getByLabel("Mot de passe").fill(compte.motDePasse);
    await joueur.getByTestId("envoyer").click();
    await joueur.getByTestId("bouton-rejoindre").click();
    await joueur.getByRole("link", { name: "Continuer" }).click();

    // Le module a son entrée de menu et son raccourci, sans passer par la Quête (D124).
    await joueur.goto("/accueil");
    await expect(joueur.getByTestId("raccourci-sante")).toBeVisible({ timeout: 30_000 });
    await ouvrirMenu(joueur);
    await joueur.getByTestId("lien-sante").click();
    await expect(joueur).toHaveURL(/\/sante$/u);

    // Sans fiche reliée à son compte, la page reste fermée : l'âge s'y lit (D84).
    await expect(joueur.getByTestId("sante-fermee")).toContainText("15 ans", { timeout: 30_000 });
    await expect(joueur.getByTestId("activer-sante")).toHaveCount(0);

    // Le responsable relie une fiche (née entre 1991 et 2007) au compte du joueur.
    await page.goto("/effectif?onglet=liste");
    await page.getByTestId("remplir-demo").click();
    await expect(page.getByTestId("joueur")).not.toHaveCount(0, { timeout: 30_000 });
    const fiche = await page.getByTestId("ouvrir-joueur").first().getAttribute("data-joueur");
    await page.goto(`/joueurs/${fiche}`);
    await expect(page.getByTestId("compte-non-lie")).toBeVisible({ timeout: 30_000 });
    await page.getByLabel("Lier à un compte").selectOption({ label: compte.nom });
    await page.getByTestId("lier-compte").click();
    await expect(page.getByTestId("compte-lie")).toContainText(compte.nom);

    // Rien avant l'accord. L'ancien lien de l'onglet mène à la page du module.
    await joueur.goto("/quete?onglet=sante");
    await expect(joueur).toHaveURL(/\/sante$/u);
    await expect(joueur.getByTestId("activer-sante")).toBeVisible({ timeout: 30_000 });
    await expect(joueur.getByTestId("nutrition")).toHaveCount(0);
    await joueur.getByTestId("taille-activation").fill("181");
    await joueur.getByTestId("accord-sante").check();
    await joueur.getByTestId("activer").click();
    await expect(joueur.getByTestId("issue-sante")).toHaveText("Ton suivi santé est activé.");

    // Deux repas du jour : le total les additionne.
    for (const kcal of ["520", "740"]) {
      await joueur.getByTestId("kcal-repas").fill(kcal);
      await joueur.getByTestId("ajouter-repas").click();
      await expect(joueur.getByTestId("issue-sante")).toHaveText("Repas ajouté.");
    }
    await expect(joueur.getByTestId("kcal-du-jour")).toHaveText(/1\s?260/u);
    await joueur.getByTestId("ajouter-eau-50").click();
    await expect(joueur.getByTestId("litres-du-jour")).toHaveText("0,5 L sur 2 L");
    await joueur.getByTestId("poids-du-jour").fill("75,2");
    await joueur.getByTestId("enregistrer-poids").click();
    await expect(joueur.getByTestId("imc-actuel")).toHaveText("23,0 kg/m²");

    // Gardé sous SON compte et SON club, dans son navigateur.
    const cles = await joueur.evaluate(() => Object.keys(window.localStorage).filter((cle) => cle.startsWith("clubxi.sante.")));
    expect(cles).toHaveLength(1);
    expect(cles[0]).toMatch(/^clubxi\.sante\.v1\.[0-9a-f-]{36}\.[0-9a-f-]{36}$/u);

    // Le responsable n'a ni l'entrée, ni le raccourci, ni la page (D83).
    await page.goto("/accueil");
    await expect(page.getByTestId("raccourci-sante")).toHaveCount(0);
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-sante")).toHaveCount(0);
    expect((await page.goto("/sante"))?.status()).toBe(404);
    await expect(page.getByTestId("kcal-du-jour")).toHaveCount(0);
    await page.goto("/quete?onglet=sante");
    await expect(page.getByTestId("kcal-du-jour")).toHaveCount(0);

    // Le joueur efface tout : retour à l'activation, rien dans le navigateur.
    await joueur.getByTestId("effacer-sante").locator("summary").click();
    await joueur.getByTestId("confirmer-effacer-sante").click();
    await expect(joueur.getByTestId("activer-sante")).toBeVisible();
    const restent = await joueur.evaluate(() => Object.keys(window.localStorage).filter((cle) => cle.startsWith("clubxi.sante.")));
    expect(restent).toEqual([]);
    await contexte.close();
  });
});
