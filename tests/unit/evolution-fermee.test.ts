import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * D120 : Évolution lit l'espace du joueur PENDANT que le garde vérifie l'accès.
 * Module fermé (D104), rien de ce qui a été lu ne doit arriver à l'écran, et la
 * page reste joignable pour retirer un accord (RGPD).
 */

const etat = vi.hoisted(() => ({ ouvert: true, accords: null as unknown }));
const SECRET = "Karim Secret";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: (adresse: string) => {
    throw new Error(`redirect ${adresse}`);
  },
}));
vi.mock("@/lib/modules/acces", () => ({
  exigerConnexion: async () => ({ personne: { id: "moi" }, qui: "joueur" }),
  effacementsOuverts: () => ({ quete: false, sante: false }),
  pageOuverteParId: () => etat.ouvert,
}));
vi.mock("@/lib/club/session", () => ({
  lireClubActif: async () => ({ clubId: "c", contexte: { basePasAJour: false } }),
}));
vi.mock("@/lib/evolution/depot", () => ({
  lireEspaceJoueur: async () => ({
    etat: "pret",
    espace: { identite: { prenom: SECRET }, tests: [], aVenir: [], stats: null, ficheHref: "/" },
  }),
}));
vi.mock("@/lib/supporter/depot", () => ({
  lireMesAccords: async () => etat.accords,
  lireMonAccord: async () => null,
}));

const { default: PageEvolution } = await import("@/app/evolution/page");
const ouvrir = async () =>
  JSON.stringify(await PageEvolution({ searchParams: Promise.resolve({}) }), (_cle, valeur) =>
    typeof valeur === "function" ? undefined : valeur
  );

beforeEach(() => {
  etat.ouvert = true;
  etat.accords = null;
});

describe("Évolution, module ouvert ou fermé au joueur", () => {
  it("ouvert : l'espace arrive à l'écran", async () => {
    expect(await ouvrir()).toContain(SECRET);
  });

  it("fermé, rien à retirer : la page n'existe pas", async () => {
    etat.ouvert = false;
    await expect(ouvrir()).rejects.toThrow("404");
  });

  it("fermé, un accord à retirer : la page s'ouvre, sans rien de l'espace", async () => {
    etat.ouvert = false;
    etat.accords = { joueurId: "j", nomPublic: true, partage: false };
    const ecran = await ouvrir();
    expect(ecran).toContain("nomPublic");
    expect(ecran).not.toContain(SECRET);
  });
});
