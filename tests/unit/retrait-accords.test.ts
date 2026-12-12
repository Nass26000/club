import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Module fermé par le responsable (D104, D111) : un joueur ne peut plus DONNER
 * un accord, mais peut toujours le RETIRER (RGPD).
 */

const etat = vi.hoisted(() => ({
  ouvert: false,
  nomPublic: [] as boolean[],
  partage: [] as boolean[],
}));

const JOUEUR = "3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: (adresse: string) => {
    throw new Error(`redirect ${adresse}`);
  },
}));
vi.mock("@/lib/modules/acces", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  exigerModuleAction: async () => (etat.ouvert ? {} : null),
}));
vi.mock("@/lib/club/session", () => ({
  lireClubActif: async () => ({
    clubId: "club-1",
    contexte: { basePasAJour: false, active: { role: "joueur", clubId: "club-1" } },
  }),
}));
vi.mock("@/lib/supporter/depot", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  accepterNomPublic: async (_joueur: string, accord: boolean) => {
    etat.nomPublic.push(accord);
  },
}));
vi.mock("@/lib/joueurs/depot", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  enregistrerConsentementPartage: async (_joueur: string, accord: boolean) => {
    etat.partage.push(accord);
  },
}));

const { enregistrerAccordNomPublic } = await import("@/lib/supporter/actions");
const { consentirAuPartage } = await import("@/lib/joueurs/actions");

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [cle, valeur] of Object.entries(champs)) donnees.set(cle, valeur);
  return donnees;
}

beforeEach(() => {
  etat.ouvert = false;
  etat.nomPublic = [];
  etat.partage = [];
});

describe("retirer un accord quand le module est fermé", () => {
  it("nom public : donner est refusé, retirer est enregistré", async () => {
    await expect(
      enregistrerAccordNomPublic(formulaire({ joueurId: JOUEUR, accord: "1" }))
    ).rejects.toThrow("MODULE_FERME");
    expect(etat.nomPublic).toEqual([]);

    await expect(enregistrerAccordNomPublic(formulaire({ joueurId: JOUEUR }))).rejects.toThrow("accord=1");
    expect(etat.nomPublic).toEqual([false]);
  });

  it("partage : donner est refusé, retirer est enregistré", async () => {
    await expect(
      consentirAuPartage(formulaire({ joueurId: JOUEUR, accepte: "1" }))
    ).rejects.toThrow("MODULE_FERME");
    expect(etat.partage).toEqual([]);

    await expect(
      consentirAuPartage(formulaire({ joueurId: JOUEUR, retour: "profil" }))
    ).rejects.toThrow("accord=1");
    expect(etat.partage).toEqual([false]);
  });

  it("module ouvert : donner est enregistré", async () => {
    etat.ouvert = true;
    await expect(
      consentirAuPartage(formulaire({ joueurId: JOUEUR, accepte: "1" }))
    ).rejects.toThrow("enregistre=1");
    expect(etat.partage).toEqual([true]);
  });
});
