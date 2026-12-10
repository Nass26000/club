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

/** `/demo` n'est ouvert qu'avec l'accès de démonstration allumé (D105). */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";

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

  test("un joueur ne voit que sa fiche, et aucune autre (T03)", async ({ page, browser }) => {
    // Le plus long parcours : deux comptes, l'effectif, XI Évolution et XI Quête.
    test.setTimeout(120_000);
    const staff = await sInscrire(page, "p3-resp");
    await creerClub(page, "ESSAI CLUB T03");

    // Deux fiches.
    await page.goto("/effectif?onglet=liste");
    await page.getByTestId("remplir-demo").click();
    await expect(page.getByTestId("joueur")).not.toHaveCount(0, { timeout: 30_000 });

    const lienSienne = `/joueurs/${await page.getByTestId("ouvrir-joueur").first().getAttribute("data-joueur")}`;
    const lienAutre = `/joueurs/${await page.getByTestId("ouvrir-joueur").nth(1).getAttribute("data-joueur")}`;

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
    await page.goto(lienSienne);
    await expect(page.getByTestId("compte-non-lie")).toBeVisible({ timeout: 30_000 });
    await page.getByLabel("Lier à un compte").selectOption({ label: compte.nom });
    await page.getByTestId("lier-compte").click();
    await expect(page.getByTestId("compte-lie")).toContainText(compte.nom);

    // Le joueur voit la sienne…
    await pageJoueur.goto(lienSienne);
    await expect(pageJoueur.getByTestId("nom-joueur")).toBeVisible();
    await expect(pageJoueur.getByTestId("fiche-introuvable")).toHaveCount(0);

    // …et rien de celle du voisin : « cette fiche n'existe pas », jamais
    // « vous n'avez pas le droit », qui confirmerait qu'elle existe.
    await pageJoueur.goto(lienAutre);
    await expect(pageJoueur.getByTestId("fiche-introuvable")).toBeVisible();

    // Son menu ne propose que ce qui est pour lui (D64).
    await ouvrirMenu(pageJoueur);
    await expect(pageJoueur.getByTestId("lien-calendrier")).toBeVisible();
    await expect(pageJoueur.getByTestId("lien-effectif")).toHaveCount(0);
    await expect(pageJoueur.getByTestId("lien-parametres")).toHaveCount(0);
    await expect(pageJoueur.getByTestId("lien-evolution")).toBeVisible();
    await expect(pageJoueur.getByTestId("email-personne")).toHaveText(compte.email);

    // Son calendrier reste une entrée à part : pas de rangée Statistiques (D98).
    await pageJoueur.goto("/calendrier");
    await expect(pageJoueur.getByTestId("titre-module")).toBeVisible();
    await expect(pageJoueur.getByTestId("sections-statistiques")).toHaveCount(0);

    // L'Effectif n'est pas de son espace (D103, D104) : l'adresse répond 404.
    // Sa fiche, il la trouve dans XI Évolution, juste en dessous.
    expect((await pageJoueur.goto("/effectif?onglet=liste"))?.status()).toBe(404);

    // Son espace XI Évolution (D78) : sa fiche, et rien d'inventé.
    await pageJoueur.goto("/evolution");
    await expect(pageJoueur.getByTestId("titre-module")).toHaveText("XI Évolution");
    await expect(pageJoueur.getByTestId("nom-joueur")).toBeVisible();
    await expect(pageJoueur.getByTestId("bilan-vide")).toBeVisible();
    await expect(pageJoueur.getByTestId("non-evalue")).toBeVisible();
    await expect(pageJoueur.getByTestId("onglet-evolution-statistiques")).toBeVisible();
    await expect(pageJoueur.getByTestId("onglet-evolution-plus")).toHaveCount(0);
    await pageJoueur.getByTestId("bouton-xi").click();
    await expect(pageJoueur.getByTestId("lien-evolution")).toBeVisible();
    await expect(pageJoueur.getByTestId("lien-evolution")).toHaveAttribute("href", "/evolution");
    await pageJoueur.keyboard.press("Escape");
    // Le lien vers l'exemple `/demo` n'existe qu'avec l'interrupteur allumé (D105).
    await expect(pageJoueur.getByTestId("voir-exemple")).toHaveCount(DEMO_ALLUMEE ? 1 : 0);
    await pageJoueur.getByTestId("onglet-evolution-statistiques").click();
    await expect(pageJoueur.getByTestId("statistiques-joueur")).toBeVisible();
    // Le « Plus » de la maquette n'existe pas dans la vraie page, même forcé.
    await pageJoueur.goto("/evolution?onglet=plus");
    await expect(pageJoueur.getByTestId("contenu-profil")).toBeVisible();
    await expect(pageJoueur.getByTestId("defis")).toHaveCount(0);

    // Sa quête XI Quête (D79) : dans le cercle XI ; au premier passage, le
    // test d'entrée (ou, tant que la 0013 n'est pas jouée, exercices et guide).
    await pageJoueur.getByTestId("bouton-xi").click();
    await expect(pageJoueur.getByTestId("lien-quete")).toBeVisible();
    await expect(pageJoueur.getByTestId("lien-quete")).toHaveAttribute("href", "/quete");
    await pageJoueur.keyboard.press("Escape");
    await pageJoueur.goto("/quete");
    await expect(pageJoueur.getByTestId("titre-module")).toHaveText("XI Quête");
    await expect(
      pageJoueur.getByTestId("premier-pas").or(pageJoueur.getByTestId("base-pas-a-jour"))
    ).toBeVisible();
    // Le lien vers l'exemple `/demo` n'existe qu'avec l'interrupteur allumé (D105).
    await expect(pageJoueur.getByTestId("voir-exemple-quete")).toHaveCount(DEMO_ALLUMEE ? 1 : 0);

    // Et il ne peut pas modifier sa propre fiche (la matrice dit « Non »).
    await pageJoueur.goto(lienSienne);
    await expect(pageJoueur.getByTestId("modifier")).toHaveCount(0);

    // Le staff, lui, n'a pas l'espace joueur dans son menu ; sans fiche
    // reliée, la page le dit au lieu d'inventer.
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-evolution")).toHaveCount(0);
    await page.goto("/evolution");
    await expect(page.getByTestId("evolution-sans-fiche")).toBeVisible();

    // XI Quête, côté staff : le classement d'abord (D80), puis les exercices et
    // le guide ; jamais la quête d'un joueur.
    await page.goto("/quete?onglet=aujourdhui");
    await expect(page.getByTestId("contenu-quete-classement")).toBeVisible();
    await expect(page.getByTestId("carte-rang")).toHaveCount(0);
    await expect(page.getByTestId("quete-du-jour")).toHaveCount(0);
    await page.goto("/quete?onglet=exercices");
    await expect(page.getByTestId("quete-staff")).toBeVisible();
    await expect(page.getByTestId("contenu-quete-exercices")).toBeVisible();

    // Côté responsable : SA consultation est journalisée, nommée. Celle du
    // joueur sur sa propre fiche ne l'est pas, et c'est voulu — sinon un
    // rafraîchissement d'écran remplirait le journal de son propre nom.
    await page.goto(lienSienne);
    await expect(page.getByTestId("ligne-acces").first()).toContainText(staff.nom);
    await expect(page.getByTestId("section-acces")).not.toContainText(compte.nom);

    await autre.close();
  });

  test("la maquette répond toujours, avec son bandeau", async ({ page }) => {
    // La maquette vit sous `/demo`, fermé sans l'interrupteur (D105).
    test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
    await page.goto("/demo/effectif");
    await expect(page.getByTestId("joueur")).not.toHaveCount(0);
    await expect(page.getByText("données fictives")).toBeVisible();
  });
});
