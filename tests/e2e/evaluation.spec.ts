import { expect, test, type Page } from "@playwright/test";

import { compteJetable, CONFIGURE, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Centre d'évaluation : les écrans tiennent-ils debout sur un téléphone ?
 *
 * Ces parcours ne vérifient pas les permissions — c'est le travail des tests
 * de `tests/rls/`, et eux seuls peuvent le faire sérieusement. Ils vérifient ce
 * que personne d'autre ne regarde : que l'écran s'ouvre, qu'il est en français,
 * que le bouton principal est ATTEIGNABLE à la hauteur d'un iPhone, et que rien
 * ne dépasse en largeur.
 *
 * Cette dernière vérification n'est pas de la coquetterie : trois défauts réels
 * ont déjà été trouvés comme ça, dont un bouton d'enregistrement hors de
 * l'écran sur un iPhone — l'écran marchait parfaitement, sauf qu'on ne pouvait
 * pas s'en servir.
 */

const ECRANS_PROTEGES = [
  "/evaluations/tests",
  "/evaluations/tests/nouveau",
  "/evaluations",
  "/evaluations/nouvelle",
  "/ateliers/00000000-0000-0000-0000-000000000000",
  "/evaluations/00000000-0000-0000-0000-000000000000",
  "/evaluations/00000000-0000-0000-0000-000000000000/rapport",
];

test.describe("accès au centre d'évaluation", () => {
  for (const adresse of ECRANS_PROTEGES) {
    test(`${adresse} renvoie vers E01 quand personne n'est connecté`, async ({ page }) => {
      await page.goto(adresse);
      await expect(page).toHaveURL(/\/connexion/u);
    });
  }
});

test.describe("les écrans d'évaluation sur un téléphone", () => {
  test.skip(!CONFIGURE, "le projet Supabase « dev » n'est pas configuré");

  test.beforeEach(async ({ page }) => {
    await sInscrire(page, "eval");
    await creerClub(page, "ESSAI CLUB EVAL E2E");
  });

  test("l'écran Évaluations ne montre que les tests (D97)", async ({ page }) => {
    // Nassim, 5 déc. 2026 : « supprime Journées et laisse que Tests ».
    await page.goto("/evaluations");
    await expect(page).toHaveURL(/\/evaluations\/tests$/u);
    await expect(page.getByRole("heading", { name: "Évaluations" })).toBeVisible();
    await expect(page.getByTestId("nouveau-protocole")).toBeVisible();
    await expect(page.getByTestId("onglet-evaluations-journees")).toHaveCount(0);
    await expect(page.getByTestId("onglet-evaluations-tests")).toHaveCount(0);

    // On ne crée plus de journée : l'ancienne adresse mène aux tests.
    await page.goto("/evaluations/nouvelle");
    await expect(page).toHaveURL(/\/evaluations\/tests$/u);
    await expect(page.getByTestId("formulaire-journee")).toHaveCount(0);

    // L'ancienne adresse de la bibliothèque n'existe plus.
    expect((await page.goto("/protocoles"))?.status()).toBe(404);
  });

  test("le formulaire d'un test tient dans l'écran, bouton compris", async ({ page }) => {
    await page.goto("/evaluations/tests/nouveau");
    await expect(page.getByTestId("formulaire-protocole")).toBeVisible();

    // Atteignable : on doit pouvoir le faire venir sous les yeux et le cliquer.
    const bouton = page.getByTestId("enregistrer-protocole");
    await bouton.scrollIntoViewIfNeeded();
    await expect(bouton).toBeVisible();
    await expect(bouton).toBeEnabled();

    // Bouton vert, texte noir : la charte, vérifiée et pas seulement écrite.
    await expect(bouton).toHaveCSS("background-color", "rgb(90, 245, 2)");
    await expect(bouton).toHaveCSS("color", "rgb(3, 11, 16)");
  });

  test("rien ne dépasse en largeur sur les écrans d'évaluation", async ({ page }) => {
    for (const adresse of ["/evaluations/tests", "/evaluations/tests/nouveau"]) {
      await page.goto(adresse);
      const debordement = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(debordement, adresse).toBeLessThanOrEqual(0);
    }
  });

  test("le menu du staff mène au centre d'évaluation", async ({ page }) => {
    await page.goto("/accueil");
    await ouvrirMenu(page);
    await page.getByTestId("lien-evaluations").click();
    await expect(page).toHaveURL(/\/evaluations\/tests$/u);
  });
});

/** `CAPTURES_MESURER=<dossier>` enregistre les captures d'écran du bouton « Mesurer ». */
const CAPTURES = process.env.CAPTURES_MESURER;

async function capturer(page: Page, nom: string): Promise<void> {
  if (CAPTURES === undefined) return;
  await page.screenshot({ path: `${CAPTURES}/${nom}.png`, fullPage: true });
}

test.describe("« Mesurer » sur chaque test (D101)", () => {
  test.skip(!CONFIGURE, "le projet Supabase « dev » n'est pas configuré");

  test("le responsable lance la mesure, l'entraîneur saisit et publie", async ({ page, browser }) => {
    test.setTimeout(180_000);
    // Nassim, question 31 : « mesurer sur chaque test ».
    await sInscrire(page, "mesure-resp");
    await creerClub(page, "ESSAI CLUB MESURER E2E");
    await page.goto("/effectif?onglet=liste");
    await page.getByTestId("remplir-demo").click();
    await expect(page.getByTestId("compte")).toContainText("40", { timeout: 30_000 });

    // Un test à mesurer, saisi à la main.
    await page.goto("/evaluations/tests/nouveau");
    await page.locator("#nom").fill("Sprint 30 m essai");
    await page.locator("#dimension").fill("Vitesse");
    await page.locator("#unite").fill("s");
    await page.locator("#nbTentatives").fill("2");
    await page.locator("#erreurType").fill("0,05");
    await page.getByTestId("enregistrer-protocole").click();
    await expect(page).toHaveURL(/\/evaluations\/tests/u);
    const carte = page.getByTestId("ligne-protocole").filter({ hasText: "Sprint 30 m essai" });

    // Sans entraîneur dans le club, personne ne peut saisir : l'écran le dit.
    await expect(carte.getByTestId("mesurer-sans-entraineur")).toBeVisible();
    await expect(carte.getByTestId("mesurer")).toHaveCount(0);

    // Un entraîneur entre dans le club.
    await page.goto("/club/parametres");
    await page.getByTestId("invitation-role").selectOption("entraineur");
    await page.getByTestId("creer-invitation").click();
    const lien = await page.getByTestId("lien-invitation").first().textContent();
    const autre = await browser.newContext();
    const coach = await autre.newPage();
    await coach.goto(lien ?? "");
    await coach.getByTestId("lien-connexion").click();
    const entraineur = compteJetable("mesure-coach");
    await coach.getByTestId("onglet-inscription").click();
    await coach.getByLabel("Nom et prénom").fill(entraineur.nom);
    await coach.getByLabel("Adresse e-mail").fill(entraineur.email);
    await coach.getByLabel("Mot de passe").fill(entraineur.motDePasse);
    await coach.getByTestId("envoyer").click();
    await coach.getByTestId("bouton-rejoindre").click();
    await expect(coach.getByTestId("message-invitation")).toContainText("C'est fait");

    // Le responsable choisit qui mesure, et lance la mesure.
    await page.goto("/evaluations/tests");
    await expect(carte.getByTestId("qui-mesure")).toContainText(entraineur.nom);
    await carte.getByTestId("mesurer").click();
    await expect(page.getByTestId("message-mesure")).toContainText("Mesure lancée");
    const enCours = page.getByTestId("mesure-en-cours");
    await expect(enCours).toHaveCount(1);
    await expect(enCours).toContainText("Sprint 30 m essai");
    await expect(enCours).toContainText(`Mesurée par ${entraineur.nom}`);
    await expect(enCours).toContainText("Aucun joueur mesuré");
    // Ce n'est pas lui qui mesure : pas de « Saisir », mais il peut annuler.
    await expect(enCours.getByTestId("saisir-mesure")).toHaveCount(0);
    await expect(enCours.getByTestId("annuler-mesure")).toBeVisible();

    // Un second appui ne lance pas une seconde mesure.
    await carte.getByTestId("mesurer").click();
    await expect(page.getByTestId("message-mesure")).toBeVisible();
    await expect(page.getByTestId("mesure-en-cours")).toHaveCount(1);
    await capturer(page, "mesurer-responsable");
    const debordement = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(debordement).toBeLessThanOrEqual(0);

    // L'entraîneur la retrouve dans Tests, et saisit.
    await coach.goto("/evaluations/tests");
    await expect(coach.getByTestId("formulaire-mesurer")).toHaveCount(0);
    await coach.getByTestId("mesure-en-cours").getByTestId("saisir-mesure").click();
    await expect(coach).toHaveURL(/\/ateliers\//u);
    const premier = coach.getByTestId("ligne-joueur").first();
    await premier.locator('input[name="valeur"]').fill("4,32");
    await premier.getByTestId("enregistrer-mesure").click();
    await expect(coach.getByTestId("enregistre")).toBeVisible();
    await capturer(coach, "atelier");

    // De retour sur Tests : un joueur mesuré, et il publie.
    await coach.goto("/evaluations/tests");
    const sienne = coach.getByTestId("mesure-en-cours");
    await expect(sienne).toContainText("1 joueur mesuré");
    await expect(sienne.getByTestId("annuler-mesure")).toHaveCount(0);
    await capturer(coach, "mesurer-entraineur");
    await sienne.getByTestId("publier-mesure").click();
    await expect(coach.getByTestId("message-mesure")).toContainText("Résultats publiés");
    await expect(coach.getByTestId("mesures-en-cours")).toHaveCount(0);

    // Côté responsable aussi, la mesure a quitté la liste.
    await page.goto("/evaluations/tests");
    await expect(page.getByTestId("mesures-en-cours")).toHaveCount(0);
    await autre.close();
  });
});
