import { existsSync, readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import { clientValidateur } from "../rls/aide";
import { CONFIGURE, creerClub, sInscrire } from "./aide";

/** D112 : le responsable demande, le validateur valide puis retire, à l'écran. */

const FICHIER = "tests/.validateur-essai.json";

test("le validateur valide un club depuis Réglages, puis retire la validation", async ({ page, browser }) => {
  test.skip(!CONFIGURE || !existsSync(FICHIER), "validateur d'essai absent (npm run essais:validateur)");
  test.skip((await clientValidateur()) === null, "le compte d'essai n'est pas validateur");
  test.setTimeout(180_000);
  const nomClub = `ESSAI CLUB A VALIDER ${Date.now()}`;

  await sInscrire(page, "resp-valider");
  await creerClub(page, nomClub);
  // Un responsable ordinaire ne voit pas la liste.
  await expect(page.getByTestId("section-clubs-a-valider")).toHaveCount(0);
  await page.getByTestId("champ-affiliation").fill("123456");
  await page.getByTestId("enregistrer-fiche").click();
  await expect(page.getByTestId("champ-affiliation")).toHaveValue("123456");
  await page.getByTestId("demander-validation").click();
  await expect(page.getByTestId("validation-en-attente")).toBeVisible();
  // Changer le nom ou le numéro ferait tout redemander : l'écran le dit.
  await expect(page.getByTestId("aide-validation")).toBeVisible();

  const autre = await browser.newContext();
  const validateur = await autre.newPage();
  const compte = JSON.parse(readFileSync(FICHIER, "utf8")) as { email: string; motDePasse: string };
  await validateur.goto("/connexion");
  await validateur.getByLabel("Adresse e-mail").fill(compte.email);
  await validateur.getByLabel("Mot de passe").fill(compte.motDePasse);
  await validateur.getByTestId("envoyer").click();
  await expect(validateur).toHaveURL(/\/accueil$/u);
  await validateur.goto("/club/parametres");
  // La première fois, le validateur d'essai n'a pas encore de club : il en crée un.
  if ((await validateur.getByTestId("section-club").count()) === 0) {
    await creerClub(validateur, "ESSAI CLUB DU VALIDATEUR");
  }
  const ligne = validateur.getByTestId("club-a-valider").filter({ hasText: nomClub });
  await expect(ligne).toContainText("123456");
  await expect(ligne).toContainText("À valider");
  await ligne.scrollIntoViewIfNeeded();
  await ligne.screenshot({ path: "test-results/club-a-valider.png" });
  await ligne.getByTestId("valider-club").click();
  await expect(validateur.getByTestId("validation-confirmee")).toContainText("Club validé");
  await expect(ligne).toContainText("Validé");

  await page.reload();
  await page.getByTestId("basculer-supporter").click();
  await expect(page.getByTestId("etat-supporter")).not.toContainText("Non publié");

  await validateur.reload();
  await expect(ligne).toContainText("Validé, publié");
  await ligne.getByTestId("refuser-club").click();
  await expect(validateur.getByTestId("validation-confirmee")).toContainText("Club refusé");
  await expect(ligne).toHaveCount(0);
  await page.goto("/club/parametres");
  await expect(page.getByTestId("etat-supporter")).toContainText("Non publié");
  await expect(page.getByTestId("demander-validation")).toBeVisible();
  await autre.close();
});
