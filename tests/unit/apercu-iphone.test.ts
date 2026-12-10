import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/apercu-iphone/route";

/** L'écran d'iPhone 15 Pro autour de l'application (D107). */
describe("aperçu iPhone 15 Pro (/apercu-iphone)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("existe aussi en ligne (seul affichage hors d'un vrai téléphone), sans aucun moyen d'en sortir", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const reponse = GET(new Request("https://exemple.fr/apercu-iphone"));
    expect(reponse.status).toBe(200);
    const html = await reponse.text();
    expect(html).not.toContain("plein-ecran");
    expect(reponse.headers.get("set-cookie")).toBeNull();
  });

  it("montre l'application dans un écran de 393 × 852, en commençant par la connexion", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const html = await GET(new Request("http://localhost:3000/apercu-iphone")).text();
    expect(html).toContain('src="/connexion"');
    expect(html).toContain("width: 393px; height: 852px;");
  });

  it("n'ouvre qu'une page de l'application : jamais un autre site, jamais l'aperçu lui-même", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const source = async (page: string) => {
      const html = await GET(new Request(`http://localhost:3000/apercu-iphone?page=${encodeURIComponent(page)}`)).text();
      return /<iframe[^>]*src="([^"]*)"/u.exec(html)?.[1];
    };
    expect(await source("/effectif?onglet=liste")).toBe("/effectif?onglet=liste");
    expect(await source("https://exemple.fr")).toBe("/connexion");
    expect(await source("//exemple.fr")).toBe("/connexion");
    expect(await source("javascript:alert(1)")).toBe("/connexion");
    expect(await source('/a"><script>')).toBe("/connexion");
    expect(await source("/apercu-iphone")).toBe("/connexion");
  });
});
