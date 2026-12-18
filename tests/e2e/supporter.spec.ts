import { expect, test, type Page } from "@playwright/test";

import { fonctionExiste, publicationPossible, tableExiste, validerClub } from "../rls/aide";
import { compteJetable, CONFIGURE, creerClub, sInscrire } from "./aide";

/**
 * D86, D87 puis D88 — l'espace supporter, avec son compte à lui.
 *   · sans compte, on arrive sur la connexion de l'espace supporter ;
 *   · le responsable publie le club ; l'Actu club se fait toute seule (D88), et
 *     le staff peut y ajouter une actu écrite (D96) ;
 *   · un supporter s'inscrit (case 15 ans), choisit le club, ouvre Actus
 *     (Actu club, Actu football), puis supprime son compte.
 * D92 — les Shorts : l'icône en haut à droite, la page à deux onglets (Club,
 * Shorts), le « + » du responsable, « Importer depuis l'appareil ».
 */

let migration18: boolean | null = null;
let migration21: boolean | null = null;
let migration23: boolean | null = null;

/** Une vraie petite vidéo WebM (1,5 s), filmée par le navigateur d'une toile qui change de couleur. */
async function petiteVideo(page: Page): Promise<Buffer> {
  const octets = await page.evaluate(async () => {
    const toile = document.createElement("canvas");
    toile.width = 180;
    toile.height = 320;
    const dessin = toile.getContext("2d");
    const flux = toile.captureStream(15);
    const enregistreur = new MediaRecorder(flux, { mimeType: "video/webm" });
    const morceaux: Blob[] = [];
    enregistreur.ondataavailable = (evenement) => morceaux.push(evenement.data);
    const fini = new Promise((resoudre) => (enregistreur.onstop = resoudre));
    enregistreur.start();
    for (let image = 0; image < 22; image += 1) {
      if (dessin !== null) {
        dessin.fillStyle = image % 2 === 0 ? "#5AF502" : "#050A09";
        dessin.fillRect(0, 0, 180, 320);
      }
      await new Promise((resoudre) => setTimeout(resoudre, 70));
    }
    enregistreur.stop();
    await fini;
    return Array.from(new Uint8Array(await new Blob(morceaux).arrayBuffer()));
  });
  return Buffer.from(octets);
}

test.describe("espace supporter (D86, D87)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    migration18 ??= await tableExiste("supporters");
    migration21 ??= await fonctionExiste("shorts_de_tous");
    migration23 ??= await fonctionExiste("publier_short", {
      p_id: "00000000-0000-0000-0000-000000000000",
      p_destination: "club",
    });
  });

  test("sans compte, l'espace supporter demande de se connecter (page unique, D102)", async ({
    page,
  }) => {
    await page.goto("/supporter");
    // Au premier passage, le serveur de développement compile la page : plus de 5 s.
    await expect(page).toHaveURL(/\/connexion\?espace=supporter&suite=%2Fsupporter$/u, {
      timeout: 20_000,
    });
    // À l'inscription, « Je suis supporter » est choisi d'avance, avec la case 15 ans.
    await page.getByTestId("onglet-inscription").click();
    await expect(page.getByTestId("choix-supporter")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("case-quinze-ans")).toBeVisible();
    await page.getByTestId("choix-club").click();
    await expect(page.getByTestId("case-quinze-ans")).toHaveCount(0);

    // L'ancienne adresse renvoie à la page unique, sans perdre sa suite.
    await page.goto("/supporter/connexion?suite=%2Fshorts");
    // Next ajoute `espace=supporter` à la requête : l'ordre des paramètres peut varier.
    await expect(page).toHaveURL(/\/connexion\?(?=.*espace=supporter)(?=.*suite=%2Fshorts)/u);
    await expect(page.getByTestId("lien-supporter")).toHaveCount(0);
  });

  test("le club publie, un supporter inscrit ouvre ses actus puis supprime son compte", async ({
    page,
    browser,
  }) => {
    test.skip(migration18 !== true, "migration 0018_supporter_compte.sql pas encore jouée");
    test.skip(!(await publicationPossible()), "validateur d'essai absent (npm run essais:validateur)");
    // Le plus long parcours : club, Short, supporter, Actu football, Mon équipe (D94).
    test.setTimeout(150_000);
    const nomClub = `ESSAI CLUB FANS ${Date.now()}`;

    // Le responsable : club, numéro d'affiliation, publication.
    await sInscrire(page, "resp-fans");
    // Sans club, aucun Short à voir : pas d'icône en haut à droite (D92).
    await expect(page.getByTestId("barre-application")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("icone-shorts")).toHaveCount(0);
    await creerClub(page, nomClub);
    await page.getByTestId("champ-affiliation").fill("123456");
    await page.getByTestId("enregistrer-fiche").click();
    await expect(page.getByTestId("champ-affiliation")).toHaveValue("123456");
    // Depuis la 0027 (D112) : demander la validation, puis le validateur la donne.
    if (await page.getByTestId("demander-validation").isVisible()) {
      await page.getByTestId("demander-validation").click();
      await expect(page.getByTestId("validation-en-attente")).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId("basculer-supporter")).toHaveCount(0);
      const clubId = await page
        .getByTestId("section-club")
        .locator('input[name="clubId"]')
        .getAttribute("value");
      await validerClub(clubId ?? "");
      await page.reload();
    }
    await page.getByTestId("basculer-supporter").click();
    await expect(page.getByTestId("etat-supporter")).not.toContainText("Non publié");

    // Les Shorts (D92) : l'icône en haut à droite mène à la page Shorts ; le
    // « + » du responsable ouvre « Importer depuis l'appareil ».
    if (migration21 === true) {
      await page.goto("/accueil");
      const icone = page.getByTestId("icone-shorts");
      await expect(icone).toBeVisible({ timeout: 20_000 });
      const boite = await icone.boundingBox();
      const barre = await page.getByTestId("barre-application").boundingBox();
      expect(boite).not.toBeNull();
      expect(barre).not.toBeNull();
      if (boite !== null && barre !== null) {
        // En haut à droite : à la marge de la page (20 px, D113), dans la hauteur de la barre.
        expect(barre.x + barre.width - (boite.x + boite.width)).toBeLessThanOrEqual(21);
        expect(boite.y).toBeGreaterThanOrEqual(barre.y - 1);
        expect(boite.y + boite.height).toBeLessThanOrEqual(barre.y + barre.height + 1);
      }
      await icone.click();
      await expect(page).toHaveURL(/\/shorts$/u, { timeout: 30_000 });
      // Le logo SOCIAL XI à la place des pastilles Club / Shorts (D133).
      await expect(page.getByTestId("logo-social-xi")).toBeVisible();
      await expect(page.getByTestId("onglet-shorts-club")).toHaveCount(0);
      // Un seul fil (D138) : le nouveau club n'a encore rien publié, mais il voit
      // les vidéos des autres clubs publiés, s'il y en a.
      await expect(page.getByTestId("aucun-short").or(page.getByTestId("short").first())).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByTestId("club-du-short").filter({ hasText: nomClub })).toHaveCount(0);
      await page.getByTestId("bouton-plus-short").click();
      await expect(page.getByTestId("panneau-publier")).toBeVisible();
      await expect(page.getByTestId("importer-short")).toContainText("Importer depuis l'appareil");
      // Échap referme le panneau ; le « + » le rouvre.
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("panneau-publier")).toHaveCount(0);
      await expect(page.getByTestId("bouton-plus-short")).toBeFocused();
      await page.getByTestId("bouton-plus-short").click();
      await page.getByTestId("fichier-short").setInputFiles({
        name: "essai.webm",
        mimeType: "video/webm",
        buffer: await petiteVideo(page),
      });
      await expect(page.getByTestId("duree-short")).toBeVisible({ timeout: 20_000 });
      // La case d'accord des personnes filmées reste obligatoire.
      await expect(page.getByTestId("publier-short")).toBeDisabled();
      await page.getByTestId("case-accord-image").check();
      // Plus de choix d'onglet (D138) : une phrase dit qui verra la vidéo.
      await expect(page.getByTestId("destination-short")).toHaveCount(0);
      await expect(page.getByTestId("qui-voit-short")).toContainText("tous les clubs");
      await page.getByTestId("publier-short").click();
      if (migration23 === true) {
        await expect(page.getByTestId("panneau-publier")).toHaveCount(0, { timeout: 30_000 });
        // Un seul fil : la vidéo du club en tête, avec celles des autres clubs publiés.
        await expect(page.getByTestId("club-du-short").first()).toHaveText(nomClub, { timeout: 20_000 });
        await expect(page.getByTestId("club-du-short").filter({ hasText: nomClub })).toHaveCount(1);
        // Un ancien lien d'onglet mène au même fil unique.
        await page.goto("/shorts?fil=tous");
        await expect(page.getByTestId("club-du-short").filter({ hasText: nomClub })).toHaveCount(1, {
          timeout: 20_000,
        });
        // Le responsable n'a plus d'onglet à choisir : ni mention, ni bouton « Déplacer ».
        await page.goto("/club/shorts");
        await expect(page.getByTestId("short-du-club")).toHaveCount(1, { timeout: 20_000 });
        await expect(page.getByTestId("onglet-du-short")).toHaveCount(0);
        await expect(page.getByTestId("deplacer-short")).toHaveCount(0);
      } else {
        // Sans la 0023, rien n'est mis en ligne : l'écran dit qu'il manque la migration.
        await expect(page.getByTestId("erreur-short")).toContainText("migration", { timeout: 30_000 });
        test.info().annotations.push({
          type: "en attente",
          description: "migration 0023 pas jouée : publication d'un Short vérifiée sans base",
        });
        await page.keyboard.press("Escape");
      }
    }

    // Le supporter, dans un autre navigateur.
    const contexte = await browser.newContext();
    const fan = await contexte.newPage();
    const compte = compteJetable("fan");
    await fan.goto("/connexion?espace=supporter");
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

    // Son interface : le menu du supporter (cercle XI, sans « Changer de club » :
    // D90), puis l'onglet Actus.
    await fan.getByTestId("bouton-xi").click();
    await expect(fan.getByTestId("lien-supporter-actus")).toBeVisible();
    await expect(fan.getByTestId("lien-supporter-changer")).toHaveCount(0);
    await expect(fan.getByTestId("deconnexion")).toBeVisible();
    await fan.keyboard.press("Escape");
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
    // Actu football (D93) : À la une, classements, journées. Chaque partie
    // montre ses données ou dit « indisponible » (service coupé, pas de clé).
    for (const partie of ["a-la-une", "classements", "journees"]) {
      const bloc = fan.getByTestId(partie);
      await expect(bloc).toBeVisible();
      await expect(
        bloc.locator(
          `[data-test="article-lequipe"], [data-test^="classement-"], [data-test^="journees-"], [data-test="${partie}-indisponible"]`
        )
      ).not.toHaveCount(0);
    }
    for (const article of await fan.getByTestId("article-lequipe").all()) {
      await expect(article).toHaveAttribute("href", /^https:\/\/www\.lequipe\.fr\//u);
      await expect(article).toHaveAttribute("target", "_blank");
    }
    // Aucun logo : les seules images de la page sont les photos des articles.
    for (const image of await fan.locator("main img").all()) {
      await expect(image).toHaveAttribute("src", /^https:\/\/medias\.lequipe\.fr\//u);
    }
    await expect(fan.getByTestId("lien-europa-league")).toHaveAttribute(
      "href",
      /^https:\/\/fr\.uefa\.com\//u
    );
    if ((await fan.getByTestId("classement-FL1").getByTestId("voir-tout-classement").count()) > 0) {
      const ligue1 = fan.getByTestId("classement-FL1");
      const visibles = ligue1.getByTestId("ligne-ligue").filter({ visible: true });
      await expect(visibles).toHaveCount(3);
      await ligue1.getByTestId("voir-tout-classement").click();
      await expect(visibles).toHaveCount(await ligue1.getByTestId("ligne-ligue").count());
      expect(await visibles.count()).toBeGreaterThan(3);
    }
    // Mon équipe (D94) : il choisit une équipe ; le tableau d'affichage montre
    // son dernier match et le prochain, et le choix tient après rechargement.
    const menuEquipe = fan.getByTestId("menu-equipe");
    if ((await menuEquipe.count()) === 0) {
      // Le service des classements ne répond pas : le dire, ne pas réussir en silence.
      await expect(fan.getByTestId("classement-indisponible").first()).toBeVisible();
      test.info().annotations.push({
        type: "Mon équipe non exercé",
        description: "classements indisponibles (football-data.org)",
      });
    } else {
      await menuEquipe.first().selectOption({ label: "Marseille" });
      const carte = fan.getByTestId("mon-equipe");
      await expect(carte).toBeVisible({ timeout: 20_000 });
      await expect(fan.getByTestId("nom-mon-equipe")).toHaveText("Marseille");
      await expect(carte.getByTestId("dernier-match")).toBeVisible();
      await expect(carte.getByTestId("prochain-match")).toBeVisible();
      await expect(carte.locator("img")).toHaveCount(0);
      await fan.reload();
      await expect(fan.getByTestId("nom-mon-equipe")).toHaveText("Marseille", { timeout: 20_000 });
      await fan.getByTestId("changer-equipe").click();
      await fan.getByTestId("menu-equipe").selectOption({ label: "PSG" });
      await expect(fan.getByTestId("nom-mon-equipe")).toHaveText("PSG", { timeout: 20_000 });
      // « Aucune équipe » efface le choix : retour au menu.
      await fan.getByTestId("changer-equipe").click();
      await fan.getByTestId("menu-equipe").selectOption({ value: "" });
      await expect(fan.getByTestId("mon-equipe-vide")).toBeVisible({ timeout: 20_000 });
      await fan.reload();
      await expect(fan.getByTestId("mon-equipe-vide")).toBeVisible({ timeout: 20_000 });
    }
    // Les Shorts ont quitté Actus (D92) ; un ancien lien mène à la page Shorts.
    await expect(fan.getByTestId("fil-shorts")).toHaveCount(0);
    await fan.goto(`/supporter/${crypto.randomUUID()}?onglet=actus&fil=shorts`);
    await expect(fan).toHaveURL(/\/shorts$/u, { timeout: 30_000 });
    // Shorts (D89, D92) : en plein écran façon TikTok, avec J'aime et Partager seulement.
    // Le Short n'est en ligne qu'avec la 0023 (D99) : dans l'onglet « Club ».
    if (migration21 === true && migration23 === true) {
      await fan.goto("/supporter?onglet=actus");
      await expect(fan.getByTestId("fils-actus")).toBeVisible({ timeout: 20_000 });
      await fan.getByTestId("icone-shorts").click();
      await expect(fan).toHaveURL(/\/shorts$/u, { timeout: 30_000 });
      // Un seul fil (D138) : la vidéo du club qu'il suit, la plus récente, en tête.
      // Pas de « + » : il ne publie pas.
      const short = fan.getByTestId("short").first();
      await expect(fan.getByTestId("club-du-short").first()).toHaveText(nomClub, { timeout: 20_000 });
      await expect(fan.getByTestId("bouton-plus-short")).toHaveCount(0);
      await expect(fan.getByTestId("plein-ecran-shorts")).toBeVisible();
      // Une vidéo occupe tout l'écran (sur ordinateur, tout le faux téléphone).
      const hauteur = (await short.boundingBox())?.height ?? 0;
      const ecran = (await fan.getByTestId("plein-ecran-shorts").boundingBox())?.height ?? -1;
      expect(hauteur).toBeGreaterThan(400);
      expect(Math.abs(hauteur - ecran)).toBeLessThan(2);
      await expect(short.getByRole("button")).toHaveCount(2);
      // La vidéo visible se lance seule. Si le navigateur refuse le son, elle part
      // muette avec « Touchez pour le son » ; toucher met le son, puis la pause.
      const video = short.locator("video");
      const etat = () =>
        video.evaluate((v: HTMLVideoElement) => ({ pause: v.paused, muet: v.muted }));
      await expect.poll(async () => (await etat()).pause, { timeout: 20_000 }).toBe(false);
      if ((await etat()).muet) {
        await expect(fan.getByTestId("toucher-pour-le-son")).toBeVisible();
        await video.click();
        await expect.poll(async () => (await etat()).muet).toBe(false);
        await expect(fan.getByTestId("toucher-pour-le-son")).toHaveCount(0);
      }
      await video.click();
      await expect.poll(async () => (await etat()).pause).toBe(true);
      await video.click();
      await expect.poll(async () => (await etat()).pause).toBe(false);
      await expect(short.getByTestId("partager-short")).toBeVisible();
      await expect(short.getByTestId("nombre-jaime")).toHaveText("0 j'aime");
      await short.getByTestId("jaime-short").click();
      await expect(short.getByTestId("jaime-short")).toHaveAttribute("aria-pressed", "true");
      await expect(short.getByTestId("nombre-jaime")).toHaveText("1 j'aime");
      await expect(async () => {
        await fan.reload();
        await expect(short.getByTestId("nombre-jaime")).toHaveText("1 j'aime", { timeout: 2_000 });
      }).toPass({ timeout: 20_000 });
      // La flèche du haut ramène à l'écran d'avant : Actus.
      await fan.getByTestId("fermer-shorts").click();
      await expect(fan.getByTestId("plein-ecran-shorts")).toHaveCount(0, { timeout: 20_000 });
      await expect(fan.getByTestId("fils-actus")).toBeVisible();
    }
    // Le staff écrit une actu (D96) ; le supporter la lit dans Actu club.
    await page.goto("/club/actus");
    await page.getByTestId("actu-titre").fill("Assemblée du club");
    await page.getByTestId("actu-texte").fill("Rendez-vous samedi au stade.");
    await page.getByTestId("enregistrer-actu").click();
    await expect(
      page.getByTestId("actu-confirmee").or(page.getByTestId("message-erreur"))
    ).toBeVisible({ timeout: 20_000 });
    if ((await page.getByTestId("actu-confirmee").count()) === 0) {
      // La 0022 n'est pas jouée : la base refuse, et l'écran le dit en français.
      await expect(page.getByTestId("message-erreur")).toContainText("migration");
      test.info().annotations.push({
        type: "Actu écrite non exercée",
        description: "la migration 0022_actus_ecrites.sql n'est pas encore jouée",
      });
    } else {
      await expect(page.getByTestId("actu-staff").first()).toContainText("Assemblée du club");
      await fan.goto("/supporter?onglet=actus");
      await expect(fan.getByTestId("actu-ecrite").first()).toContainText("Assemblée du club", {
        timeout: 20_000,
      });
    }

    // Il supprime son compte : retour à la connexion, avec un mot.
    await fan.goto("/supporter/compte");
    await expect(fan.getByTestId("club-suivi")).toContainText(nomClub);
    await fan.getByTestId("confirmer-suppression").check();
    await fan.getByTestId("supprimer").click();
    await expect(fan).toHaveURL(/\/connexion\?supprime=1$/u, { timeout: 20_000 });
    await expect(fan.getByTestId("compte-supprime")).toBeVisible();
    await contexte.close();

    // Le responsable retire son Short, puis le club. Le « j'aime » est parti
    // avec le compte supprimé du supporter.
    if (migration21 === true) {
      await page.goto("/club/shorts");
      await expect(page.getByTestId("jaime-du-club")).toHaveText("0 j'aime");
      await page.getByTestId("retirer-short").click();
      await expect(page.getByTestId("short-retire")).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId("aucun-short")).toBeVisible();
    }

    // Le responsable retire le club : il n'est plus proposé.
    await page.goto("/club/parametres");
    await page.getByTestId("basculer-supporter").click();
    await expect(page.getByTestId("etat-supporter")).toContainText("Non publié");
  });
});
