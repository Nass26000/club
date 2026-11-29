import { expect, test } from "@playwright/test";

import { colonneExiste, tableExiste } from "../rls/aide";
import { CONFIGURE, compteJetable, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Parcours du Palier 3 : l'effectif et les fiches joueurs sur la vraie base
 * (M02-F01 à F04, E06, E07, T03, T07).
 *
 * Mis de côté tant que la migration 0003 n'est pas jouée, comme les tests de
 * permissions.
 */

let tablesPretes: boolean | null = null;
let tailleDisponible: boolean | null = null;

test.describe("effectif et fiches joueurs", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    tablesPretes ??= await tableExiste("joueurs");
    test.skip(
      !tablesPretes,
      "migration 0003_joueurs.sql pas encore jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
    );

    // `taille_cm` manque tant que la 0008 n'est pas jouée. L'écran le dit
    // proprement (« cette partie attend une migration »), mais le parcours ne
    // peut évidemment plus lister l'effectif : on le met en attente plutôt que
    // de le laisser rouge, pour qu'un échec ici veuille dire « régression ».
    tailleDisponible ??= await colonneExiste("joueurs", "taille_cm");
    test.skip(
      !tailleDisponible,
      "migration 0008_taille_joueur.sql pas encore jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
    );
  });

  test("créer un joueur, le retrouver, puis modifier chaque champ de sa fiche", async ({
    page,
  }) => {
    await sInscrire(page, "p3-staff");
    await creerClub(page, "ESSAI CLUB FICHES");

    await page.goto("/effectif?onglet=liste");
    await expect(page.getByTestId("effectif-vide")).toBeVisible();

    await page.getByTestId("ajouter-joueur").click();
    await page.getByTestId("champ-prenom").fill("Amine");
    await page.getByTestId("champ-nom").fill("Benali");
    await page.getByTestId("champ-naissance").fill("1998-03-12");
    await page.getByTestId("champ-numero").fill("8");
    await page.getByLabel("Milieu").check();
    await page.getByTestId("creer-joueur").click();

    /*
     * On arrive sur la fiche, et elle est « non évaluée » (T07).
     *
     * Délai plus long que les cinq secondes par défaut, et c'est la première
     * fois qu'on ouvre `/joueurs/[id]` de la suite : le serveur de
     * développement compile la route à la demande, et cette page-là tire
     * derrière elle toute la couche d'évaluation. En production la route est
     * déjà compilée ; ici, attendre est la bonne réponse — raccourcir le délai
     * rendrait la suite rouge un jour sur trois, pour rien.
     */
    await expect(page.getByTestId("nom-joueur")).toHaveText("Amine Benali", {
      timeout: 30_000,
    });
    await expect(page.getByTestId("non-evalue")).toBeVisible();

    // Elle est dans l'effectif.
    await page.goto("/effectif?onglet=liste");
    await expect(page.getByTestId("joueur")).toHaveCount(1);
    await page.getByTestId("joueur").click();

    // Tous les champs se modifient depuis l'écran.
    await page.getByTestId("modifier").click();
    await page.getByTestId("champ-prenom").fill("Amine modifié");
    await page.getByTestId("champ-numero").fill("11");
    await page.getByLabel("Attaquant").check();
    await page.getByLabel("Pied fort").selectOption("gauche");
    await page.getByTestId("enregistrer").click();

    await expect(page.getByTestId("enregistre")).toBeVisible();
    await expect(page.getByTestId("nom-joueur")).toHaveText("Amine modifié Benali");
    await expect(page.getByTestId("postes")).toContainText("Attaquant");
  });

  test("remplir un effectif vide avec des joueurs fictifs, puis filtrer", async ({ page }) => {
    await sInscrire(page, "p3-demo");
    await creerClub(page, "ESSAI CLUB EFFECTIF");

    await page.goto("/effectif?onglet=liste");
    await page.getByTestId("remplir-demo").click();

    // Les 40 joueurs de la démonstration sont là.
    await expect(page.getByTestId("compte")).toContainText("40");

    // Filtre par poste : il en reste moins, et tous sont gardiens.
    // `count()` n'attend rien : sans attendre la navigation, on compte la page
    // d'avant — ou celle d'après à moitié rendue.
    await page.getByLabel("Poste").selectOption("gardien");
    await page.getByTestId("filtrer").click();
    await page.waitForURL(/poste=gardien/u);
    await expect(page.getByTestId("compte")).toBeVisible();
    const gardiens = await page.getByTestId("joueur").count();
    expect(gardiens).toBeGreaterThan(0);
    expect(gardiens).toBeLessThan(40);

    // Filtre par équipe.
    await page.goto("/effectif?onglet=liste");
    const equipes = page.getByLabel("Équipe");
    const valeurs = await equipes.locator("option").evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value).filter((v) => v.length > 0)
    );
    await equipes.selectOption(valeurs[0] ?? "");
    await page.getByTestId("filtrer").click();
    await page.waitForURL(/equipe=/u);
    await expect(page.getByTestId("compte")).toBeVisible();
    const uneEquipe = await page.getByTestId("joueur").count();
    expect(uneEquipe).toBeGreaterThan(0);
    expect(uneEquipe).toBeLessThan(40);

    // Recherche par nom : on prend le nom du premier joueur affiché, lu sur son
    // repère propre — le texte de la carte mêle numéro, équipes et postes.
    await page.goto("/effectif?onglet=liste");
    const nomComplet = (await page.getByTestId("nom-du-joueur").first().textContent()) ?? "";
    const nom = nomComplet.trim().split(/\s+/u).pop() ?? "";
    expect(nom.length).toBeGreaterThan(1);

    await page.getByLabel("Rechercher un joueur").fill(nom);
    await page.getByTestId("filtrer").click();
    await page.waitForURL(/q=/u);
    await expect(page.getByTestId("compte")).toBeVisible();
    expect(await page.getByTestId("joueur").count()).toBeGreaterThan(0);
    await expect(page.getByTestId("nom-du-joueur").first()).toContainText(nom);

    // Un filtre qui ne donne rien le dit.
    await page.goto("/effectif?onglet=liste&q=zzzzzzzz");
    await expect(page.getByTestId("aucun-joueur")).toBeVisible();
  });

  test("un joueur ne voit que sa fiche, et aucune autre (T03)", async ({ page, browser }) => {
    const staff = await sInscrire(page, "p3-resp");
    await creerClub(page, "ESSAI CLUB T03");

    // Deux fiches.
    await page.goto("/effectif?onglet=liste");
    await page.getByTestId("remplir-demo").click();
    await expect(page.getByTestId("joueur")).not.toHaveCount(0);

    const lienSienne = await page.getByTestId("joueur").first().getAttribute("href");
    const lienAutre = await page.getByTestId("joueur").nth(1).getAttribute("href");

    // On invite un joueur, qui crée son compte.
    await page.goto("/club/parametres");
    await page.getByTestId("invitation-role").selectOption("joueur");
    await page.getByTestId("creer-invitation").click();
    const lienInvitation = await page.getByTestId("lien-invitation").first().textContent();

    const autre = await browser.newContext();
    const pageJoueur = await autre.newPage();
    await pageJoueur.goto(lienInvitation ?? "");
    await pageJoueur.getByTestId("lien-connexion").click();
    const compte = compteJetable("p3-joueur");
    await pageJoueur.getByTestId("onglet-inscription").click();
    await pageJoueur.getByLabel("Nom et prénom").fill(compte.nom);
    await pageJoueur.getByLabel("Adresse e-mail").fill(compte.email);
    await pageJoueur.getByLabel("Mot de passe").fill(compte.motDePasse);
    await pageJoueur.getByTestId("envoyer").click();
    await pageJoueur.getByTestId("bouton-rejoindre").click();
    await pageJoueur.getByRole("link", { name: "Continuer" }).click();

    // Le responsable lie la première fiche à ce compte.
    await page.goto(lienSienne ?? "");
    await expect(page.getByTestId("compte-non-lie")).toBeVisible();
    await page.getByLabel("Lier à un compte").selectOption({ label: compte.nom });
    await page.getByTestId("lier-compte").click();
    await expect(page.getByTestId("compte-lie")).toContainText(compte.nom);

    // Le joueur voit la sienne…
    await pageJoueur.goto(lienSienne ?? "");
    await expect(pageJoueur.getByTestId("nom-joueur")).toBeVisible();
    await expect(pageJoueur.getByTestId("fiche-introuvable")).toHaveCount(0);

    // …et rien de celle du voisin : « cette fiche n'existe pas », jamais
    // « vous n'avez pas le droit », qui confirmerait qu'elle existe.
    await pageJoueur.goto(lienAutre ?? "");
    await expect(pageJoueur.getByTestId("fiche-introuvable")).toBeVisible();

    // Son menu ne propose que ce qui est pour lui (D64).
    await ouvrirMenu(pageJoueur);
    await expect(pageJoueur.getByTestId("lien-calendrier")).toBeVisible();
    await expect(pageJoueur.getByTestId("lien-effectif")).toHaveCount(0);
    await expect(pageJoueur.getByTestId("lien-parametres")).toHaveCount(0);
    await expect(pageJoueur.getByTestId("email-personne")).toHaveText(compte.email);

    // L'effectif, pour lui, se réduit à lui-même.
    await pageJoueur.goto("/effectif?onglet=liste");
    await expect(pageJoueur.getByTestId("joueur")).toHaveCount(1);

    // Et il ne peut pas modifier sa propre fiche (la matrice dit « Non »).
    await pageJoueur.goto(lienSienne ?? "");
    await expect(pageJoueur.getByTestId("modifier")).toHaveCount(0);

    // Côté responsable : SA consultation est journalisée, nommée. Celle du
    // joueur sur sa propre fiche ne l'est pas, et c'est voulu — sinon un
    // rafraîchissement d'écran remplirait le journal de son propre nom.
    await page.goto(lienSienne ?? "");
    await expect(page.getByTestId("ligne-acces").first()).toContainText(staff.nom);
    await expect(page.getByTestId("section-acces")).not.toContainText(compte.nom);

    await autre.close();
  });

  test("la maquette répond toujours, avec son bandeau", async ({ page }) => {
    await page.goto("/demo/effectif");
    await expect(page.getByTestId("joueur")).not.toHaveCount(0);
    await expect(page.getByText("données fictives")).toBeVisible();
  });
});
