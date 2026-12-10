import { expect, test, type Page } from "@playwright/test";

import { tableExiste } from "../rls/aide";
import { compteJetable, CONFIGURE, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Autorisations (D103, D104), dans un vrai navigateur et sur la vraie base :
 *  1. le responsable décoche « Classement » pour la colonne Joueur ;
 *  2. le joueur n'a plus la tuile `lien-classement`, et `/classement` répond 404 ;
 *  3. le responsable recoche : tout revient ;
 *  4. les cases grisées portent un cadenas et leur raison ; un joueur
 *     n'ouvre pas l'écran Autorisations (404).
 *
 * Sauté tant que la migration 0025 (`modules_fermes`) n'est pas jouée.
 */

/** Le joueur invité par le responsable : son propre navigateur, son compte. */
async function inviterUnJoueur(page: Page, navigateur: import("@playwright/test").Browser) {
  await page.goto("/club/parametres");
  await page.getByTestId("invitation-role").selectOption("joueur");
  await page.getByTestId("creer-invitation").click();
  const lienInvitation = await page.getByTestId("lien-invitation").first().textContent();

  const contexte = await navigateur.newContext();
  const joueur = await contexte.newPage();
  await joueur.goto(lienInvitation ?? "");
  await joueur.getByTestId("lien-connexion").click();
  const compte = compteJetable("aut-joueur");
  await joueur.getByTestId("onglet-inscription").click();
  await joueur.getByLabel("Nom et prénom").fill(compte.nom);
  await joueur.getByLabel("Adresse e-mail").fill(compte.email);
  await joueur.getByLabel("Mot de passe").fill(compte.motDePasse);
  await joueur.getByTestId("envoyer").click();
  await joueur.getByTestId("bouton-rejoindre").click();
  await joueur.getByRole("link", { name: "Continuer" }).click();
  return { contexte, joueur };
}

/** Coche ou décoche une case, et attend que l'enregistrement soit annoncé. */
async function basculer(page: Page, repere: string, ouvert: boolean) {
  const laCase = page.getByTestId(repere);
  if (ouvert) await laCase.check();
  else await laCase.uncheck();
  await expect(page.getByTestId("autorisations-statut")).toHaveText("Enregistré.", {
    timeout: 30_000,
  });
}

test.describe("Autorisations (D103, D104)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test("décocher Classement pour le joueur le retire de son menu et ferme l'adresse ; recocher rend tout", async ({
    page,
    browser,
  }) => {
    test.setTimeout(180_000);
    test.skip(
      !(await tableExiste("modules_fermes")),
      "migration 0025_autorisations_modules.sql pas encore jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
    );

    await sInscrire(page, "aut-resp");
    await creerClub(page, "ESSAI CLUB AUTORISATIONS");
    const { contexte, joueur } = await inviterUnJoueur(page, browser);

    // Avant : le joueur a son classement.
    await joueur.goto("/accueil");
    await ouvrirMenu(joueur);
    await expect(joueur.getByTestId("lien-classement")).toBeVisible();
    expect((await joueur.goto("/classement"))?.status()).toBe(200);

    // L'écran Autorisations : la note, et la case Classement × Joueur cochée.
    await page.goto("/club/autorisations");
    await expect(page.getByTestId("titre-module")).toHaveText("Autorisations");
    await expect(page.getByTestId("note-responsable")).toHaveText(
      "Le responsable voit tous les modules."
    );
    await expect(page.getByTestId("autorisations-pas-a-jour")).toHaveCount(0);
    const caseClassement = page.getByTestId("case-classement-joueur");
    await expect(caseClassement).toBeChecked();
    // Une zone de 44 px autour de la case.
    const zone = await caseClassement.locator("xpath=..").boundingBox();
    expect(zone?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(zone?.height ?? 0).toBeGreaterThanOrEqual(44);

    // 1. Décocher : enregistré, et toujours décochée après rechargement.
    await basculer(page, "case-classement-joueur", false);
    await page.reload();
    await expect(page.getByTestId("case-classement-joueur")).not.toBeChecked();

    // 2. Le joueur : plus de tuile, adresse fermée (404). Le reste est là.
    await joueur.goto("/accueil");
    await ouvrirMenu(joueur);
    await expect(joueur.getByTestId("lien-classement")).toHaveCount(0);
    await expect(joueur.getByTestId("lien-calendrier")).toBeVisible();
    expect((await joueur.goto("/classement"))?.status()).toBe(404);

    // Le responsable (Admin) garde 100 % de ses modules.
    expect((await page.goto("/classement"))?.status()).toBe(200);

    // 3. Recocher : tout revient.
    await page.goto("/club/autorisations");
    await basculer(page, "case-classement-joueur", true);
    await joueur.goto("/accueil");
    await ouvrirMenu(joueur);
    await expect(joueur.getByTestId("lien-classement")).toBeVisible();
    expect((await joueur.goto("/classement"))?.status()).toBe(200);

    // 4. Un joueur n'ouvre pas l'écran Autorisations.
    expect((await joueur.goto("/club/autorisations"))?.status()).toBe(404);
    await contexte.close();
  });

  test("les cases grisées portent un cadenas et leur raison", async ({ page }) => {
    test.skip(
      !(await tableExiste("modules_fermes")),
      "migration 0025_autorisations_modules.sql pas encore jouée"
    );
    await sInscrire(page, "aut-cadenas");
    await creerClub(page, "ESSAI CLUB AUTORISATIONS CADENAS");
    await page.goto("/club/autorisations");

    // Santé : jamais au staff (D83).
    const sante = page.getByTestId("case-sante-entraineur");
    await expect(sante).toBeDisabled();
    await expect(sante).not.toBeChecked();
    await page.getByTestId("cadenas-sante-entraineur").click();
    await expect(page.getByTestId("cadenas-sante-entraineur-bulle")).toContainText(
      "Jamais au staff"
    );
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("cadenas-sante-entraineur-bulle")).toHaveCount(0);

    // Accueil : toujours ouvert ; un module absent d'un espace : un tiret.
    await expect(page.getByTestId("case-accueil-joueur")).toBeDisabled();
    await expect(page.getByTestId("case-accueil-joueur")).toBeChecked();
    await expect(page.getByTestId("case-effectif-supporter")).toHaveAttribute(
      "data-etat",
      "sans-objet"
    );

    // Rien ne dépasse à la largeur d'un téléphone.
    const debordement = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(debordement).toBeLessThanOrEqual(0);
  });
});
