import { expect, type Page } from "@playwright/test";

/** Outils communs aux parcours : créer un compte, créer un club. */

export const CONFIGURE =
  (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").length > 0 &&
  (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").length > 0;

export function compteJetable(etiquette: string) {
  const suffixe = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    nom: `Essai ${etiquette}`,
    email: `essai-${etiquette}-${suffixe}@clubxi-test.fr`,
    motDePasse: `motdepasse-${suffixe}`,
  };
}

export type CompteJetable = ReturnType<typeof compteJetable>;

export async function sInscrire(page: Page, etiquette: string): Promise<CompteJetable> {
  const compte = compteJetable(etiquette);
  await page.goto("/connexion");
  // Le clic peut partir avant que la page soit interactive (première
  // compilation du serveur de développement) : on recommence jusqu'à voir
  // le formulaire d'inscription.
  await expect(async () => {
    await page.getByTestId("onglet-inscription").click();
    await expect(page.getByLabel("Nom et prénom")).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
  await page.getByLabel("Nom et prénom").fill(compte.nom);
  await page.getByLabel("Adresse e-mail").fill(compte.email);
  await page.getByLabel("Mot de passe").fill(compte.motDePasse);
  await page.getByTestId("envoyer").click();
  await expect(page).toHaveURL(/\/accueil$/u);
  return compte;
}

/** Crée le club avec les valeurs fictives proposées, sous un nom reconnaissable. */
export async function creerClub(page: Page, nom: string): Promise<void> {
  await page.goto("/club/nouveau");
  await page.getByLabel("Nom du club").fill(nom);
  await page.getByTestId("bouton-creer-club").click();
  await expect(page).toHaveURL(/\/club\/parametres/u);
}

/** Déroule le menu ☰ de la barre du haut (D64). */
export async function ouvrirMenu(page: Page): Promise<void> {
  await page.getByTestId("bouton-menu").click();
  await expect(page.getByTestId("menu-application")).toBeVisible();
}
