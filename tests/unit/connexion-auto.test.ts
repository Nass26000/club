import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Onglet « Auto » de la connexion (D95) : développement seulement, aucun secret
 * dans le code ni dans la page. Le client Supabase du serveur et `redirect`
 * sont simulés : on vérifie avec quels identifiants la connexion part.
 */

const seConnecter = vi.fn();
vi.mock("@/lib/supabase/serveur", () => ({
  clientServeur: async () => ({ auth: { signInWithPassword: seConnecter } }),
}));
vi.mock("@/lib/supabase/config", () => ({ supabaseConfigure: () => true }));
const rediriger = vi.fn((adresse: string) => {
  throw new Error(`REDIRECTION ${adresse}`);
});
vi.mock("next/navigation", () => ({ redirect: rediriger }));

const { comptesRenseignes, connexionAutoPermise, identifiantsEssai, profilEssai } =
  await import("@/lib/comptes/essai");
const { connexionAutoAction } = await import("@/lib/comptes/actions-essai");
const { ConnexionAuto } = await import("@/components/ConnexionAuto");

const COMPTES = {
  ESSAI_STAFF_EMAIL: "staff@exemple.fr",
  ESSAI_STAFF_MOT_DE_PASSE: "secret-staff",
  ESSAI_JOUEUR_EMAIL: "joueur@exemple.fr",
  ESSAI_JOUEUR_MOT_DE_PASSE: "secret-joueur",
};

function formulaire(profil: string | null): FormData {
  const donnees = new FormData();
  if (profil !== null) donnees.set("profil", profil);
  return donnees;
}

const DEPART = { erreur: null };

describe("connexion d'essai : les règles", () => {
  it("seuls les trois profils passent ; tout le reste est refusé", () => {
    expect(profilEssai("staff")).toBe("staff");
    expect(profilEssai("joueur")).toBe("joueur");
    expect(profilEssai("supporter")).toBe("supporter");
    for (const brut of ["", "admin", "Staff", "staff ", "__proto__", "toString", null, 3]) {
      expect(profilEssai(brut)).toBeNull();
    }
  });

  it("permise avec npm run dev seulement : jamais en ligne, jamais pendant les tests", () => {
    expect(connexionAutoPermise({ NODE_ENV: "development" })).toBe(true);
    expect(connexionAutoPermise({ NODE_ENV: "production" })).toBe(false);
    expect(connexionAutoPermise({ NODE_ENV: "test" })).toBe(false);
    expect(connexionAutoPermise({})).toBe(false);
    // Sur Vercel, refus même si quelqu'un y pose NODE_ENV=development.
    expect(connexionAutoPermise({ NODE_ENV: "development", VERCEL: "1" })).toBe(false);
  });

  it("le verrou est écrit pour être figé à la construction (process.env.NODE_ENV tel quel)", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile("src/lib/comptes/essai.ts", "utf8");
    expect(source).toContain("NODE_ENV: process.env.NODE_ENV");
  });

  it("un compte n'est renseigné qu'avec son e-mail ET son mot de passe", () => {
    expect(identifiantsEssai("staff", COMPTES)).toEqual({
      email: "staff@exemple.fr",
      password: "secret-staff",
    });
    expect(identifiantsEssai("supporter", COMPTES)).toBeNull();
    expect(identifiantsEssai("staff", { ESSAI_STAFF_EMAIL: "staff@exemple.fr" })).toBeNull();
    expect(identifiantsEssai("staff", { ESSAI_STAFF_MOT_DE_PASSE: "x" })).toBeNull();
    expect(
      identifiantsEssai("staff", { ESSAI_STAFF_EMAIL: "  ", ESSAI_STAFF_MOT_DE_PASSE: "x" })
    ).toBeNull();
  });

  it("l'écran ne reçoit que « renseigné ou non », et rien du tout hors développement", () => {
    expect(comptesRenseignes({ ...COMPTES, NODE_ENV: "development" })).toEqual({
      staff: true,
      joueur: true,
      supporter: false,
    });
    expect(comptesRenseignes({ ...COMPTES, NODE_ENV: "production" })).toBeNull();
    expect(comptesRenseignes({ ...COMPTES, NODE_ENV: "test" })).toBeNull();
  });
});

describe("connexion d'essai : l'action", () => {
  beforeEach(() => {
    seConnecter.mockReset();
    rediriger.mockClear();
    for (const [nom, valeur] of Object.entries(COMPTES)) vi.stubEnv(nom, valeur);
    vi.stubEnv("ESSAI_SUPPORTER_EMAIL", "");
    vi.stubEnv("ESSAI_SUPPORTER_MOT_DE_PASSE", "");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("hors développement (en ligne, pendant les tests), elle refuse sans rien tenter", async () => {
    for (const mode of ["production", "test"]) {
      vi.stubEnv("NODE_ENV", mode);
      await expect(connexionAutoAction(DEPART, formulaire("staff"))).resolves.toEqual({
        erreur: "NON_PERMISE",
      });
    }
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", "1");
    await expect(connexionAutoAction(DEPART, formulaire("staff"))).resolves.toEqual({
      erreur: "NON_PERMISE",
    });
    vi.stubEnv("VERCEL", "");
    expect(seConnecter).not.toHaveBeenCalled();
    expect(rediriger).not.toHaveBeenCalled();
  });

  it("un profil inconnu ou absent est refusé sans rien tenter", async () => {
    vi.stubEnv("NODE_ENV", "development");
    for (const profil of ["admin", "", null]) {
      await expect(connexionAutoAction(DEPART, formulaire(profil))).resolves.toEqual({
        erreur: "PROFIL_INCONNU",
      });
    }
    expect(seConnecter).not.toHaveBeenCalled();
  });

  it("un compte non renseigné le dit, sans rien tenter", async () => {
    vi.stubEnv("NODE_ENV", "development");
    await expect(connexionAutoAction(DEPART, formulaire("supporter"))).resolves.toEqual({
      erreur: "NON_RENSEIGNE",
    });
    expect(seConnecter).not.toHaveBeenCalled();
  });

  it("se connecte au compte du profil demandé, puis va à l'accueil", async () => {
    vi.stubEnv("NODE_ENV", "development");
    seConnecter.mockResolvedValue({ error: null });
    await expect(connexionAutoAction(DEPART, formulaire("joueur"))).rejects.toThrow(
      "REDIRECTION /accueil"
    );
    expect(seConnecter).toHaveBeenCalledWith({
      email: "joueur@exemple.fr",
      password: "secret-joueur",
    });
  });

  it("un mauvais mot de passe : le message habituel, et on reste sur la page", async () => {
    vi.stubEnv("NODE_ENV", "development");
    seConnecter.mockResolvedValue({ error: { message: "Invalid login credentials" } });
    await expect(connexionAutoAction(DEPART, formulaire("staff"))).resolves.toEqual({
      erreur: "IDENTIFIANTS_INCORRECTS",
    });
    expect(rediriger).not.toHaveBeenCalled();
  });
});

describe("connexion d'essai : l'écran", () => {
  it("trois boutons ; un compte non renseigné est grisé ; aucun e-mail ni mot de passe dans la page", () => {
    const html = renderToStaticMarkup(
      createElement(ConnexionAuto, { comptes: { staff: true, joueur: true, supporter: false } })
    );
    for (const profil of ["staff", "joueur", "supporter"]) {
      expect(html).toContain(`data-test="auto-${profil}"`);
      expect(html).toContain(`value="${profil}"`);
    }
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*data-test="auto-supporter"/u);
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*data-test="auto-staff"/u);
    expect(html).not.toContain("@");
    expect(html).not.toContain("secret");
  });
});
