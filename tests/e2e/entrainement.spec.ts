import { expect, test } from "@playwright/test";

import { tableExiste } from "../rls/aide";
import { compteJetable, CONFIGURE, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * Entraînement (D74) : la catégorie qui remplace Présence, Bibliothèque de
 * tests et « Changer de club ou de rôle » dans le menu.
 *
 * Le staff programme un entraînement depuis l'écran ; il apparaît dans « À
 * venir », ouvre sa page (lieu, objectif, bilan, annulation) et revient à
 * l'écran Entraînement. Aucune trace de convocation ni de pointage.
 */

let tablesPretes: boolean | null = null;

function demain(): string {
  const date = new Date(Date.now() + 36 * 3600 * 1000);
  return date.toISOString().slice(0, 10);
}

test.describe("Entraînement", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    tablesPretes ??= await tableExiste("evenements");
    test.skip(!tablesPretes, "migration 0005 pas encore jouée");
  });

  test("le staff programme un entraînement, qui apparaît à venir", async ({ page }) => {
    await sInscrire(page, "entrainement");
    await creerClub(page, "ESSAI CLUB ENTRAINEMENT");

    // Le menu : Entraînement, et plus rien de l'ancienne présence.
    await page.goto("/accueil");
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-entrainement")).toBeVisible();
    for (const disparu of ["lien-presence", "lien-protocoles", "lien-contexte"]) {
      await expect(page.getByTestId(disparu)).toHaveCount(0);
    }
    await page.getByTestId("lien-entrainement").click();
    await expect(page).toHaveURL(/\/entrainement$/u);
    await expect(page.getByTestId("aucun-a-venir")).toBeVisible();

    // Programmer : le formulaire s'ouvre avec le type « Entraînement » déjà choisi.
    await page.getByTestId("programmer-entrainement").click();
    await expect(page.getByTestId("champ-type")).toHaveValue("seance");
    await expect(page.getByTestId("convoquer-toute")).toHaveCount(0);
    await page.getByTestId("champ-date").fill(demain());
    await page.getByTestId("champ-heure").fill("19:30");
    await page.getByTestId("champ-lieu").fill("Stade municipal");
    await page.getByTestId("champ-objectif").fill("Pressing à la perte");
    await page.getByTestId("creer-evenement").click();

    // Sa page : plus de convoqués ni de pointage ; le retour mène à Entraînement.
    await expect(page.getByTestId("titre-evenement")).toContainText("Entraînement");
    await expect(page.getByTestId("section-convoques")).toHaveCount(0);
    await expect(page.getByTestId("section-pointage")).toHaveCount(0);
    await expect(page.getByTestId("section-bilan")).toBeVisible();
    await page.getByTestId("retour-evenement").click();
    await expect(page).toHaveURL(/\/entrainement$/u);

    const carte = page.getByTestId("entrainements-a-venir").getByTestId("entrainement");
    await expect(carte).toHaveCount(1);
    await expect(carte).toContainText("19:30");
    await expect(carte).toContainText("Stade municipal");
    await expect(carte).toContainText("Pressing à la perte");

    // Il est aussi dans le calendrier du mois, sous le nom « Entraînement ».
    await page.goto(`/calendrier?mois=${demain().slice(0, 7)}`);
    await expect(
      page.getByTestId("evenement").filter({ hasText: "Stade municipal" })
    ).toContainText("Entraînement");

    // Bilan puis annulation, depuis sa page.
    await page.goto("/entrainement");
    await carte.click();
    await page.getByTestId("champ-bilan").fill("Bonne intensité");
    await page.getByTestId("enregistrer-bilan").click();
    await expect(page.getByTestId("enregistre")).toBeVisible();
    await expect(page.getByTestId("champ-bilan")).toHaveValue("Bonne intensité");
    await page.getByTestId("basculer-annulation").click();
    await expect(page.getByTestId("evenement-annule")).toBeVisible();
    await page.getByTestId("retour-evenement").click();
    await expect(carte.getByTestId("etat-entrainement")).toHaveText("Annulé");

    // Rien ne dépasse en largeur sur un téléphone.
    const debordement = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(debordement).toBeLessThanOrEqual(0);

    // Les anciennes adresses n'existent plus.
    expect((await page.goto("/presence"))?.status()).toBe(404);
  });

  test("le coach règle son groupe, filtre, compose et crée ses exercices (D75)", async ({
    page,
  }) => {
    await sInscrire(page, "exercices");
    await creerClub(page, "ESSAI CLUB EXERCICES");

    // Les deux onglets du module ; « Exercices » s'ouvre.
    await page.goto("/entrainement");
    await expect(page.getByTestId("onglet-entrainement-programme")).toHaveAttribute(
      "aria-current",
      "page"
    );
    await page.getByTestId("onglet-entrainement-exercices").click();
    await expect(page).toHaveURL(/\/entrainement\/exercices$/u);

    // 1. Le groupe du jour : 14 joueurs, intensité haute.
    await expect(page.getByTestId("nombre-joueurs")).toHaveText("16");
    await page.getByTestId("joueurs-moins").click();
    await page.getByTestId("joueurs-moins").click();
    await expect(page.getByTestId("nombre-joueurs")).toHaveText("14");
    await page.getByTestId("intensite-haute").click();
    await expect(page.getByTestId("intensite-haute")).toHaveAttribute("aria-pressed", "true");

    // 2. L'entraînement proposé : d'abord en résumé (les filtres restent en haut),
    // puis ouvert : cinq temps, une durée totale.
    await expect(page.getByTestId("resume-propose").locator("li")).toHaveCount(5);
    await page.getByTestId("ouvrir-propose").click();
    const proposes = page.getByTestId("temps-propose");
    await expect(proposes).toHaveCount(5);
    const totalAvant = Number(
      (await page.getByTestId("duree-totale").innerText()).replace(/\D/gu, "")
    );
    expect(totalAvant).toBeGreaterThan(30);

    // « Changer » sur le temps tactique : un autre exercice prend la place.
    const tactique = page.locator('[data-test="temps-propose"][data-temps="tactique"]');
    const avant = await tactique.getByTestId("titre-exercice").innerText();
    await tactique.getByTestId("changer-exercice").click();
    await expect(tactique.getByTestId("titre-exercice")).not.toHaveText(avant);

    // 3. Le filtre « Tactique » ne montre que de la tactique, et tout de suite.
    const debut = Date.now();
    await page.getByTestId("filtre-tactique").click();
    await expect(page.getByTestId("filtre-tactique")).toHaveAttribute("aria-pressed", "true");
    const cartes = page.getByTestId("liste-exercices").getByTestId("carte-exercice");
    await expect(cartes.first()).toBeVisible();
    test.info().annotations.push({
      type: "réaction du filtre (ms)",
      description: String(Date.now() - debut),
    });
    const categories = await cartes.evaluateAll((noeuds) =>
      noeuds.map((noeud) => noeud.getAttribute("data-categorie"))
    );
    expect(categories.length).toBeGreaterThan(0);
    expect(new Set(categories)).toEqual(new Set(["tactique"]));
    // Les exercices pas adaptés à 14 joueurs en intensité haute sont annoncés, pas cachés en silence.
    await expect(page.getByTestId("exercices-masques")).toBeVisible();

    // Ouvrir une carte : le déroulement apparaît.
    await cartes.first().getByTestId("ouvrir-exercice").click();
    await expect(cartes.first().getByTestId("detail-exercice")).toBeVisible();

    // Ajouter un exercice en plus : il rejoint l'entraînement, la durée totale monte.
    const aAjouter = page
      .getByTestId("liste-exercices")
      .getByTestId("ajouter-exercice")
      .first();
    await aAjouter.click();
    await expect(
      page.getByTestId("exercices-en-plus").getByTestId("carte-en-plus")
    ).toHaveCount(1);
    const totalApres = Number(
      (await page.getByTestId("duree-totale").innerText()).replace(/\D/gu, "")
    );
    expect(totalApres).toBeGreaterThan(totalAvant);

    // Le réglage est gardé sur le téléphone.
    await page.reload();
    await expect(page.getByTestId("nombre-joueurs")).toHaveText("14");
    await expect(page.getByTestId("intensite-haute")).toHaveAttribute("aria-pressed", "true");
    // Le résumé compte les cinq temps et l'exercice ajouté en plus.
    await expect(page.getByTestId("resume-propose").locator("li")).toHaveCount(6);

    // Rien ne dépasse en largeur sur un téléphone.
    const debordement = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect(debordement).toBeLessThanOrEqual(0);

    // 4. Créer son exercice (seulement si la migration 0012 est jouée).
    const tablePrete = await tableExiste("exercices");
    if (!tablePrete) {
      await expect(page.getByTestId("creer-exercice")).toHaveCount(0);
      await page.getByTestId("filtre-mes").click();
      await expect(page.getByTestId("exercices-table-pas-prete")).toBeVisible();
      return;
    }
    await page.getByTestId("creer-exercice").click();
    await page.getByTestId("champ-titre").fill("Rondo maison 6 contre 3");
    await page.getByTestId("champ-categorie").selectOption("tactique");
    await page.getByTestId("champ-duree").fill("14");
    await page.getByTestId("champ-joueurs-min").fill("9");
    await page.getByTestId("champ-joueurs-max").fill("18");
    await page.locator('label:has([data-test="champ-intensite-haute"])').click();
    await page
      .getByTestId("champ-deroulement")
      .fill("Carré de 15 m\nSix conservent, trois pressent");
    await page.getByTestId("enregistrer-exercice").click();
    await expect(page.getByTestId("exercice-enregistre")).toBeVisible();
    await expect(page.getByTestId("filtre-mes")).toHaveAttribute("aria-pressed", "true");
    const mien = page
      .getByTestId("liste-exercices")
      .getByTestId("carte-exercice")
      .filter({ hasText: "Rondo maison 6 contre 3" });
    await expect(mien).toHaveCount(1);
    await expect(mien.getByTestId("duree-exercice")).toContainText("14");

    // Il peut être proposé : il est aussi dans la catégorie Tactique.
    await page.getByTestId("filtre-tactique").click();
    await expect(page.getByTestId("liste-exercices")).toContainText("Rondo maison 6 contre 3");

    // Et se supprime.
    await page.getByTestId("filtre-mes").click();
    await mien.getByTestId("ouvrir-exercice").click();
    page.once("dialog", (dialogue) => void dialogue.accept());
    await mien.getByTestId("supprimer-exercice").click();
    await expect(page.getByTestId("exercice-supprime")).toBeVisible();
    await expect(page.getByTestId("aucun-exercice")).toBeVisible();
  });

  test("un joueur n'a que le programme : ni onglet Exercices, ni accès par l'adresse (D75)", async ({
    page,
    browser,
  }) => {
    await sInscrire(page, "inviteur-exercices");
    await creerClub(page, "ESSAI CLUB EXERCICES JOUEUR");

    // Invitation d'un joueur dans la première équipe du club.
    await page.getByTestId("invitation-role").selectOption("joueur");
    await page.locator("#invitation-equipe").selectOption({ index: 1 });
    await page.getByTestId("creer-invitation").click();
    const lien = await page.getByTestId("lien-invitation").first().textContent();
    expect(lien).toContain("/invitation/");

    const autre = await browser.newContext();
    const pageJoueur = await autre.newPage();
    await pageJoueur.goto(lien ?? "");
    await pageJoueur.getByTestId("lien-connexion").click();
    const joueur = compteJetable("joueur-exercices");
    await pageJoueur.getByTestId("onglet-inscription").click();
    await pageJoueur.getByLabel("Nom et prénom").fill(joueur.nom);
    await pageJoueur.getByLabel("Adresse e-mail").fill(joueur.email);
    await pageJoueur.getByLabel("Mot de passe").fill(joueur.motDePasse);
    await pageJoueur.getByTestId("envoyer").click();
    await pageJoueur.getByTestId("bouton-rejoindre").click();
    await expect(pageJoueur.getByTestId("message-invitation")).toContainText("C'est fait");

    // Le programme, sans onglets ni bouton de programmation.
    await pageJoueur.goto("/entrainement");
    await expect(pageJoueur.getByTestId("titre-module")).toHaveText("Entraînement");
    await expect(pageJoueur.getByTestId("onglet-entrainement-exercices")).toHaveCount(0);
    await expect(pageJoueur.getByTestId("programmer-entrainement")).toHaveCount(0);

    // L'adresse forcée des exercices, et celle de la création, renvoient au programme.
    await pageJoueur.goto("/entrainement/exercices");
    await expect(pageJoueur).toHaveURL(/\/entrainement$/u);
    await pageJoueur.goto("/entrainement/exercices/nouveau");
    await expect(pageJoueur).toHaveURL(/\/entrainement$/u);
    await autre.close();
  });
});
