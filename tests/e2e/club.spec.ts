import { expect, test, type Page } from "@playwright/test";

import { tableExiste } from "../rls/aide";

/**
 * Parcours du Palier 2 : créer un club, le régler, inviter quelqu'un, changer
 * de contexte (S-01, S-02, S-03, E02, E05).
 *
 * Deux conditions, comme pour les tests de permissions : le projet Supabase
 * « dev » configuré, et la migration 0002 jouée. Sans l'une des deux, ces
 * parcours sont mis de côté plutôt que rouges.
 */

const CONFIGURE =
  (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").length > 0 &&
  (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").length > 0;

let tablesPretes: boolean | null = null;

function compteJetable(etiquette: string) {
  const suffixe = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    nom: `Essai ${etiquette}`,
    email: `essai-${etiquette}-${suffixe}@clubxi-test.fr`,
    motDePasse: `motdepasse-${suffixe}`,
  };
}

async function sInscrire(page: Page, etiquette: string) {
  const compte = compteJetable(etiquette);
  await page.goto("/connexion");
  await page.getByTestId("onglet-inscription").click();
  await page.getByLabel("Nom et prénom").fill(compte.nom);
  await page.getByLabel("Adresse e-mail").fill(compte.email);
  await page.getByLabel("Mot de passe").fill(compte.motDePasse);
  await page.getByTestId("envoyer").click();
  await expect(page).toHaveURL(/\/accueil$/u);
  return compte;
}

/** Crée le club avec les valeurs fictives proposées, sous un nom reconnaissable. */
async function creerClub(page: Page, nom: string) {
  await page.goto("/club/nouveau");
  await page.getByLabel("Nom du club").fill(nom);
  await page.getByTestId("bouton-creer-club").click();
  await expect(page).toHaveURL(/\/club\/parametres/u);
}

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

    const ajoutee = page.getByTestId("equipe").filter({ hasText: "ESSAI U19" });
    await ajoutee.getByLabel("Catégorie").selectOption("seniors_r3");
    await ajoutee.getByRole("button", { name: "Enregistrer" }).click();
    await expect(
      page.getByTestId("equipe").filter({ hasText: "ESSAI U19" }).getByLabel("Catégorie")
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

    // Entraîneur : pas de lien vers les paramètres, et l'adresse forcée renvoie
    // à l'accueil. (La base refuserait de toute façon toute écriture.)
    await expect(pageInvitee.getByTestId("lien-parametres")).toHaveCount(0);
    await pageInvitee.goto("/club/parametres");
    await expect(pageInvitee).toHaveURL(/\/accueil$/u);

    await autre.close();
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

  test("changer de club ne laisse plus rien voir du premier", async ({ page }) => {
    await sInscrire(page, "deuxclubs");
    await creerClub(page, "ESSAI CLUB ALPHA");
    await creerClub(page, "ESSAI CLUB BRAVO");

    // Le dernier créé devient le club actif.
    await page.goto("/accueil");
    await expect(page.getByTestId("nom-club-actif")).toHaveText("ESSAI CLUB BRAVO");

    await page.getByTestId("lien-contexte").click();
    await expect(page.getByTestId("adhesion")).toHaveCount(2);

    // On revient sur Alpha.
    await page
      .getByTestId("adhesion")
      .filter({ hasText: "ESSAI CLUB ALPHA" })
      .getByRole("button")
      .click();

    await expect(page).toHaveURL(/\/accueil$/u);
    await expect(page.getByTestId("nom-club-actif")).toHaveText("ESSAI CLUB ALPHA");

    // Et les paramètres ne parlent plus que d'Alpha.
    await page.goto("/club/parametres");
    await expect(page.getByTestId("champ-nom-club")).toHaveValue("ESSAI CLUB ALPHA");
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
    await expect(page).toHaveURL(/\/contexte/u);
    // Et l'écran dit pourquoi, au lieu de renvoyer sans un mot.
    await expect(page.getByTestId("message-erreur")).toContainText("Choisissez d'abord");
  });
});
