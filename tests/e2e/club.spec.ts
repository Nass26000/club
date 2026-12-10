import { expect, test } from "@playwright/test";

import { tableExiste } from "../rls/aide";
import { CONFIGURE, compteJetable, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Parcours du Palier 2 : créer un club, le régler, inviter quelqu'un, changer
 * de contexte (S-01, S-02, S-03 : rôle le plus élevé automatique, D74 ; E05).
 *
 * Deux conditions, comme pour les tests de permissions : le projet Supabase
 * « dev » configuré, et la migration 0002 jouée. Sans l'une des deux, ces
 * parcours sont mis de côté plutôt que rouges.
 */

let tablesPretes: boolean | null = null;

test.describe("club et rôles", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    tablesPretes ??= await tableExiste("clubs");
    test.skip(
      !tablesPretes,
      "migration 0002_club_et_roles.sql pas encore jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
    );
  });

  test("un compte neuf n'a aucun club, puis en crée un prérempli", async ({ page }) => {
    await sInscrire(page, "fondateur");

    // Aucun club : l'écran le dit et propose d'en créer un, jamais de cul-de-sac.
    await expect(page.getByTestId("sans-club")).toBeVisible();

    await page.goto("/club/nouveau");
    // Les valeurs fictives sont proposées, et annoncées comme telles.
    await expect(page.getByTestId("valeurs-fictives")).toBeVisible();
    await expect(page.getByLabel("Nom du club")).toHaveValue("CLUB DÉMO");
    await expect(page.getByLabel("Ville")).toHaveValue("Villeneuve-sur-Exemple");

    await page.getByTestId("bouton-creer-club").click();
    await expect(page).toHaveURL(/\/club\/parametres/u);

    // La saison et les deux équipes sont là.
    await expect(page.getByTestId("saison-active")).toBeVisible();
    await expect(page.getByTestId("equipe")).toHaveCount(2);

    await page.goto("/accueil");
    await expect(page.getByTestId("nom-club-actif")).toHaveText("CLUB DÉMO");
  });

  test("le responsable renomme son club, ajoute une saison et une équipe", async ({ page }) => {
    await sInscrire(page, "resp");
    await creerClub(page, "ESSAI PARCOURS UN");

    // Renommer : tous les champs du club sont modifiables depuis l'écran.
    await page.getByTestId("champ-nom-club").fill("ESSAI PARCOURS RENOMMÉ");
    await page.getByTestId("enregistrer-club").click();
    await expect(page.getByTestId("champ-nom-club")).toHaveValue("ESSAI PARCOURS RENOMMÉ");

    // Une deuxième saison, activée : la première se désactive toute seule.
    await page.getByTestId("champ-nouvelle-saison").fill("ESSAI saison suivante");
    await page.getByLabel("Début", { exact: true }).last().fill("2040-07-01");
    await page.getByLabel("Fin", { exact: true }).last().fill("2041-06-30");
    await page.getByTestId("ajouter-saison").click();

    await expect(page.getByTestId("saison")).toHaveCount(2);
    await page.getByTestId("activer-saison").first().click();
    await expect(page.getByTestId("saison-active")).toHaveCount(1);

    // Une équipe de plus, puis on change sa catégorie : tous les champs d'une
    // équipe se modifient depuis l'écran.
    await page.getByTestId("champ-nouvelle-equipe").fill("ESSAI U19");
    await page.getByTestId("ajouter-equipe").click();
    await expect(page.getByTestId("equipe")).toHaveCount(3);

    // Le nom de l'équipe est dans un CHAMP DE SAISIE, pas dans le texte :
    // `hasText` ne le voit pas. On repère la carte par la valeur du champ.
    const carteU19 = page
      .getByTestId("equipe")
      .filter({ has: page.locator('input[value="ESSAI U19"]') });
    await carteU19.getByLabel("Catégorie").selectOption("seniors_r3");
    await carteU19.getByRole("button", { name: "Enregistrer" }).click();

    await expect(
      page
        .getByTestId("equipe")
        .filter({ has: page.locator('input[value="ESSAI U19"]') })
        .getByLabel("Catégorie")
    ).toHaveValue("seniors_r3");
  });

  test("une invitation fait entrer quelqu'un avec le bon rôle", async ({ page, browser }) => {
    await sInscrire(page, "inviteur");
    await creerClub(page, "ESSAI PARCOURS INVITATION");

    await page.getByTestId("invitation-role").selectOption("entraineur");
    await page.getByTestId("creer-invitation").click();

    const lien = await page.getByTestId("lien-invitation").first().textContent();
    expect(lien).toContain("/invitation/");

    // Deuxième personne, navigateur séparé : elle ouvre le lien sans compte.
    const autre = await browser.newContext();
    const pageInvitee = await autre.newPage();
    await pageInvitee.goto(lien ?? "");

    await expect(pageInvitee.getByTestId("club-invitation")).toContainText(
      "ESSAI PARCOURS INVITATION"
    );
    await expect(pageInvitee.getByTestId("role-invitation")).toContainText("Entraîneur");

    // Elle crée son compte : elle revient sur le lien, qui n'a pas été consommé.
    await pageInvitee.getByTestId("lien-connexion").click();
    const invitee = compteJetable("invitee");
    await pageInvitee.getByTestId("onglet-inscription").click();
    await pageInvitee.getByLabel("Nom et prénom").fill(invitee.nom);
    await pageInvitee.getByLabel("Adresse e-mail").fill(invitee.email);
    await pageInvitee.getByLabel("Mot de passe").fill(invitee.motDePasse);
    await pageInvitee.getByTestId("envoyer").click();

    await expect(pageInvitee.getByTestId("bouton-rejoindre")).toBeVisible();
    await pageInvitee.getByTestId("bouton-rejoindre").click();

    // L'écran dit ce qui s'est passé avant de renvoyer à l'accueil.
    await expect(pageInvitee.getByTestId("message-invitation")).toContainText("C'est fait");
    await pageInvitee.getByRole("link", { name: "Continuer" }).click();

    await expect(pageInvitee).toHaveURL(/\/accueil$/u);
    await expect(pageInvitee.getByTestId("nom-club-actif")).toHaveText(
      "ESSAI PARCOURS INVITATION"
    );

    // Le même lien, recliqué : il est épuisé, et l'écran le dit.
    await pageInvitee.goto(lien ?? "");
    await expect(pageInvitee.getByTestId("message-invitation")).toContainText("déjà servi");

    // Entraîneur : pas de lien vers les paramètres, et l'adresse forcée répond
    // « page introuvable » (404, D104 : les Réglages sont au responsable seul).
    // La base refuserait de toute façon toute écriture.
    await pageInvitee.goto("/accueil");
    await ouvrirMenu(pageInvitee);
    await expect(pageInvitee.getByTestId("lien-effectif")).toBeVisible();
    await expect(pageInvitee.getByTestId("lien-parametres")).toHaveCount(0);
    expect((await pageInvitee.goto("/club/parametres"))?.status()).toBe(404);

    await autre.close();
  });

  test("le responsable ouvre son propre lien : « Utiliser un autre compte », dans le même navigateur", async ({
    page,
  }) => {
    const responsable = await sInscrire(page, "inviteur-meme");
    await creerClub(page, "ESSAI PARCOURS AUTRE COMPTE");
    await page.getByTestId("invitation-role").selectOption("joueur");
    await page.getByTestId("creer-invitation").click();
    const lien = await page.getByTestId("lien-invitation").first().textContent();
    expect(lien).toContain("/invitation/");

    // Toujours connecté en responsable : la page dit avec quel compte on rejoindrait.
    await page.goto(lien ?? "");
    await expect(page.getByTestId("compte-connecte")).toContainText(responsable.email);
    await page.getByTestId("autre-compte").click();

    // Déconnecté, puis l'inscription ramène sur l'invitation.
    await expect(page).toHaveURL(/\/connexion\?suite=%2Finvitation%2F/u);
    const joueur = compteJetable("joueur-meme");
    await expect(async () => {
      await page.getByTestId("onglet-inscription").click();
      await expect(page.getByLabel("Nom et prénom")).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await page.getByLabel("Nom et prénom").fill(joueur.nom);
    await page.getByLabel("Adresse e-mail").fill(joueur.email);
    await page.getByLabel("Mot de passe").fill(joueur.motDePasse);
    await page.getByTestId("envoyer").click();
    await expect(page.getByTestId("compte-connecte")).toContainText(joueur.email);
    await page.getByTestId("bouton-rejoindre").click();
    await expect(page.getByTestId("message-invitation")).toContainText("C'est fait");

    // Retour au responsable : il l'est toujours, et le nouveau membre est Joueur.
    await page.goto("/accueil");
    await ouvrirMenu(page);
    await page.getByTestId("deconnexion").click();
    await expect(page).toHaveURL(/\/connexion/u);
    await page.getByLabel("Adresse e-mail").fill(responsable.email);
    await page.getByLabel("Mot de passe").fill(responsable.motDePasse);
    await page.getByTestId("envoyer").click();
    await expect(page).toHaveURL(/\/accueil$/u);
    await page.goto("/club/parametres");
    await expect(page).toHaveURL(/\/club\/parametres/u);
    const membre = page.getByTestId("membre").filter({ hasText: joueur.nom });
    await expect(membre.locator('select[name="role"]')).toHaveValue("joueur");
    const moi = page.getByTestId("membre").filter({ hasText: responsable.nom });
    await expect(moi.locator('select[name="role"]')).toHaveValue("responsable");
  });

  test("un lien d'invitation révoqué est refusé en français", async ({ page, browser }) => {
    await sInscrire(page, "revocateur");
    await creerClub(page, "ESSAI PARCOURS RÉVOCATION");

    await page.getByTestId("creer-invitation").click();
    const lien = await page.getByTestId("lien-invitation").first().textContent();

    await page.getByRole("button", { name: "Révoquer" }).first().click();
    await expect(page.getByTestId("lien-invitation")).toHaveCount(0);

    const autre = await browser.newContext();
    const pageInvitee = await autre.newPage();
    await pageInvitee.goto(lien ?? "");
    await expect(pageInvitee.getByTestId("message-invitation")).toContainText("annulé");
    await autre.close();
  });

  test("le club le plus récent devient actif, sans écran de choix (D74)", async ({ page }) => {
    await sInscrire(page, "deuxclubs");
    await creerClub(page, "ESSAI CLUB ALPHA");
    await creerClub(page, "ESSAI CLUB BRAVO");

    // Même rôle (responsable) dans les deux : le dernier rejoint est actif.
    await page.goto("/accueil");
    await expect(page.getByTestId("nom-club-actif")).toHaveText("ESSAI CLUB BRAVO");
    await page.goto("/club/parametres");
    await expect(page.getByTestId("champ-nom-club")).toHaveValue("ESSAI CLUB BRAVO");

    // L'ancien écran de choix n'existe plus, ni sa ligne de menu.
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-contexte")).toHaveCount(0);
    const reponse = await page.goto("/contexte");
    expect(reponse?.status()).toBe(404);
  });

  test("un lien d'invitation inventé est refusé sans rien révéler", async ({ page }) => {
    await page.goto("/invitation/00000000-0000-0000-0000-000000000000");
    await expect(page.getByTestId("message-invitation")).toContainText("n'existe pas");
    await expect(page.getByTestId("club-invitation")).toHaveCount(0);
  });

  test("un lien mal formé donne le même message, pas une erreur technique", async ({ page }) => {
    // « abc » n'est pas un uuid : la base refuse la conversion. L'écran ne doit
    // ni montrer ce refus, ni laisser deviner qu'un jeton de cette forme existe.
    await page.goto("/invitation/abc");
    await expect(page.getByTestId("message-invitation")).toContainText("n'existe pas");
    await expect(page.getByTestId("club-invitation")).toHaveCount(0);
  });

  test("les paramètres du club sont interdits sans club actif", async ({ page }) => {
    await sInscrire(page, "sansclub");
    await page.goto("/club/parametres");
    // Retour à l'accueil, qui dit pourquoi au lieu de renvoyer sans un mot.
    await expect(page).toHaveURL(/\/accueil/u);
    await expect(page.getByTestId("sans-club")).toBeVisible();
  });
});
