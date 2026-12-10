import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Le garde des ACTIONS échoue fermé (revue de sécurité de la 0025) : si la base
 * ne dit pas qui écrit, ou quelles cases sont fermées, l'action est refusée.
 * Les pages, elles, gardent leur comportement (elles s'ouvrent).
 */

const etat = vi.hoisted(() => ({
  contexte: null as unknown,
  erreurContexte: false,
  rpc: { data: [] as unknown, error: null as unknown },
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: (adresse: string) => {
    throw new Error(`redirect ${adresse}`);
  },
}));
vi.mock("@/lib/club/session", () => ({
  lireClubActif: async () => {
    if (etat.erreurContexte) throw new Error("base muette");
    return { contexte: etat.contexte };
  },
}));
vi.mock("@/lib/supporter/depot", () => ({ lireMonSuivi: async () => "non" }));
vi.mock("@/lib/supabase/serveur", () => ({
  personneConnectee: async () => ({ id: "personne-1" }),
  clientServeur: async () => ({ rpc: async () => etat.rpc }),
}));

const { exigerModuleAction, exigerModule, actionPermise } = await import("@/lib/modules/acces");

function entraineur() {
  return { basePasAJour: false, active: { role: "entraineur", clubId: "club-1" } };
}

beforeEach(() => {
  etat.contexte = entraineur();
  etat.erreurContexte = false;
  etat.rpc = { data: [], error: null };
});

describe("exigerModuleAction échoue fermé", () => {
  it("laisse passer quand la base répond et que rien n'est fermé", async () => {
    expect(await exigerModuleAction("entrainement")).not.toBeNull();
  });

  it("refuse quand la case de la colonne est fermée", async () => {
    etat.rpc = { data: [{ module: "entrainement", role: "entraineur" }], error: null };
    expect(await exigerModuleAction("entrainement")).toBeNull();
  });

  it("refuse quand les cases fermées sont illisibles (autre panne que la migration absente)", async () => {
    etat.rpc = { data: null, error: { code: "57014", message: "statement timeout" } };
    expect(await exigerModuleAction("entrainement")).toBeNull();
    // La page, elle, s'ouvre encore.
    await expect(exigerModule("entrainement")).resolves.toMatchObject({ lectureIncomplete: true });
  });

  it("laisse passer tant que la 0025 n'est pas jouée (rien n'est fermé)", async () => {
    etat.rpc = { data: null, error: { code: "PGRST202", message: "Could not find the function public.mes_modules_fermes(p_club) in the schema cache" } };
    expect(await exigerModuleAction("entrainement")).toMatchObject({ basePasAJour: true });
  });

  it("refuse quand le rôle est illisible (mode « inconnu »)", async () => {
    etat.erreurContexte = true;
    expect(await exigerModuleAction("entrainement")).toBeNull();
  });

  it("refuse une personne non connectée", () => {
    expect(actionPermise(null, { id: "entrainement" } as never)).toBe(false);
  });
});
