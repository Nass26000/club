import { expect, test } from "@playwright/test";

import { tableExiste } from "../rls/aide";
import { CONFIGURE, compteJetable, creerClub, sansVisiteQuete, sInscrire } from "./aide";

/**
 * La maquette de XI Quête (D79) : un joueur fictif au rang C, palier 5, avec
 * 12 jours de série. Chaque onglet montre quelque chose ; cocher et valider
 * marchent (en mémoire) ; rien ne ressemble à une note sur 100 ni à un radar.
 */
/** `/demo` n'est ouvert qu'avec l'accès de démonstration allumé (D105). */
const DEMO_ALLUMEE = process.env.DEMO_LOGIN_ENABLED === "true";

test.describe("XI Quête (maquette D79)", () => {
  // La maquette vit sous `/demo`, fermé sans l'interrupteur (D105).
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
  test.beforeEach(async ({ page }, essai) => {
    if (!essai.title.includes("visite guidée")) await sansVisiteQuete(page);
  });

  test("la visite guidée s'ouvre une fois, se passe, et ne revient qu'avec le bouton (i) (D126)", async ({
    page,
  }) => {
    await page.goto("/demo/quete?onglet=aujourdhui");
    const annuler = page.getByTestId("annuler-journee");
    if (await annuler.isVisible()) await annuler.click();
    await expect(page.getByTestId("visite-quete")).toBeVisible();
    await expect(page.getByTestId("visite-titre")).toHaveText("Carte de quête");
    for (const titre of [
      "Tes quêtes",
      "Exercices requis",
      "Progression d'exercice",
      "Progression de quête",
      "Temps restant",
    ]) {
      await page.getByTestId("visite-suivant").click();
      await expect(page.getByTestId("visite-titre")).toHaveText(titre);
    }
    await page.getByTestId("visite-passer").click();
    await expect(page.getByTestId("visite-quete")).toHaveCount(0);

    // Retenue par le téléphone : elle ne revient pas au chargement suivant.
    await page.reload();
    await expect(page.getByTestId("quete-du-jour")).toBeVisible();
    await page.waitForTimeout(800);
    await expect(page.getByTestId("visite-quete")).toHaveCount(0);

    // L'anneau et le décompte suivent les cases, sans pourcentage.
    const total = await page.getByTestId("ligne-quete").count();
    // D130 : trois exercices au plus, et un conseil d'échauffement.
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(3);
    await expect(page.getByTestId("echauffement")).toBeVisible();
    await expect(page.getByTestId("anneau-jour")).toHaveText(`0/${total}`);
    await page.locator('input[name="exercice"]').first().check();
    await expect(page.getByTestId("anneau-jour")).toHaveText(`1/${total}`);
    await expect(page.getByTestId("restants")).toContainText(
      total - 1 === 1 ? "1 exercice restant" : `${total - 1} exercices restants`
    );
    await expect(page.getByTestId("decompte-minuit")).toHaveText(/\d{2}:\d{2}:\d{2}/u);

    // Le bouton (i) la relance.
    await page.getByTestId("relancer-visite").click();
    await expect(page.getByTestId("visite-titre")).toHaveText("Carte de quête");
  });

  test("les quatre onglets ont du contenu, sans note, radar ni « séance »", async ({
    page,
  }) => {
    const verifierSansNote = async () => {
      const texte = await page.locator("main").innerText();
      expect(texte).not.toMatch(/\/\s*100|séance|monarque/iu);
      await expect(page.locator("polygon")).toHaveCount(0);
    };

    await page.goto("/demo/quete");
    await expect(page.getByTestId("bandeau-demo")).toContainText("données fictives");
    await expect(page.getByTestId("carte-rang")).toHaveCount(0);
    // La carte du rang vit dans l'onglet Profil (D127).
    await page.goto("/demo/quete?onglet=progression");
    await expect(page.getByTestId("titre-onglet-quete")).toHaveText("PROFIL DU JOUEUR");
    await expect(page.getByTestId("lettre-rang")).toHaveText("C");
    await expect(page.getByTestId("titre-rang")).toHaveText("Confirmé");
    await expect(page.getByTestId("titres")).toContainText("Discipliné");
    await expect(page.getByTestId("quete-privee")).toBeVisible();
    await verifierSansNote();

    await page.goto("/demo/quete?onglet=progression");
    await expect(page.getByTestId("rang-actuel")).toContainText("Confirmé");
    await expect(page.getByTestId("axe")).not.toHaveCount(0);
    await expect(page.getByTestId("test-entree")).toHaveCount(2);
    await verifierSansNote();

    await page.goto("/demo/quete?onglet=exercices");
    // D130 : 110 fiches, moins les 7 exercices de terrain retirés ; 10 de ballon.
    await expect(page.getByTestId("fiche-quete")).toHaveCount(103);
    await page.getByTestId("section-XII").click();
    await expect(page.getByTestId("fiche-quete")).toHaveCount(10);
    await expect(page.getByTestId("fiche-quete").first()).toContainText("Jongles");
    await page.goto("/demo/quete?onglet=exercices");
    await expect(page.getByTestId("fiche-quete")).toHaveCount(103);
    await page.getByTestId("section-VIII").click();
    await expect(page.getByTestId("fiche-quete")).toHaveCount(10);
    await page.getByTestId("rang-B").click();
    await expect(page.getByTestId("fiche-quete")).toHaveCount(2);
    await page.getByTestId("fiche-quete").first().locator("summary").click();
    await expect(page.getByTestId("palier-du-joueur").first()).toBeVisible();
    await verifierSansNote();

    await page.goto("/demo/quete?onglet=guide");
    for (const partie of [
      "guide-lois",
      "guide-rangs",
      "guide-semaine",
      "guide-cardio",
      "guide-prevention",
    ]) {
      await expect(page.getByTestId(partie)).toBeVisible();
    }
    await verifierSansNote();
  });

  test("les onglets Quête, Statistiques, Profil, Classement, et les statistiques par période (D127)", async ({
    page,
  }) => {
    await page.goto("/demo/quete");
    const onglets = page.getByRole("navigation", { name: "Sections du module" });
    await expect(onglets).toContainText(/Quête.*Statistiques.*Profil.*Classement/su);

    await page.goto("/demo/quete?onglet=statistiques");
    await expect(page.getByTestId("titre-onglet-quete")).toHaveText("STATISTIQUES");
    await expect(page.getByTestId("periode-jour")).toHaveAttribute("aria-current", "page");
    for (const tuile of ["xp", "validees", "exercices", "bonus"]) {
      await expect(page.getByTestId(`stat-${tuile}`).getByTestId("valeur")).toHaveText(
        /^\d[\d\s]*$/u
      );
    }
    await expect(page.getByTestId("etat-jour")).toBeVisible();

    await page.getByTestId("periode-semaine").click();
    await expect(page).toHaveURL(/periode=semaine/u);
    await expect(page.getByTestId("graphique-xp").locator(".stat-colonne")).toHaveCount(7);
    await expect(page.getByTestId("libelle-periode")).toContainText("du ");

    await page.getByTestId("periode-mois").click();
    await expect(page).toHaveURL(/periode=mois/u);
    const joursDuMois = await page.getByTestId("graphique-xp").locator(".stat-colonne").count();
    expect(joursDuMois).toBeGreaterThanOrEqual(28);
    expect(joursDuMois).toBeLessThanOrEqual(31);
    await expect(page.getByTestId("axes-periode")).toBeVisible();
    // Ni calories ni fréquence cardiaque ici, ni note sur 100.
    await expect(page.locator("main")).not.toContainText(/calorie|bpm|\/\s*100/iu);
  });

  test("la quête du jour se coche, se valide et allonge la série", async ({ page }) => {
    await page.goto("/demo/quete?onglet=aujourdhui");
    // Une autre validation a pu passer avant (mémoire partagée) : on repart d'une journée ouverte.
    const annuler = page.getByTestId("annuler-journee");
    if (await annuler.isVisible()) {
      await annuler.click();
      await expect(page.getByTestId("quete-du-jour")).toBeVisible();
    }
    // La série se lit dans l'onglet Profil (D127).
    const lireSerie = async () => {
      await page.goto("/demo/quete?onglet=progression");
      const serie = Number.parseInt(await page.getByTestId("serie").innerText(), 10);
      await page.goto("/demo/quete?onglet=aujourdhui");
      return serie;
    };
    const serieAvant = await lireSerie();

    // La checklist allège la quête sans rien enregistrer : « pas 20 minutes » → version courte.
    const lignesCompletes = await page.getByTestId("ligne-quete").count();
    await page.getByTestId("checklist-temps-non").click();
    await expect(page.getByTestId("allegement-temps")).toBeVisible();
    // Le vendredi (deux exercices), le samedi (match) et le dimanche (repos), la
    // quête est déjà courte : rien à retirer (D130).
    const jour = new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      timeZone: "Europe/Paris",
    }).format();
    if (jour !== "vendredi" && jour !== "samedi" && jour !== "dimanche") {
      await expect(page.getByTestId("ligne-quete")).not.toHaveCount(lignesCompletes);
    }
    await page.getByTestId("checklist-temps-oui").click();
    await expect(page.getByTestId("ligne-quete")).toHaveCount(lignesCompletes);

    await expect(page.getByTestId("valider-quete")).toBeDisabled();
    for (const boite of await page.locator('input[name="exercice"]').all()) await boite.check();
    await page.getByTestId("defi-mur").check();
    await expect(page.getByTestId("valider-quete")).toBeEnabled();
    const xpAnnoncee = (await page.getByTestId("xp-a-gagner").innerText()).replace(/\D/gu, "");
    await page.getByTestId("valider-quete").click();

    await expect(page.getByTestId("quete-validee")).toBeVisible();
    await expect(page.getByTestId("xp-gagnee")).toContainText(xpAnnoncee);
    expect(await lireSerie()).toBe(serieAvant + 1);

    // Annuler rouvre la journée.
    await page.getByTestId("annuler-journee").click();
    await expect(page.getByTestId("quete-du-jour")).toBeVisible();
  });
});

test.describe("XI Quête : le classement (maquette D80)", () => {
  // La maquette vit sous `/demo`, fermé sans l'interrupteur (D105).
  test.skip(!DEMO_ALLUMEE, "accès de démonstration éteint : /demo est fermé (D105)");
  test("classe l'équipe, garde les masqués à leur place et laisse le joueur choisir", async ({
    page,
  }) => {
    await page.goto("/demo/quete?onglet=classement");
    await expect(page.getByTestId("classement-quete")).toBeVisible();
    const lignes = page.locator('[data-test="classement-quete"] ol > li');
    expect(await lignes.count()).toBeGreaterThan(5);
    await expect(page.getByTestId("ligne-masquee").first()).toContainText("Joueur masqué");
    await expect(
      page.getByTestId("ligne-masquee").first().getByTestId("silhouette")
    ).toBeVisible();
    await expect(page.getByTestId("ligne-moi")).toHaveCount(1);
    await expect(page.getByTestId("place").first()).toHaveText("1");

    // Une seule liste : ni périmètre, ni catégorie ; la place, le joueur, le rang, les points.
    await expect(page.getByTestId("perimetres")).toHaveCount(0);
    await expect(page.getByTestId("categories")).toHaveCount(0);
    await expect(page.getByTestId("rang-classe").first()).toHaveText(/^[EDCBAS]$/u);
    await expect(page.getByTestId("valeur-classee").first()).toContainText("pts");

    // L'onglet ne montre que le classement : ni carte de rang, ni réglage.
    await expect(page.getByTestId("carte-rang")).toHaveCount(0);
    await expect(page.getByTestId("visibilite-classement")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText(/\/\s*100|séance/u);

    // Le réglage vit dans Progression : apparaître avec son nom, puis redevenir anonyme.
    await page.goto("/demo/quete?onglet=progression");
    if ((await page.getByTestId("etat-visibilite").innerText()).includes("anonyme")) {
      await page.getByTestId("changer-visibilite").click();
    }
    await expect(page.getByTestId("etat-visibilite")).toContainText("ton nom");
    await page.goto("/demo/quete?onglet=classement");
    await expect(page.getByTestId("ligne-moi")).not.toContainText("anonyme");
    await page.goto("/demo/quete?onglet=progression");
    await page.getByTestId("changer-visibilite").click();
    await expect(page.getByTestId("etat-visibilite")).toContainText("anonyme");
    await page.goto("/demo/quete?onglet=classement");
    await expect(page.getByTestId("ligne-moi")).toContainText("toi");
  });
});

/**
 * XI Quête sur la vraie base (migration 0013) : un joueur invité fait son test
 * d'entrée, valide sa première quête, puis efface ses données (RGPD). Le
 * responsable, lui, ne voit que les exercices et le guide.
 */
test.describe("XI Quête (vraie base, D79)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test("un joueur commence, valide sa quête et efface tout ; le staff ne voit rien", async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);
    test.skip(
      !(await tableExiste("quete_journees")),
      "migration 0013_quete.sql pas encore jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
    );

    await sInscrire(page, "q-resp");
    await creerClub(page, "ESSAI CLUB QUETE");
    await page.getByTestId("invitation-role").selectOption("joueur");
    await page.getByTestId("creer-invitation").click();
    const lienInvitation = await page.getByTestId("lien-invitation").first().textContent();

    const contexte = await browser.newContext();
    const joueur = await contexte.newPage();
    await sansVisiteQuete(joueur);
    await joueur.goto(lienInvitation ?? "");
    await joueur.getByTestId("lien-connexion").click();
    const compte = compteJetable("q-joueur");
    await joueur.getByTestId("onglet-inscription").click();
    await joueur.getByLabel("Nom et prénom").fill(compte.nom);
    await joueur.getByLabel("Adresse e-mail").fill(compte.email);
    await joueur.getByLabel("Mot de passe").fill(compte.motDePasse);
    await joueur.getByTestId("envoyer").click();
    await joueur.getByTestId("bouton-rejoindre").click();
    await joueur.getByRole("link", { name: "Continuer" }).click();

    // Premier passage : le test d'entrée (valeurs de l'annexe C → palier 4).
    await joueur.goto("/quete");
    await expect(joueur.getByTestId("premier-pas")).toBeVisible({ timeout: 30_000 });
    const valeurs = {
      pompes: "24",
      squats: "41",
      gainage: "72",
      saut: "198",
      navette: "12",
      course: "2480",
    };
    for (const [test, valeur] of Object.entries(valeurs)) {
      await joueur.getByTestId(`test-${test}`).fill(valeur);
    }
    await joueur.getByTestId("calculer-palier").click();
    await expect(joueur.getByTestId("quete-du-jour")).toBeVisible({ timeout: 30_000 });
    // La carte du rang est dans l'onglet Profil (D127).
    await joueur.goto("/quete?onglet=progression");
    await expect(joueur.getByTestId("carte-rang")).toBeVisible({ timeout: 30_000 });
    await expect(joueur.getByTestId("lettre-rang")).toHaveText("D");
    await expect(joueur.getByTestId("carte-rang")).toContainText("Palier 4");

    // La quête du jour, cochée en entier puis validée.
    await joueur.goto("/quete?onglet=aujourdhui");
    await expect(joueur.getByTestId("quete-du-jour")).toBeVisible({ timeout: 30_000 });
    for (const boite of await joueur.locator('input[name="exercice"]').all())
      await boite.check();
    const xpAnnoncee = (await joueur.getByTestId("xp-a-gagner").innerText()).replace(
      /\D/gu,
      ""
    );
    await joueur.getByTestId("valider-quete").click();
    // Tant que la 0032 n'est pas jouée, la base refuse le ballon à la maison
    // (D130) : l'écran le dit, et le reste du parcours attend la migration.
    await expect(
      joueur.getByTestId("quete-validee").or(joueur.getByTestId("erreur-quete"))
    ).toBeVisible({
      timeout: 30_000,
    });
    if (await joueur.getByTestId("erreur-quete").isVisible()) {
      await expect(joueur.getByTestId("erreur-quete")).toContainText("attend une migration");
      await joueur.goto("/quete?onglet=progression");
      await joueur.getByTestId("effacer-quete").locator("summary").click();
      await joueur.getByTestId("confirmer-effacer").click();
      await expect(joueur.getByTestId("premier-pas")).toBeVisible({ timeout: 30_000 });
      await contexte.close();
      test.skip(true, "migration 0032 pas encore jouée : la quête avec ballon attend la base");
    }
    await expect(joueur.getByTestId("quete-validee")).toBeVisible({ timeout: 30_000 });
    await expect(joueur.getByTestId("xp-gagnee")).toContainText(xpAnnoncee);
    await joueur.goto("/quete?onglet=progression");
    await expect(joueur.getByTestId("serie")).toHaveText("1 jour", { timeout: 30_000 });

    // Le responsable du club : le classement, les exercices et le guide, jamais la quête du joueur.
    await page.goto("/quete?onglet=aujourdhui");
    await expect(
      page.getByTestId("classement-quete").or(page.getByTestId("base-pas-a-jour"))
    ).toBeVisible();
    await page.goto("/quete?onglet=exercices");
    await expect(page.getByTestId("quete-staff")).toBeVisible();
    await expect(page.getByTestId("carte-rang")).toHaveCount(0);
    await expect(page.getByTestId("quete-validee")).toHaveCount(0);

    // Le joueur efface tout (RGPD) : il revient au premier pas.
    await joueur.goto("/quete?onglet=progression");
    await joueur.getByTestId("effacer-quete").locator("summary").click();
    await joueur.getByTestId("confirmer-effacer").click();
    await expect(joueur.getByTestId("premier-pas")).toBeVisible({ timeout: 30_000 });
    await contexte.close();
  });
});
