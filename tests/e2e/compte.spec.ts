import { expect, test } from "@playwright/test";

import { ouvrirMenu } from "./aide";

/**
 * Parcours du compte (S-01). Ces tests ont besoin du projet Supabase « dev » :
 * tant que `.env.local` est vide, ils sont mis de côté.
 */
const CONFIGURE =
  (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").length > 0 &&
  (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").length > 0;

function compteJetable() {
  const suffixe = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    nom: "Nassim Essai",
    email: `essai-parcours-${suffixe}@clubxi-test.fr`,
    motDePasse: `motdepasse-${suffixe}`,
  };
}

test.describe("compte", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test("inscription, date et météo sur l'accueil, déconnexion, reconnexion", async ({ page }) => {
    const compte = compteJetable();

    await page.goto("/connexion");
    await page.getByTestId("onglet-inscription").click();
    await page.getByLabel("Nom et prénom").fill(compte.nom);
    await page.getByLabel("Adresse e-mail").fill(compte.email);
    await page.getByLabel("Mot de passe").fill(compte.motDePasse);
    await page.getByTestId("envoyer").click();

    // Connecté tout de suite, sans e-mail à cliquer (D15).
    await expect(page).toHaveURL(/\/accueil$/u);
    // L'accueil montre la date et la météo à la place du « Bonjour » (D109).
    await expect(page.getByTestId("accueil-date")).toBeVisible();

    await ouvrirMenu(page);
    // Le bon compte : son adresse est sous le menu du cercle XI.
    await expect(page.getByTestId("email-personne")).toHaveText(compte.email);
    await page.getByTestId("deconnexion").click();
    await expect(page).toHaveURL(/\/connexion$/u);
    await expect(page.getByTestId("bouton-xi")).toHaveCount(0);

    await page.getByLabel("Adresse e-mail").fill(compte.email);
    await page.getByLabel("Mot de passe").fill(compte.motDePasse);
    await page.getByTestId("envoyer").click();

    await expect(page).toHaveURL(/\/accueil$/u);
    // L'accueil montre la date et la météo à la place du « Bonjour » (D109).
    await expect(page.getByTestId("accueil-date")).toBeVisible();
  });

  test("un mauvais mot de passe donne un message en français", async ({ page }) => {
    const compte = compteJetable();

    await page.goto("/connexion");
    await page.getByTestId("onglet-inscription").click();
    await page.getByLabel("Nom et prénom").fill(compte.nom);
    await page.getByLabel("Adresse e-mail").fill(compte.email);
    await page.getByLabel("Mot de passe").fill(compte.motDePasse);
    await page.getByTestId("envoyer").click();
    await expect(page).toHaveURL(/\/accueil$/u);

    await ouvrirMenu(page);
    await page.getByTestId("deconnexion").click();
    await expect(page).toHaveURL(/\/connexion$/u);

    await page.getByLabel("Adresse e-mail").fill(compte.email);
    await page.getByLabel("Mot de passe").fill("mauvais-mot-de-passe");
    await page.getByTestId("envoyer").click();

    await expect(page.getByTestId("erreur")).toHaveText(
      "Adresse e-mail ou mot de passe incorrect."
    );
    await expect(page).toHaveURL(/\/connexion$/u);
  });

  test("une adresse déjà utilisée est refusée en français", async ({ page }) => {
    const compte = compteJetable();

    await page.goto("/connexion");
    await page.getByTestId("onglet-inscription").click();
    await page.getByLabel("Nom et prénom").fill(compte.nom);
    await page.getByLabel("Adresse e-mail").fill(compte.email);
    await page.getByLabel("Mot de passe").fill(compte.motDePasse);
    await page.getByTestId("envoyer").click();
    await expect(page).toHaveURL(/\/accueil$/u);
    await ouvrirMenu(page);
    await page.getByTestId("deconnexion").click();
    // Attendre d'être REVENU sur la connexion avant de cliquer : sans cela, le
    // clic part parfois sur la page d'accueil encore affichée.
    await expect(page).toHaveURL(/\/connexion$/u);

    await page.getByTestId("onglet-inscription").click();
    await page.getByLabel("Nom et prénom").fill(compte.nom);
    await page.getByLabel("Adresse e-mail").fill(compte.email);
    await page.getByLabel("Mot de passe").fill(compte.motDePasse);
    await page.getByTestId("envoyer").click();

    await expect(page.getByTestId("erreur")).toContainText("déjà un compte");
  });

  test("depuis le menu, on arrive au laboratoire vidéo", async ({ page }) => {
    const compte = compteJetable();

    await page.goto("/connexion");
    await page.getByTestId("onglet-inscription").click();
    await page.getByLabel("Nom et prénom").fill(compte.nom);
    await page.getByLabel("Adresse e-mail").fill(compte.email);
    await page.getByLabel("Mot de passe").fill(compte.motDePasse);
    await page.getByTestId("envoyer").click();
    await expect(page).toHaveURL(/\/accueil$/u);

    await ouvrirMenu(page);
    await page.getByTestId("lien-labo").click();
    await expect(page).toHaveURL(/\/labo\/video$/u);
  });
});

test.describe("saisie du formulaire", () => {
  test("à l'inscription, le choix club ou supporter (D102)", async ({ page }) => {
    await page.goto("/connexion");
    await page.getByTestId("onglet-inscription").click();
    // Par défaut : rejoindre un club, sans la case 15 ans.
    await expect(page.getByTestId("choix-club")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("case-quinze-ans")).toHaveCount(0);
    // « Je suis supporter » : la case 15 ans apparaît et devient obligatoire.
    await page.getByTestId("choix-supporter").click();
    await expect(page.getByTestId("case-quinze-ans")).toBeVisible();
    await page.getByLabel("Nom et prénom").fill("Nassim Essai");
    await page.getByLabel("Adresse e-mail").fill("essai@clubxi-test.fr");
    await page.getByLabel("Mot de passe").fill("motdepasse-assez-long");
    await page.getByTestId("envoyer").click();
    await expect(page.getByTestId("erreur")).toBeVisible();
  });

  test("un mot de passe trop court est refusé en français, sans appel à la base", async ({
    page,
  }) => {
    await page.goto("/connexion");
    await page.getByTestId("onglet-inscription").click();
    await page.getByLabel("Nom et prénom").fill("Nassim Essai");
    await page.getByLabel("Adresse e-mail").fill("essai@clubxi-test.fr");
    await page.getByLabel("Mot de passe").fill("court");
    await page.getByTestId("envoyer").click();

    await expect(page.getByTestId("erreur")).toHaveText(
      "Le mot de passe doit faire au moins 8 caractères."
    );
  });

  test("une adresse e-mail invalide est refusée en français", async ({ page }) => {
    await page.goto("/connexion");
    await page.getByLabel("Adresse e-mail").fill("pas-une-adresse");
    await page.getByLabel("Mot de passe").fill("motdepasse");
    await page.getByTestId("envoyer").click();

    await expect(page.getByTestId("erreur")).toHaveText(
      "Cette adresse e-mail n'est pas valide."
    );
  });
});
