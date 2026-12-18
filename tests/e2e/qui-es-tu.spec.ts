import { expect, test } from "@playwright/test";

import { fonctionExiste } from "../rls/aide";
import { CONFIGURE, compteJetable, creerClub, ouvrirMenu, sansVisiteQuete, sInscrire } from "./aide";

/**
 * « Qui es-tu ? » (D135, migration 0033), sur la vraie base : un joueur
 * rejoint le club par un lien d'invitation, choisit sa fiche, et tout son
 * espace s'ouvre ; chaque module de son menu s'affiche sans erreur.
 * En attente tant que la 0033 n'est pas jouée.
 */

let pret: boolean | null = null;

test.describe("le joueur choisit sa fiche en arrivant", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    pret ??= await fonctionExiste("fiches_a_choisir");
    test.skip(!pret, "migration 0033 pas encore jouée (docs/APPLIQUER-UNE-MIGRATION.md)");
  });

  test("lien d'invitation, « Qui es-tu ? », puis tous les modules", async ({ page, browser }) => {
    test.setTimeout(240_000);
    await sInscrire(page, "p33-resp");
    await creerClub(page, "ESSAI CLUB QUI ES TU");

    // Des fiches dans l'effectif (club d'essai jetable, jamais en production).
    await page.goto("/effectif?onglet=liste");
    await page.getByTestId("remplir-demo").click();
    await expect(page.getByTestId("joueur")).not.toHaveCount(0, { timeout: 30_000 });

    await page.goto("/club/parametres");
    await page.getByTestId("invitation-role").selectOption("joueur");
    await page.getByTestId("creer-invitation").click();
    const lienInvitation = await page.getByTestId("lien-invitation").first().textContent();

    // Le joueur crée son compte par le lien, et rejoint le club.
    const contexte = await browser.newContext();
    const joueur = await contexte.newPage();
    await sansVisiteQuete(joueur);
    await joueur.goto(lienInvitation ?? "");
    await joueur.getByTestId("lien-connexion").click();
    const compte = compteJetable("p33-joueur");
    await joueur.getByTestId("onglet-inscription").click();
    await joueur.getByLabel("Nom et prénom").fill(compte.nom);
    await joueur.getByLabel("Adresse e-mail").fill(compte.email);
    await joueur.getByLabel("Mot de passe").fill(compte.motDePasse);
    await joueur.getByTestId("envoyer").click();
    await joueur.getByTestId("bouton-rejoindre").click();
    await joueur.getByRole("link", { name: "Continuer" }).click();

    // L'accueil l'envoie choisir sa fiche.
    await expect(joueur).toHaveURL(/\/qui-es-tu$/u, { timeout: 30_000 });
    await expect(joueur.getByTestId("titre-module")).toHaveText("Qui es-tu ?");
    const fiches = joueur.getByTestId("fiche-a-choisir");
    await expect(fiches).not.toHaveCount(0);

    // « Je ne suis pas dans la liste » : l'accueil, sans renvoi, avec un bouton pour revenir.
    await joueur.getByTestId("pas-dans-la-liste").click();
    await expect(joueur).toHaveURL(/\/accueil\?fiche=plus-tard$/u);
    await expect(joueur.getByTestId("sans-fiche")).toBeVisible();
    await joueur.getByTestId("lien-qui-es-tu").click();
    await expect(joueur).toHaveURL(/\/qui-es-tu$/u);
    const premiere = fiches.first();
    await premiere.getByTestId("cest-moi").click();
    await premiere.getByTestId("confirmer-cest-moi").click();

    // Son espace s'ouvre : l'accueil du joueur relié, plus le message « sans fiche ».
    await expect(joueur).toHaveURL(/\/accueil$/u, { timeout: 30_000 });
    await expect(joueur.getByTestId("prochain-rendez-vous")).toBeVisible();
    await expect(joueur.getByTestId("sans-fiche")).toHaveCount(0);

    // Un seul choix : « Qui es-tu ? » le renvoie désormais à l'accueil.
    await joueur.goto("/qui-es-tu");
    await expect(joueur).toHaveURL(/\/accueil$/u);

    // Chaque module de son menu s'affiche, sans page d'erreur.
    await ouvrirMenu(joueur);
    const adresses = await joueur
      .getByTestId("menu-application")
      .locator("a[data-test^='lien-'][href^='/']")
      .evaluateAll((liens) => [...new Set(liens.map((lien) => lien.getAttribute("href") ?? ""))]);
    expect(adresses).toContain("/evolution");
    expect(adresses).toContain("/quete");
    expect(adresses).toContain("/sante");
    await joueur.keyboard.press("Escape");
    for (const adresse of adresses) {
      const reponse = await joueur.goto(adresse);
      expect(reponse?.status(), adresse).toBeLessThan(400);
      await expect(joueur.getByTestId("page-erreur"), adresse).toHaveCount(0);
      await expect(joueur.getByTestId("page-introuvable"), adresse).toHaveCount(0);
      await expect(joueur.getByTestId("message-erreur"), adresse).toHaveCount(0);
    }

    // Évolution et Santé : sa fiche, plus le message « sans fiche ».
    await joueur.goto("/evolution");
    await expect(joueur.getByTestId("nom-joueur")).toBeVisible();
    await expect(joueur.getByTestId("evolution-sans-fiche")).toHaveCount(0);
    await joueur.goto("/sante");
    await expect(joueur).toHaveURL(/\/sante$/u);

    // Le responsable voit, sur la fiche, que le joueur l'a choisie lui-même.
    await page.goto("/effectif?onglet=liste");
    const ids = await page
      .getByTestId("ouvrir-joueur")
      .evaluateAll((liens) => liens.map((lien) => lien.getAttribute("data-joueur") ?? ""));
    let trouve = false;
    for (const id of ids) {
      await page.goto(`/joueurs/${id}`);
      if ((await page.getByTestId("compte-lie").count()) === 0) continue;
      await expect(page.getByTestId("compte-lie")).toContainText(compte.nom);
      await expect(page.getByTestId("fiche-choisie-par-le-joueur")).toBeVisible();
      trouve = true;
      break;
    }
    expect(trouve).toBe(true);
    await contexte.close();
  });
});
