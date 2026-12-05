import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * « Mon équipe » (D94) : l'action qui retient ou efface l'équipe dans un cookie
 * du téléphone. `next/headers` est remplacé par un faux magasin de cookies.
 */

const magasin = { set: vi.fn(), delete: vi.fn() };
vi.mock("next/headers", () => ({ cookies: async () => magasin }));

const { choisirEquipeAction } = await import("@/lib/football/actions");
const { COOKIE_EQUIPE, DUREE_COOKIE } = await import("@/lib/football/equipe");

function formulaire(valeur: string | null): FormData {
  const donnees = new FormData();
  if (valeur !== null) donnees.set("equipe", valeur);
  return donnees;
}

describe("Mon équipe : l'action", () => {
  beforeEach(() => {
    magasin.set.mockReset();
    magasin.delete.mockReset();
  });

  it("retient un identifiant entier, un an, invisible du JavaScript de la page", async () => {
    await choisirEquipeAction(formulaire("516"));
    expect(magasin.set).toHaveBeenCalledWith(
      COOKIE_EQUIPE,
      "516",
      expect.objectContaining({ maxAge: DUREE_COOKIE, httpOnly: true, sameSite: "lax", path: "/" })
    );
    expect(magasin.delete).not.toHaveBeenCalled();
  });

  it("« Aucune équipe », une valeur piégée ou absente : le choix est effacé, rien n'est écrit", async () => {
    for (const valeur of ["", "-1", "<script>", "516; path=/", null]) {
      await choisirEquipeAction(formulaire(valeur));
    }
    expect(magasin.set).not.toHaveBeenCalled();
    expect(magasin.delete).toHaveBeenCalledTimes(5);
    expect(magasin.delete).toHaveBeenCalledWith(COOKIE_EQUIPE);
  });
});
