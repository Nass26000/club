import { expect, test } from "@playwright/test";

import { colonneExiste, tableExiste } from "../rls/aide";
import { CONFIGURE, creerClub, ouvrirMenu, sInscrire } from "./aide";

/**
 * D85 — la fiche du club, la compétition d'un match et le module Classement.
 *
 * Avant la migration 0016, le calendrier doit rester lisible et les écrans
 * nouveaux doivent le dire, sans casser. Après, le responsable saisit un
 * classement et le retrouve, sa ligne en vert.
 */

let evenementsPrets: boolean | null = null;
let migration16: boolean | null = null;

test.describe("classement et fiche du club (D85)", () => {
  test.skip(!CONFIGURE, "projet Supabase « dev » pas encore configuré (.env.local)");

  test.beforeEach(async () => {
    evenementsPrets ??=
      (await tableExiste("evenements")) && (await colonneExiste("evenements", "domicile"));
    test.skip(!evenementsPrets, "migrations 0005 et 0008 pas encore jouées");
    migration16 ??= await tableExiste("classement_lignes");
  });

  test("Statistiques mène au classement et au calendrier ; un match se crée et s'affiche, avec ou sans la 0016", async ({ page }) => {
    await sInscrire(page, "classement");
    await creerClub(page, "ESSAI CLUB CLASSEMENT");

    // D98 : pour le staff, Calendrier et Classement sont rangés dans Statistiques.
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-classement")).toHaveCount(0);
    await expect(page.getByTestId("lien-calendrier")).toHaveCount(0);
    await page.getByTestId("lien-statistiques").click();
    await expect(page).toHaveURL(/\/statistiques/u);
    const sections = page.getByTestId("sections-statistiques");
    await expect(sections.getByTestId("section-active")).toHaveText("Statistiques");
    await sections.getByTestId("section").filter({ hasText: "Calendrier" }).click();
    await expect(page).toHaveURL(/\/calendrier/u);
    await expect(sections.getByTestId("section-active")).toHaveText("Calendrier");
    await sections.getByTestId("section").filter({ hasText: "Classement" }).click();
    await expect(page).toHaveURL(/\/classement/u);
    await expect(sections.getByTestId("section-active")).toHaveText("Classement");
    await expect(page.getByTestId("titre-module")).toHaveText("Classement");
    // Le cercle XI allume Statistiques sur ces écrans.
    await ouvrirMenu(page);
    await expect(page.getByTestId("lien-statistiques")).toHaveAttribute("aria-current", "page");
    await page.keyboard.press("Escape");
    if (migration16 === true) {
      await expect(page.getByTestId("classement-vide")).toBeVisible();
    } else {
      await expect(page.getByTestId("classement-pas-a-jour")).toBeVisible();
    }

    // Un match, avec une compétition seulement si la colonne existe.
    await page.goto("/evenements/nouveau?type=match");
    await page.getByTestId("champ-type").selectOption("match");
    await page.getByTestId("champ-date").fill("2027-03-06");
    await page.getByTestId("champ-heure").fill("18:00");
    await page.getByTestId("champ-adversaire").fill("Varèze FC");
    if (migration16 === true) {
      await page.getByTestId("champ-competition").fill("Régional 3 · Journée 14");
    }
    await page.getByTestId("creer-evenement").click();
    await expect(page).toHaveURL(/\/evenements\/[0-9a-f-]{36}/u);

    await page.goto("/calendrier?mois=2027-03");
    await expect(page.getByTestId("evenement")).toHaveCount(1);
    if (migration16 === true) {
      await expect(page.getByTestId("evenement-equipe")).toContainText("Régional 3 · Journée 14");
    }
  });

  test("le responsable saisit le classement et la fiche du club", async ({ page }) => {
    test.skip(migration16 !== true, "migration 0016_club_fff.sql pas encore jouée");
    await sInscrire(page, "classement-saisie");
    await creerClub(page, "ESSAI CLUB CLASSEMENT SAISIE");

    // La fiche du club, dans Paramètres.
    await page.getByTestId("champ-affiliation").fill("123456");
    await page.getByTestId("champ-email-officiel").fill("club@exemple.fr");
    await page.getByTestId("enregistrer-fiche").click();
    await expect(page.getByTestId("champ-affiliation")).toHaveValue("123456");
    await page.getByLabel("Nom du stade").fill("Stade d'essai");
    await page.getByTestId("ajouter-stade").click();
    await expect(page.getByTestId("stade")).toHaveCount(1);

    // Le classement.
    await page.goto("/classement");
    await page.getByTestId("mettre-a-jour-classement").click();
    await page.getByTestId("champ-competition").fill("Régional 3 · Poule d'essai");
    await page.getByTestId("champ-journee").fill("8");
    const rangees = page.getByTestId("rangee-classement");
    await expect(rangees).toHaveCount(2);

    const remplir = async (index: number, equipe: string, chiffres: number[]) => {
      const rangee = rangees.nth(index);
      await rangee.getByTestId("champ-equipe").fill(equipe);
      const noms = ["points", "joues", "gagnes", "nuls", "perdus", "butsPour", "butsContre"];
      for (const [i, nom] of noms.entries()) {
        await rangee.getByTestId(`champ-${nom}`).fill(String(chiffres[i]));
      }
    };
    await remplir(0, "USVO Grenoble", [20, 8, 6, 2, 0, 20, 7]);
    await remplir(1, "Notre club", [18, 8, 6, 0, 2, 24, 9]);
    await rangees.nth(1).getByLabel("C'est notre club").check();
    await page.getByTestId("enregistrer-classement").click();

    await expect(page.getByTestId("classement-enregistre")).toBeVisible();
    await expect(page.getByTestId("classement-journee")).toContainText("Après la 8e journée");
    await expect(page.getByTestId("ligne-nous")).toContainText("Notre club");
    await expect(page.getByTestId("ligne-nous")).toContainText("+15");
    await expect(page.getByTestId("ligne-classement")).toHaveCount(1);
  });
});
