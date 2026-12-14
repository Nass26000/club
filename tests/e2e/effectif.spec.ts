import { expect, test, type Page } from "@playwright/test";

import { colonneExiste, tableExiste } from "../rls/aide";
import { CONFIGURE, creerClub, sInscrire } from "./aide";

/**
 * Le module Effectif refondu (D67 à D71), dans un vrai navigateur.
 *
 * Deux parcours :
 *   1. ce qui marche dès la migration 0009 : onglets, terrain, bandeaux,
 *      pop-up sportive, changement de formation, liste, recherche, filtres,
 *      pagination, contrôles de la fenêtre de fiche, et l'affichage à toutes
 *      les largeurs ;
 *   2. ce qui écrit dans les tables de la 0010 : création complète, notes,
 *      composition enregistrée et relue après rechargement, capitaine,
 *      archivage, restauration, suppression confirmée ;
 *   3. l'onglet « Événements » (D100, migration 0024) : noter un fait, le score
 *      comportemental, le bouton « Événements » de la carte et son panneau.
 *
 * `CAPTURES_EFFECTIF=<dossier>` enregistre les captures d'écran.
 */

const CAPTURES = process.env.CAPTURES_EFFECTIF;
const LARGEURS = [320, 360, 375, 390, 393, 414, 428, 430, 768, 1024, 1280, 1440, 1920] as const;

let pret0009: boolean | null = null;
let pret0010: boolean | null = null;
let pret0024: boolean | null = null;

async function capturer(page: Page, nom: string, pleinePage = false): Promise<void> {
  if (CAPTURES === undefined) return;
  await page.screenshot({ path: `${CAPTURES}/${nom}.png`, fullPage: pleinePage });
}

async function debordement(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const ecran = document.querySelector(".appareil-ecran") ?? document.documentElement;
    return (
      document.documentElement.scrollWidth > window.innerWidth + 1 ||
      ecran.scrollWidth > ecran.clientWidth + 1
    );
  });
}

async function clubAvecEffectif(page: Page, etiquette: string): Promise<void> {
  await sInscrire(page, etiquette);
  await creerClub(page, `ESSAI CLUB ${etiquette.toUpperCase()}`);
  await page.goto("/effectif?onglet=liste");
  await page.getByTestId("remplir-demo").click();
  await expect(page.getByTestId("compte")).toContainText("40", { timeout: 30_000 });
}

test.describe("module Effectif", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    pret0009 ??= await colonneExiste("joueurs", "photo_le");
    test.skip(!pret0009, "migration 0009 pas encore jouée");
  });

  test("gestion d'équipe, pop-up, liste et filtres, à toutes les largeurs", async ({ page, browser }) => {
    test.setTimeout(240_000);
    await clubAvecEffectif(page, "eff-a");

    // ---- Gestion d'équipe : l'onglet par défaut, même sans aucun match ----
    await page.goto("/effectif");
    await expect(page.getByTestId("onglet-actif")).toHaveText("Composition");
    const terrain = page.getByTestId("terrain-titulaires");
    await expect(terrain.getByTestId("carte-joueur")).toHaveCount(11);
    // Aucun match au calendrier : on ne range plus tout le monde en réservistes.
    const remplacants = page.getByTestId("bandeau-remplacants").getByTestId("carte-joueur");
    expect(await remplacants.count()).toBeGreaterThan(0);
    await expect(page.getByTestId("bandeau-remplacants").getByTestId("compteur")).toHaveText(
      `(${await remplacants.count()})`
    );
    // Pas de note inventée : un joueur jamais noté affiche « – ».
    await expect(terrain.getByTestId("note-generale-carte").first()).toHaveText("–");
    await capturer(page, "gestion-390", true);

    // ---- La pop-up sportive ----
    const premier = terrain.getByTestId("carte-joueur").first();
    const nom = ((await premier.getByTestId("nom-sur-terrain").textContent()) ?? "").trim();
    const debut = Date.now();
    await premier.click();
    const fenetre = page.getByTestId("fenetre-joueur");
    await expect(fenetre.getByTestId("nom-fenetre")).toContainText(nom);
    console.log(`pop-up ouverte en ${Date.now() - debut} ms`);
    await expect(fenetre.getByTestId("note-generale")).toHaveText("–");
    await expect(fenetre.getByTestId("infos-joueur")).toContainText("Non évalué");
    await expect(fenetre.getByTestId("disponibilite-fenetre")).toBeVisible();
    await expect(fenetre.getByTestId("styles-jeu")).toBeVisible();
    await page.waitForTimeout(300);
    await capturer(page, "popup-390");
    await page.keyboard.press("Escape");
    await expect(fenetre).toHaveCount(0);

    // Une proposition non enregistrée peut s'enregistrer telle quelle.
    await expect(page.getByTestId("enregistrer-composition")).toBeVisible();

    // ---- Changer de formation garde onze titulaires distincts ----
    await page.getByTestId("choix-formation").selectOption("3-5-2");
    await expect(terrain.getByTestId("carte-joueur")).toHaveCount(11);
    await expect(page.getByTestId("barre-enregistrement")).toBeVisible();
    await page.getByTestId("annuler-changements").click();
    await expect(page.getByTestId("choix-formation")).toHaveValue("4-3-3");

    // ---- Remplacer : un titulaire et un remplaçant échangent leur place ----
    await premier.click();
    await fenetre.getByTestId("action-remplacer").click();
    await expect(page.getByTestId("mode-remplacement")).toBeVisible();
    const remplacant = page.getByTestId("bandeau-remplacants").getByTestId("carte-joueur").first();
    const idRemplacant = await remplacant.getAttribute("data-joueur");
    await remplacant.click();
    await expect(terrain.locator(`[data-joueur="${idRemplacant}"]`)).toHaveCount(1);
    await expect(terrain.getByTestId("carte-joueur")).toHaveCount(11);
    await page.getByTestId("annuler-changements").click();

    // ---- Rester appuyé ouvre la fenêtre, et elle reste quand le doigt se lève (D115) ----
    const boite = (await premier.boundingBox())!;
    await page.mouse.move(boite.x + boite.width / 2, boite.y + 20);
    await page.mouse.down();
    await expect(fenetre).toBeVisible();
    await page.mouse.up();
    await page.waitForTimeout(300);
    await expect(fenetre.getByTestId("nom-fenetre")).toContainText(nom);
    await page.keyboard.press("Escape");
    await expect(fenetre).toHaveCount(0);

    // ---- L'icône à côté du joueur : le remplacement, sans ouvrir la fenêtre (D115) ----
    await expect(terrain.getByTestId("icone-remplacer")).toHaveCount(11);
    const icone = terrain.getByTestId("icone-remplacer").first();
    await icone.click();
    await expect(page.getByTestId("mode-remplacement")).toBeVisible();
    await expect(fenetre).toHaveCount(0);
    await icone.click(); // un second toucher repose le joueur
    await expect(page.getByTestId("mode-remplacement")).toHaveCount(0);
    await icone.click();
    // Toucher l'icône d'un autre joueur vaut toucher ce joueur.
    await page.getByTestId("bandeau-remplacants").getByTestId("icone-remplacer").first().click();
    await expect(terrain.locator(`[data-joueur="${idRemplacant}"]`)).toHaveCount(1);
    await expect(terrain.getByTestId("carte-joueur")).toHaveCount(11);
    await page.getByTestId("annuler-changements").click();

    // ---- La liste de l'effectif ----
    await page.getByTestId("onglet-liste").click();
    await expect(page).toHaveURL(/onglet=liste/u);
    await expect(page.getByTestId("compte")).toContainText("40");
    await expect(page.getByTestId("joueur")).toHaveCount(10); // 10 par page
    await page.getByTestId("page-suivante").click();
    await expect(page.getByTestId("page-courante")).toHaveText("Page 2 sur 4");
    await capturer(page, "liste-390", true);

    // Recherche par nom, insensible aux accents et aux majuscules.
    const nomCherche = ((await page.getByTestId("nom-du-joueur").first().textContent()) ?? "").trim();
    await page.getByTestId("recherche").fill(nomCherche.toLowerCase());
    await expect(page.getByTestId("nom-du-joueur").first()).toContainText(nomCherche);
    await page.getByTestId("recherche").fill("zzzzzz");
    await expect(page.getByTestId("aucun-joueur")).toBeVisible();
    await page.getByTestId("recherche").fill("");

    // Filtres combinés : poste + équipe.
    await page.getByTestId("bouton-filtres").click();
    await page.getByTestId("filtre-poste").selectOption("gardien");
    const gardiens = Number(((await page.getByTestId("compte").textContent()) ?? "").match(/\d+/u)?.[0]);
    expect(gardiens).toBeGreaterThan(0);
    expect(gardiens).toBeLessThan(40);
    const equipes = await page.getByTestId("filtre-equipe").locator("option").evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value).filter((valeur) => valeur.length > 0)
    );
    await page.getByTestId("filtre-equipe").selectOption(equipes[0] ?? "");
    const combines = Number(((await page.getByTestId("compte").textContent()) ?? "").match(/\d+/u)?.[0]);
    expect(combines).toBeLessThanOrEqual(gardiens);

    // Sous-onglets : titulaires de la composition affichée.
    await page.getByTestId("filtre-poste").selectOption("");
    await page.getByTestId("filtre-equipe").selectOption("");
    await page.getByTestId("sous-onglet-titulaire").click();
    await expect(page.getByTestId("compte")).toContainText("11");
    await page.getByTestId("sous-onglet-tous").click();

    // ---- La fenêtre de fiche : contrôles champ par champ, sans rien perdre ----
    await page.getByTestId("ajouter-joueur").click();
    const fiche = page.getByTestId("fenetre-fiche");
    await expect(fiche).toBeVisible();
    await fiche.getByTestId("champ-prenom").fill("Essai");
    await fiche.getByTestId("champ-taille").fill("300");
    await fiche.getByTestId("enregistrer-fiche").click();
    await expect(fiche.getByTestId("erreur-nom")).toBeVisible();
    await expect(fiche.getByTestId("erreur-dateNaissance")).toBeVisible();
    await expect(fiche.getByTestId("erreur-tailleCm")).toBeVisible();
    // La saisie est conservée après l'erreur.
    await expect(fiche.getByTestId("champ-prenom")).toHaveValue("Essai");
    await fiche.getByTestId("section-sport").click();
    await fiche.getByTestId("section-identite").click();
    await expect(fiche.getByTestId("champ-prenom")).toHaveValue("Essai");
    await capturer(page, "fiche-390");
    page.once("dialog", (dialogue) => void dialogue.accept());
    await fiche.getByTestId("annuler-fiche").click();
    await expect(fiche).toHaveCount(0);

    // ---- Toutes les largeurs : rien ne déborde, onze joueurs sur le terrain ----
    const etat = await page.context().storageState();
    for (const largeur of LARGEURS) {
      const ordinateur = largeur >= 1024;
      const contexte = await browser.newContext({
        storageState: etat,
        viewport: { width: largeur, height: ordinateur ? 900 : 844 },
        hasTouch: !ordinateur,
        isMobile: !ordinateur,
        deviceScaleFactor: 1,
      });
      const autre = await contexte.newPage();
      await autre.goto("/effectif");
      await expect(autre.getByTestId("terrain-titulaires").getByTestId("carte-joueur")).toHaveCount(11);
      expect(await debordement(autre), `débordement à ${largeur} px`).toBe(false);
      // Les cartes du terrain ne se chevauchent pas.
      const chevauchement = await autre.evaluate(() => {
        const boites = [...document.querySelectorAll('[data-test="terrain-titulaires"] [data-test="carte-joueur"]')].map((element) => element.getBoundingClientRect());
        let pire = 0;
        for (let a = 0; a < boites.length; a += 1) {
          for (let b = a + 1; b < boites.length; b += 1) {
            const x = Math.max(0, Math.min(boites[a]!.right, boites[b]!.right) - Math.max(boites[a]!.left, boites[b]!.left));
            const y = Math.max(0, Math.min(boites[a]!.bottom, boites[b]!.bottom) - Math.max(boites[a]!.top, boites[b]!.top));
            pire = Math.max(pire, (x * y) / Math.min(boites[a]!.width * boites[a]!.height, boites[b]!.width * boites[b]!.height));
          }
        }
        return pire;
      });
      expect(chevauchement, `cartes qui se chevauchent à ${largeur} px`).toBeLessThan(0.12);
      if ([320, 390, 768, 1280].includes(largeur)) await capturer(autre, `gestion-${largeur}`, largeur < 1024);
      await autre.goto("/effectif?onglet=liste");
      await expect(autre.getByTestId("compte")).toContainText("40");
      expect(await debordement(autre), `débordement de la liste à ${largeur} px`).toBe(false);
      // Aucun texte d'une ligne ne passe sur les icônes d'action, et le nom se lit.
      const lignes = await autre.getByTestId("joueur").evaluateAll((elements) =>
        elements.slice(0, 10).map((ligne) => {
          const actions = ligne.querySelector('[data-test="actions-joueur"]')!.getBoundingClientRect();
          const nom = ligne.querySelector('[data-test="nom-du-joueur"]')!.getBoundingClientRect();
          const textes = [...ligne.children].filter((enfant) => enfant.getAttribute("data-test") !== "actions-joueur");
          const touche = textes.some((enfant) => {
            const boite = enfant.getBoundingClientRect();
            return (
              boite.width > 0 &&
              boite.right > actions.left + 1 && boite.left < actions.right - 1 &&
              boite.bottom > actions.top + 1 && boite.top < actions.bottom - 1
            );
          });
          return { touche, largeurNom: nom.width };
        })
      );
      for (const ligne of lignes) {
        expect(ligne.touche, `texte sur les icônes à ${largeur} px`).toBe(false);
        expect(ligne.largeurNom, `nom illisible à ${largeur} px`).toBeGreaterThan(20);
      }
      if ([320, 768, 1280].includes(largeur)) await capturer(autre, `liste-${largeur}`);
      await contexte.close();
    }
  });

  test("créer, noter, composer, enregistrer, archiver, supprimer (0010)", async ({ page }) => {
    test.setTimeout(240_000);
    pret0010 ??= await colonneExiste("joueurs", "archive_le");
    test.skip(!pret0010, "migration 0010 pas encore jouée");
    await clubAvecEffectif(page, "eff-b");

    // ---- Création complète par la fenêtre de fiche ----
    await page.getByTestId("ajouter-joueur").click();
    const fiche = page.getByTestId("fenetre-fiche");
    await fiche.getByTestId("champ-nom").fill("Zéphyr");
    await fiche.getByTestId("champ-prenom").fill("Élias");
    await fiche.getByTestId("champ-naissance").fill("2001-02-12");
    await fiche.getByTestId("champ-nationalite").selectOption("DZ");
    await fiche.getByTestId("champ-taille").fill("183");
    await fiche.getByTestId("champ-poids").fill("74");
    await fiche.getByTestId("champ-licence").fill(`LIC-${Date.now() % 1_000_000}`);
    await fiche.getByTestId("champ-numero").fill("77");
    await fiche.getByTestId("section-sport").click();
    await fiche.getByLabel("Attaquant").check();
    await fiche.getByLabel("Vitesse", { exact: true }).check();
    await fiche.getByTestId("section-sante").click();
    await fiche.getByTestId("champ-disponibilite").selectOption("disponible");
    await fiche.getByTestId("section-evaluations").click();
    await fiche.getByTestId("note-rapidite").fill("86");
    await fiche.getByTestId("note-gestes_techniques").fill("4");
    await fiche.getByTestId("enregistrer-fiche").click();
    await expect(fiche).toHaveCount(0, { timeout: 20_000 });

    // Répercutée tout de suite dans la liste, sans rechargement.
    await expect(page.getByTestId("compte")).toContainText("41");
    await page.getByTestId("recherche").fill("zephyr");
    await expect(page.getByTestId("nom-du-joueur")).toHaveText("Zéphyr");

    // ---- Composition : échanger, nommer capitaine, enregistrer, recharger ----
    await page.getByTestId("onglet-gestion").click();
    const terrain = page.getByTestId("terrain-titulaires");
    const titulaire = terrain.getByTestId("carte-joueur").nth(3);
    await titulaire.click();
    await page.getByTestId("fenetre-joueur").getByTestId("action-capitaine").click();
    await page.keyboard.press("Escape");
    await expect(terrain.getByTestId("brassard")).toHaveCount(1);
    await page.getByTestId("enregistrer-composition").click();
    await expect(page.getByTestId("composition-enregistree")).toBeVisible({ timeout: 20_000 });
    await page.reload();
    await expect(page.getByTestId("origine-composition")).toContainText("Composition enregistrée");
    await expect(terrain.getByTestId("brassard")).toHaveCount(1);

    // ---- Le joueur créé, ses notes dans la pop-up (seulement là) ----
    await page.getByTestId("onglet-liste").click();
    await page.getByTestId("recherche").fill("zephyr");
    const idZephyr = await page.getByTestId("ouvrir-joueur").first().getAttribute("data-joueur");
    await page.getByTestId("onglet-gestion").click();
    const carteZephyr = page.locator(`[data-joueur="${idZephyr}"]`).first();
    await carteZephyr.click();
    const popup = page.getByTestId("fenetre-joueur");
    await expect(popup.getByTestId("note-generale")).toHaveText("–");
    await expect(popup.getByTestId("infos-joueur")).toContainText("86");
    await expect(popup.getByTestId("pays-fenetre")).toHaveText("Algérie");
    // En bas de la carte, les styles de jeu écrits en toutes lettres, sans icône (5 déc.).
    await expect(popup.getByTestId("style-ecrit")).toHaveText(["Vitesse"]);
    await expect(popup.getByTestId("style-ecrit").locator("svg")).toHaveCount(0);
    await popup.getByTestId("action-role").click();
    await popup.getByLabel("Rôle", { exact: true }).fill("Ailier");
    await popup.getByTestId("saisie-note-generale").fill("78");
    await popup.getByTestId("enregistrer-role").click();
    await expect(popup.getByTestId("role-fenetre")).toHaveText("Ailier", { timeout: 20_000 });
    await expect(popup.getByTestId("note-generale")).toHaveText("78");
    await capturer(page, "popup-notee");
    await page.keyboard.press("Escape");

    // ---- Archiver, restaurer, supprimer ----
    await page.getByTestId("onglet-liste").click();
    await page.getByTestId("recherche").fill("zephyr");
    page.once("dialog", (dialogue) => void dialogue.accept());
    await page.getByTestId("archiver-joueur").click();
    await expect(page.getByTestId("aucun-joueur")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("bouton-filtres").click();
    await page.getByTestId("filtre-archives").check();
    await expect(page.getByTestId("nom-du-joueur")).toHaveText("Zéphyr");
    await page.getByTestId("restaurer-joueur").click();
    await expect(page.getByTestId("aucun-joueur")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("filtre-archives").uncheck();
    await expect(page.getByTestId("nom-du-joueur")).toHaveText("Zéphyr");

    await page.getByTestId("supprimer-joueur").click();
    const confirmation = page.getByTestId("confirmation-suppression");
    await expect(confirmation.getByTestId("confirmer-suppression")).toBeDisabled();
    await confirmation.getByTestId("saisie-confirmation").fill("SUPPRIMER");
    await confirmation.getByTestId("confirmer-suppression").click();
    await expect(page.getByTestId("aucun-joueur")).toBeVisible({ timeout: 20_000 });
    await page.reload();
    await expect(page.getByTestId("compte")).toContainText("40");
  });

  test("la photo déposée dans la fiche se voit dans la carte et sur tous les terrains (D116)", async ({ page }) => {
    test.setTimeout(240_000);
    pret0009 ??= await colonneExiste("joueurs", "photo_le");
    test.skip(!pret0009, "migration 0009 pas encore jouée");
    await clubAvecEffectif(page, "eff-photo");

    /** Une image est là ET s'est vraiment chargée (l'adresse signée répond). */
    const chargee = async (image: ReturnType<Page["locator"]>) => {
      await expect(image).toHaveCount(1, { timeout: 20_000 });
      await expect
        .poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth), { timeout: 20_000 })
        .toBeGreaterThan(0);
    };

    // ---- La fiche d'un titulaire : on y dépose une photo ----
    await page.getByTestId("onglet-gestion").click();
    const terrain = page.getByTestId("terrain-titulaires");
    const carte = terrain.getByTestId("carte-joueur").nth(2);
    const idJoueur = await carte.getAttribute("data-joueur");
    await expect(terrain.locator("img")).toHaveCount(0);
    await carte.click();
    const fenetre = page.getByTestId("fenetre-joueur");
    await fenetre.getByTestId("action-modifier").click();
    const fiche = page.getByTestId("fenetre-fiche");
    const photoFiche = fiche.getByTestId("photo-fiche").locator("visible=true");
    await photoFiche.locator("input[type=file]").setInputFiles("src/app/icon.png");
    await chargee(photoFiche.locator("img"));
    await fiche.getByTestId("fermer-fiche").click();
    await expect(fiche).toHaveCount(0);

    // ---- Composition, sans recharger, puis la carte avec les notes ----
    await chargee(terrain.locator(`[data-joueur="${idJoueur}"] img`));
    await capturer(page, "photo-composition");
    if ((await fenetre.count()) === 0) await terrain.locator(`[data-joueur="${idJoueur}"]`).click();
    await chargee(fenetre.locator("header img"));
    await page.waitForTimeout(300);
    await capturer(page, "photo-carte");

    // ---- Tactique et Consignes ----
    await page.goto("/effectif?onglet=tactique");
    await chargee(page.getByTestId("terrain-tactique").getByTestId("photo-terrain").locator("img"));
    await capturer(page, "photo-tactique", true);
    await page.goto("/effectif?onglet=consignes");
    await chargee(page.getByTestId("terrain-consignes").getByTestId("photo-terrain").locator("img"));

    // ---- Le terrain de la feuille de match ----
    await page.goto("/evenements/nouveau?type=match");
    await page.getByTestId("champ-type").selectOption("match");
    await page.getByTestId("champ-date").fill("2027-03-07");
    await page.getByTestId("champ-adversaire").fill("Adversaire");
    await page.getByTestId("creer-evenement").click();
    await expect(page.getByTestId("titre-evenement")).toBeVisible();
    await page.goto(`${page.url().split("?")[0]}/feuille`);
    await page.locator(`input[name="titulaire-${idJoueur}"]`).check();
    await page.getByTestId("enregistrer-feuille").click();
    await expect(page.getByTestId("enregistre")).toBeVisible();
    await chargee(page.getByTestId("vue-terrain").getByTestId("carte-terrain").locator("img"));
    await capturer(page, "photo-feuille");

    // ---- La fiche détaillée, d'où on la retire : les initiales reviennent partout ----
    await page.goto(`/joueurs/${idJoueur}`);
    await chargee(page.getByTestId("section-photo").locator("img"));
    await page.getByTestId("retirer-photo").click();
    await expect(page.getByTestId("photo-enregistree")).toBeVisible({ timeout: 20_000 });
    await page.goto("/effectif?onglet=tactique");
    await expect(page.getByTestId("carte-tactique").first()).toBeVisible();
    await expect(page.getByTestId("photo-terrain")).toHaveCount(0);
  });

  test("événements de comportement : noter, score, bouton et panneau de la carte (D100)", async ({ page }) => {
    test.setTimeout(240_000);
    pret0010 ??= await colonneExiste("joueurs", "archive_le");
    test.skip(!pret0010, "migration 0010 pas encore jouée");
    await clubAvecEffectif(page, "eff-evt");

    // Un titulaire du terrain : c'est sa carte qu'on ouvrira.
    await page.getByTestId("onglet-gestion").click();
    const terrain = page.getByTestId("terrain-titulaires");
    const carte = terrain.getByTestId("carte-joueur").nth(2);
    const idJoueur = await carte.getAttribute("data-joueur");
    expect(idJoueur).toBeTruthy();

    // L'onglet est là pour le responsable, sur toute la largeur.
    await page.getByTestId("onglet-evenements").click();
    await expect(page.getByTestId("onglet-actif")).toHaveText("Événements");

    pret0024 ??= await tableExiste("evenements_comportement");
    if (!pret0024) {
      await expect(page.getByTestId("evenements-pas-a-jour")).toContainText("0024");
      test.info().annotations.push({
        type: "en attente",
        description: "migration 0024 pas encore jouée : seul l'avis « pas à jour » est vérifié",
      });
      await capturer(page, "evenements-pas-a-jour");
      return;
    }

    await expect(page.getByTestId("aucun-evenement")).toBeVisible();
    const ajouter = page.getByTestId("ajouter-evenement");
    await expect(ajouter).toBeDisabled();
    await page.getByTestId("evenement-joueur").selectOption(idJoueur!);
    await page.getByTestId("evenement-type").selectOption("carton_jaune");
    // Pas de coordonnées dans la description : la base refuse.
    await page.getByTestId("evenement-description").fill("Contestation, appeler le 06 12 34 56 78");
    await ajouter.click();
    await expect(page.getByTestId("message-evenement")).toContainText("téléphone", { timeout: 20_000 });
    await page.getByTestId("evenement-description").fill("Carton pour contestation en fin de match.");
    await ajouter.click();
    await expect(page.getByTestId("message-evenement")).toContainText("enregistré", { timeout: 20_000 });
    await page.getByTestId("evenement-joueur").selectOption(idJoueur!);
    await page.getByTestId("evenement-type").selectOption("absence_non_prevenue");
    await page.getByTestId("evenement-description").fill("Absent à l'entraînement de mardi, sans prévenir.");
    await ajouter.click();
    await expect(page.getByTestId("evenement")).toHaveCount(2, { timeout: 20_000 });
    await expect(page.getByTestId("evenements-joueur")).toHaveCount(1);
    // Barème : carton jaune 1 point, absence non prévenue 2 points.
    await expect(page.getByTestId("score-joueur")).toHaveText("3 points");
    await capturer(page, "evenements-onglet", true);

    // Changer d'onglet ne remonte pas l'écran en retard : le doigt déjà posé sur
    // une carte se relevait à côté, et la carte ne s'ouvrait pas (D112).
    await page.getByTestId("onglet-gestion").click();
    await expect(terrain).toBeVisible();
    const defile = () =>
      page.evaluate(() => Math.max(window.scrollY, document.getElementById("appareil-ecran")?.scrollTop ?? 0));
    await page.evaluate(() => {
      window.scrollTo(0, 120);
      document.getElementById("appareil-ecran")?.scrollTo(0, 120);
    });
    await page.waitForTimeout(1_500);
    expect(await defile()).toBe(120);

    // ---- La carte du joueur : bouton « Événements », panneau à droite ----
    await terrain.locator(`[data-joueur="${idJoueur}"]`).first().click();
    const popup = page.getByTestId("fenetre-joueur");
    const panneau = popup.getByTestId("panneau-evenements");
    await expect(panneau).toHaveAttribute("data-ouvert", "false");
    await expect(popup.getByTestId("bouton-evenements")).toContainText("Événements (2)");
    await popup.getByTestId("bouton-evenements").click();
    await expect(panneau).toHaveAttribute("data-ouvert", "true");
    await expect(panneau.getByTestId("score-points")).toHaveText("3 points");
    await expect(panneau.getByTestId("score-detail").locator("li")).toHaveCount(2);
    await expect(panneau.getByTestId("bareme").locator("li")).toHaveCount(4);
    await expect(panneau.getByTestId("evenement-carte")).toHaveCount(2);
    await capturer(page, "evenements-panneau");
    // Échap referme d'abord le panneau, puis la carte.
    await page.keyboard.press("Escape");
    await expect(panneau).toHaveAttribute("data-ouvert", "false");
    await expect(popup).toBeVisible();
    await popup.getByTestId("bouton-evenements").click();
    await panneau.getByTestId("retour-carte").click();
    await expect(panneau).toHaveAttribute("data-ouvert", "false");
    await page.keyboard.press("Escape");
    await expect(popup).toHaveCount(0);

    // ---- Effacer : il en reste un, le score suit ----
    await page.getByTestId("onglet-evenements").click();
    page.once("dialog", (dialogue) => void dialogue.accept());
    await page.getByTestId("effacer-evenement").first().click();
    await expect(page.getByTestId("evenement")).toHaveCount(1, { timeout: 20_000 });
    await page.reload();
    await expect(page.getByTestId("evenement")).toHaveCount(1);
  });

  test("tactique et consignes : réglages, aperçu, zones d'activité (D72)", async ({ page }) => {
    test.setTimeout(240_000);
    await clubAvecEffectif(page, "eff-c");

    // ---- Tactique : la vue « OM DÉFAUT », puis la modification ----
    await page.goto("/effectif?onglet=tactique");
    await expect(page.getByTestId("onglet-actif")).toHaveText("Tactique");
    await expect(page.getByTestId("nom-tactique")).toHaveText("Tactique principale");
    await expect(page.getByTestId("terrain-tactique").getByTestId("carte-tactique")).toHaveCount(11);
    await expect(page.getByTestId("valeur-dispositif")).toHaveText("4-3-3");
    await capturer(page, "tactique-390", true);
    // Chaque carte tient entière dans le terrain.
    const horsTerrain = await page.getByTestId("terrain-tactique").evaluate((terrain) => {
      const cadre = terrain.getBoundingClientRect();
      return [...terrain.querySelectorAll('[data-test="carte-tactique"]')].filter((carte) => {
        const boite = carte.getBoundingClientRect();
        return boite.left < cadre.left - 1 || boite.right > cadre.right + 1 || boite.top < cadre.top - 1 || boite.bottom > cadre.bottom + 1;
      }).length;
    });
    expect(horsTerrain).toBe(0);

    // Un joueur est toujours sélectionné : sa carte est en bleu, sa zone
    // d'activité en vert, son rôle expliqué sous le terrain ; toucher un autre
    // joueur change la sélection.
    // Dès l'ouverture, un joueur est sélectionné et son rôle est expliqué.
    const vue = page.getByTestId("terrain-tactique");
    await expect(vue.locator('[data-test="carte-tactique"][aria-pressed="true"]')).toHaveCount(1);
    expect(await vue.getByTestId("zone-active").count()).toBeGreaterThan(0);
    await expect(page.getByTestId("panneau-role")).toBeVisible();
    await expect(page.getByTestId("panneau-role-vide")).toHaveCount(0);
    const zonesDepart = await vue.getByTestId("zone-active").evaluateAll((cases) => cases.length);
    await vue.getByTestId("carte-tactique").nth(0).click();
    await expect(vue.getByTestId("carte-tactique").nth(0)).toHaveAttribute("aria-pressed", "true");
    await expect(vue.locator('[data-test="carte-tactique"][aria-pressed="true"]')).toHaveCount(1);
    await expect(page.getByTestId("nom-role")).toHaveText("Gardien");
    expect(zonesDepart).toBeGreaterThan(0);
    // Toucher n'importe où sur la case suffit (Nassim, 5 déc.) : le joueur est
    // choisi DÈS L'APPUI, avant que le doigt se lève, et sa zone s'allume.
    const coin = vue.getByTestId("carte-tactique").nth(5);
    const boite = (await coin.boundingBox())!;
    await page.mouse.move(boite.x + 2, boite.y + 2);
    await page.mouse.down();
    await expect(coin).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
    expect(await vue.getByTestId("zone-active").count()).toBeGreaterThan(0);
    await page.mouse.up();
    await vue.getByTestId("carte-tactique").nth(6).click({ position: { x: 3, y: 3 } });
    await expect(vue.getByTestId("carte-tactique").nth(6)).toHaveAttribute("aria-pressed", "true", {
      timeout: 1_000,
    });
    await expect(page.getByTestId("role-suivant")).toBeDisabled(); // vue : consultation seulement

    await page.getByTestId("modifier-tactique").click();
    const apercu = page.getByTestId("apercu-dispositif");
    const hauteur = async () =>
      apercu.getByTestId("carte-tactique").nth(2).evaluate((element) => element.getBoundingClientRect().top);

    // Présélection ◀ ▶ : elle règle les trois menus.
    await page.getByTestId("preselection-suivante").click();
    await expect(page.getByTestId("nom-preselection")).toHaveText("Pressing haut");
    await expect(page.getByTestId("choix-approche")).toHaveValue("haute");
    await page.getByTestId("preselection-suivante").click();
    await expect(page.getByTestId("nom-preselection")).toHaveText("Possession");
    await expect(page.getByTestId("choix-dispositif")).toHaveValue("4-2-3-1");
    await expect(page.getByTestId("choix-style")).toHaveValue("passes_courtes");

    // Chaque menu déroulant change l'aperçu ; un réglage à la main rend la présélection « personnalisée ».
    // (Un dispositif avec des latéraux : les consignes les font monter plus bas.)
    await page.getByTestId("choix-dispositif").selectOption("4-4-2");
    await expect(page.getByTestId("nom-preselection")).toHaveText("Personnalisée");
    await expect(apercu.getByTestId("carte-tactique")).toHaveCount(11);
    await page.getByTestId("choix-approche").selectOption("basse");
    const basse = await hauteur();
    await page.getByTestId("choix-approche").selectOption("haute");
    // Relu jusqu'à ce que l'aperçu soit redessiné (il glisse vers sa place).
    await expect.poll(hauteur).toBeLessThan(basse);
    // En modification aussi : la zone s'allume, et le rôle se règle sous l'aperçu.
    await apercu.getByTestId("carte-tactique").nth(4).click();
    expect(await apercu.getByTestId("zone-active").count()).toBeGreaterThan(0);
    const roleApercu = await page.getByTestId("nom-role").textContent();
    await page.getByTestId("role-suivant").click();
    await expect(page.getByTestId("nom-role")).not.toHaveText(roleApercu ?? "");
    // L'objectif du rôle se règle ici aussi (l'onglet « Rôles » des Consignes
    // a été retiré le 5 déc. : il faisait doublon avec ce panneau).
    await page.getByTestId("objectif-suivant").click();
    await expect(page.getByTestId("nom-objectif")).toHaveText("Attaquer");
    // Les points forts du rôle, chacun avec sa coche dessinée.
    await expect(page.getByTestId("panneau-role").getByRole("list").first().locator("li svg").first()).toBeVisible();
    await capturer(page, "tactique-edition-390", true);

    // Sur ordinateur (le faux téléphone, D64) : une seule colonne, des cartes
    // qui ne se chevauchent pas, des onglets qui tiennent.
    {
      const contexte = await page.context().browser()!.newContext({
        storageState: await page.context().storageState(),
        viewport: { width: 1440, height: 900 },
        hasTouch: false,
        isMobile: false,
        deviceScaleFactor: 1,
      });
      const ordinateur = await contexte.newPage();
      await ordinateur.goto("/effectif?onglet=tactique");
      // En consultation : le terrain grandit avec la hauteur de l'écran, sans
      // se déformer (3/4, D113), et le panneau du rôle se place à sa droite.
      await expect(ordinateur.getByTestId("terrain-tactique")).toBeVisible({ timeout: 30_000 });
      const consultation = await ordinateur.evaluate(() => {
        const terrain = document.querySelector('[data-test="terrain-tactique"]')!.getBoundingClientRect();
        const panneau = document.querySelector(".tactique-panneau-role")!.getBoundingClientRect();
        return { largeur: terrain.width, hauteur: terrain.height, droite: terrain.right, haut: terrain.top, panneauGauche: panneau.left, panneauHaut: panneau.top };
      });
      expect(consultation.hauteur, "le terrain prend la hauteur de l'écran").toBeGreaterThan(640);
      expect(consultation.largeur / consultation.hauteur, "le terrain n'est pas déformé").toBeCloseTo(0.75, 2);
      expect(consultation.panneauGauche, "le panneau du rôle est à droite du terrain").toBeGreaterThan(consultation.droite);
      expect(consultation.panneauHaut, "le panneau du rôle est visible sans descendre").toBeLessThan(consultation.haut + 200);
      // Nouveau contexte sans cache : en développement, la page met plusieurs
      // secondes à devenir interactive, et un clic trop tôt est perdu.
      await expect(async () => {
        if (await ordinateur.getByTestId("modifier-tactique").isVisible()) {
          await ordinateur.getByTestId("modifier-tactique").click({ timeout: 2_000 });
        }
        await expect(ordinateur.getByTestId("edition-tactique")).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 45_000 });
      const cartes = ordinateur.getByTestId("apercu-dispositif");
      await expect(cartes.getByTestId("carte-tactique")).toHaveCount(11);
      // En modification : réglages à gauche, aperçu à droite, qui remplit sa colonne.
      const apercu = await ordinateur.evaluate(() => {
        const terrain = document.querySelector('[data-test="apercu-dispositif"]')!;
        const colonne = terrain.parentElement!.parentElement!.getBoundingClientRect();
        return { terrain: terrain.getBoundingClientRect().width, colonne: colonne.width };
      });
      expect(apercu.terrain, "l'aperçu remplit sa colonne").toBeGreaterThan(apercu.colonne * 0.8);
      for (const preselection of [0, 1, 2, 3]) {
        if (preselection > 0) await ordinateur.getByTestId("preselection-suivante").click();
        const pire = await cartes.evaluate((terrain) => {
          const boites = [...terrain.querySelectorAll('[data-test="carte-tactique"]')].map((element) => element.getBoundingClientRect());
          let maximum = 0;
          for (let a = 0; a < boites.length; a += 1) {
            for (let b = a + 1; b < boites.length; b += 1) {
              const x = Math.max(0, Math.min(boites[a]!.right, boites[b]!.right) - Math.max(boites[a]!.left, boites[b]!.left));
              const y = Math.max(0, Math.min(boites[a]!.bottom, boites[b]!.bottom) - Math.max(boites[a]!.top, boites[b]!.top));
              maximum = Math.max(maximum, (x * y) / Math.min(boites[a]!.width * boites[a]!.height, boites[b]!.width * boites[b]!.height));
            }
          }
          return maximum;
        });
        expect(pire, `cartes qui se chevauchent (présélection ${preselection})`).toBeLessThan(0.12);
      }
      expect(await debordement(ordinateur)).toBe(false);
      await capturer(ordinateur, "tactique-edition-1440");
      await ordinateur.goto("/effectif?onglet=liste");
      await capturer(ordinateur, "liste-1440");
      // La fiche se pose exactement sur l'écran du faux téléphone.
      await expect(async () => {
        await ordinateur.getByTestId("modifier-joueur").first().click({ timeout: 2_000 });
        await expect(ordinateur.locator("dialog.fenetre-fiche")).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 45_000 });
      const cadres = await ordinateur.evaluate(() => {
        const boite = document.querySelector("dialog.fenetre-fiche")!.getBoundingClientRect();
        const fiche = { left: boite.left, right: boite.right, top: boite.top, bottom: boite.bottom };
        // L'écran du téléphone : le cadre moins son bord de 12 px (la fiche couvre aussi la barre du haut).
        const cadre = document.querySelector(".appareil")!.getBoundingClientRect();
        return { fiche, ecran: { left: cadre.left + 12, right: cadre.right - 12, top: cadre.top + 12, bottom: cadre.bottom - 12 } };
      });
      expect(cadres.fiche.left).toBeGreaterThanOrEqual(cadres.ecran.left - 1);
      expect(cadres.fiche.right).toBeLessThanOrEqual(cadres.ecran.right + 1);
      expect(cadres.fiche.top).toBeGreaterThanOrEqual(cadres.ecran.top - 1);
      expect(cadres.fiche.bottom).toBeLessThanOrEqual(cadres.ecran.bottom + 1);
      await capturer(ordinateur, "fiche-1440");
      await contexte.close();
    }

    // ---- Consignes d'équipe : proposées selon le style, elles déplacent les joueurs ----
    await page.getByTestId("onglet-consignes").click();
    await expect(page.getByTestId("consignes-equipe")).toBeVisible();
    const lateraux = page.getByTestId("consigne-lateraux_offensifs");
    const carteLateral = page.getByTestId("terrain-consignes").getByTestId("carte-tactique").nth(1);
    const avant = await carteLateral.evaluate((element) => element.getBoundingClientRect().top);
    await lateraux.check();
    await expect(lateraux).toBeChecked();
    await expect
      .poll(() => carteLateral.evaluate((element) => element.getBoundingClientRect().top))
      .toBeLessThan(avant);
    // Une consigne contraire décoche l'autre.
    await page.getByTestId("consigne-rester_en_position").check();
    await expect(lateraux).not.toBeChecked();
    // Une consigne non proposée par le style est grisée.
    await expect(page.getByTestId("consigne-chercher_pivot")).toBeDisabled();
    await capturer(page, "consignes-390", true);

    // Plus d'onglet « Rôles » à côté des consignes d'équipe (Nassim, 5 déc.) :
    // les rôles se règlent dans l'onglet Tactique.
    await expect(page.getByTestId("sous-consignes-roles")).toHaveCount(0);
    await expect(page.getByTestId("barre-consignes")).toBeVisible();

    // ---- Enregistrement (migration 0011) ----
    const tablePrete = await colonneExiste("tactiques", "roles");
    if (!tablePrete) return;
    await page.getByTestId("sauvegarder-consignes").click();
    await expect(page.getByTestId("message-tactique")).toHaveText("Tactique enregistrée.", { timeout: 20_000 });
    await page.reload();
    // L'adresse garde l'onglet : Consignes est déjà ouvert après le rechargement.
    await expect(page.getByTestId("onglet-actif")).toHaveText("Consignes");
    await expect(page.getByTestId("consigne-rester_en_position")).toBeChecked();
    // Le dispositif de la tactique active est devenu la formation de la composition.
    await page.getByTestId("onglet-gestion").click();
    await expect(page.getByTestId("choix-formation")).toHaveValue("4-4-2");
    await expect(page.getByTestId("choix-formation")).toBeDisabled();
  });
});
