import { expect, test } from "@playwright/test";

import { tableExiste } from "../rls/aide";
import { CONFIGURE, compteJetable, creerClub, sInscrire } from "./aide";

/**
 * L'onglet Santé de XI Quête (D83) : nutrition (photo, kcal, total du jour,
 * historique), poids avec courbe et IMC, nombre de pas du jour. D'abord la
 * maquette (joueur fictif, en mémoire), puis la vraie base une fois la 0015 jouée.
 */
/** `/demo` n'est ouvert qu'avec l'accès de démonstration allumé (D105). */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";

test.describe("XI Quête, onglet Santé (maquette D83)", () => {
  // La maquette vit sous `/demo`, fermé sans l'interrupteur (D105).
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
  test("le total du jour additionne les repas ; poids, IMC et pas s'enregistrent", async ({ page }) => {
    const kcalDuJour = async () =>
      Number((await page.getByTestId("kcal-du-jour").innerText()).replace(/\D/gu, ""));

    await page.goto("/demo/quete?onglet=sante");
    await expect(page.getByTestId("bandeau-demo")).toContainText("données fictives");
    await expect(page.getByTestId("sante-privee")).toBeVisible();
    await expect(page.getByTestId("carte-rang")).toHaveCount(0);
    await expect(page.getByTestId("jour-historique")).not.toHaveCount(0);
    await expect(page.getByTestId("courbe-poids")).toBeVisible();
    await expect(page.getByTestId("imc-point")).not.toHaveCount(0);
    await expect(page.locator("polygon")).toHaveCount(0);

    // L'estimation par photo (D84) : jamais sans l'accord du joueur. On repart sans accord
    // (la maquette garde tout en mémoire), pour qu'aucune photo de test ne parte chez l'IA.
    if ((await page.getByTestId("retirer-accord-photo").count()) > 0) {
      await page.getByTestId("retirer-accord-photo").click();
      await expect(page.getByTestId("issue-sante")).toHaveText("Tes photos ne seront plus envoyées.");
    }
    if ((await page.getByTestId("estimation-a-venir").count()) === 0) {
      // Clé posée sur ce serveur : l'accord est demandé, à part de celui du suivi.
      await expect(page.getByTestId("accord-photo")).toContainText("États-Unis");
      await expect(page.getByTestId("estimation-sans-accord")).toBeVisible();
    }

    // La photo reste dans le téléphone : son champ n'a pas de nom, le formulaire ne l'envoie pas.
    await expect(page.getByTestId("champ-photo")).not.toHaveAttribute("name");
    await page.getByTestId("champ-photo").setInputFiles({
      name: "repas.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        "base64"
      ),
    });
    await expect(page.getByTestId("apercu-photo")).toBeVisible();

    // Un repas du jour : il s'ajoute au total.
    const avant = await kcalDuJour();
    await page.getByTestId("libelle-repas").fill("Omelette, pain complet");
    await page.getByTestId("kcal-repas").fill("430");
    await page.getByTestId("ajouter-repas").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Repas ajouté.");
    expect(await kcalDuJour()).toBe(avant + 430);
    // Le formulaire repart à zéro : plus d'aperçu, le repas suivant n'est pas « photo ».
    await expect(page.getByTestId("apercu-photo")).toHaveCount(0);
    await expect(page.locator('input[name="source"]')).toHaveValue("saisie");
    await expect(page.getByTestId("kcal-repas")).toHaveValue("");
    const premierJour = page.getByTestId("jour-historique").first();
    await expect(premierJour).toContainText("Omelette, pain complet");
    const totalHistorique = await premierJour.getByTestId("total-historique").innerText();
    expect(Number(totalHistorique.replace(/\D/gu, ""))).toBe(avant + 430);

    // Le petit bouton « Nombre de pas » : le nombre du jour dessus, la saisie au toucher.
    await page.getByTestId("bouton-pas").click();
    await page.getByTestId("pas-saisis").fill("9450");
    await page.getByTestId("enregistrer-pas").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Pas enregistrés.");
    await expect(page.getByTestId("pas-du-jour")).toHaveText("9450");
    await expect(page.getByTestId("saisie-pas")).toHaveCount(0);

    // Le poids du jour (la maquette en a déjà un) : il le remplace ; IMC à 181 cm.
    const points = await page.getByTestId("point-poids").count();
    await page.getByTestId("poids-du-jour").fill("74,8");
    await page.getByTestId("enregistrer-poids").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Poids enregistré.");
    await expect(page.getByTestId("dernier-poids")).toContainText("74,8 kg");
    await expect(page.getByTestId("imc-actuel")).toHaveText("22,8 kg/m²");
    await expect(page.getByTestId("point-poids")).toHaveCount(points);

    // Un repas sans kcal est refusé par le navigateur, puis par le serveur.
    await page.getByTestId("kcal-repas").fill("");
    await page.getByTestId("ajouter-repas").click();
    await expect(page.getByTestId("issue-sante")).toHaveText("Poids enregistré.");

    const texte = await page.locator("main").innerText();
    expect(texte).not.toMatch(/\/\s*100|séance|surpoids|obésité/iu);
  });
});

test.describe("XI Quête, onglet Santé (vraie base, D83, D84)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test("le joueur active son suivi et enregistre ; le staff n'a pas l'onglet", async ({ page, browser }) => {
    test.setTimeout(120_000);
    test.skip(
      !(await tableExiste("sante_repas")),
      "migration 0015_sante.sql pas encore jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
    );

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

    // Sans fiche reliée à son compte, l'onglet reste fermé : l'âge s'y lit (D84).
    await joueur.goto("/quete?onglet=sante");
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

    // Rien avant l'accord.
    await joueur.goto("/quete?onglet=sante");
    await expect(joueur.getByTestId("activer-sante")).toBeVisible({ timeout: 30_000 });
    await expect(joueur.getByTestId("nutrition")).toHaveCount(0);
    await joueur.getByTestId("taille-activation").fill("181");
    await joueur.getByTestId("accord-sante").check();
    await joueur.getByTestId("activer").click();
    await expect(joueur.getByTestId("issue-sante")).toHaveText("Ton suivi santé est activé.", {
      timeout: 30_000,
    });

    // Deux repas du jour : le total les additionne.
    for (const kcal of ["520", "740"]) {
      await joueur.getByTestId("kcal-repas").fill(kcal);
      await joueur.getByTestId("ajouter-repas").click();
      await expect(joueur.getByTestId("issue-sante")).toHaveText("Repas ajouté.");
    }
    await expect(joueur.getByTestId("kcal-du-jour")).toHaveText(/1\s?260/u);

    await joueur.getByTestId("poids-du-jour").fill("75,2");
    await joueur.getByTestId("enregistrer-poids").click();
    await expect(joueur.getByTestId("imc-actuel")).toHaveText("23,0 kg/m²");

    await joueur.getByTestId("bouton-pas").click();
    await joueur.getByTestId("pas-saisis").fill("8432");
    await joueur.getByTestId("enregistrer-pas").click();
    await expect(joueur.getByTestId("pas-du-jour")).toHaveText(/8\s?432/u);

    // Le responsable n'a pas d'onglet Santé ; forcé, il retombe sur le classement.
    await page.goto("/quete?onglet=sante");
    await expect(page.getByTestId("onglet-sante")).toHaveCount(0);
    await expect(page.getByTestId("kcal-du-jour")).toHaveCount(0);

    // Le joueur efface tout : retour à l'activation.
    await joueur.getByTestId("effacer-sante").locator("summary").click();
    await joueur.getByTestId("confirmer-effacer-sante").click();
    await expect(joueur.getByTestId("activer-sante")).toBeVisible({ timeout: 30_000 });
    await contexte.close();
  });
});
