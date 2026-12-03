import { expect, test } from "@playwright/test";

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

test.describe("espace supporter (D86, D87)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    migration18 ??= await tableExiste("supporters");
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

    // Son interface : le menu du supporter, puis l'onglet Actus.
    await expect(fan.getByTestId("bouton-menu")).toBeVisible();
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

    // Le responsable retire le club : il n'est plus proposé.
    await page.goto("/club/parametres");
    await page.getByTestId("basculer-supporter").click();
    await expect(page.getByTestId("etat-supporter")).toContainText("Non publié");
  });
});
