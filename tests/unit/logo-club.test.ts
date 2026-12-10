import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { cheminLogo, imageDeLogoValide, TAILLE_MAX_LOGO } from "@/lib/club/logo";

const lire = (...chemin: string[]) => readFileSync(join(process.cwd(), ...chemin), "utf8");

/** Le logo du club (D110, migration 0026). */
describe("logo du club (D110)", () => {
  it("un seul emplacement possible, en minuscules", () => {
    expect(cheminLogo("0A1B2C3D-0000-4000-8000-000000000001")).toBe(
      "0a1b2c3d-0000-4000-8000-000000000001/logo.webp"
    );
  });

  it("WebP ou JPEG, pas vide, 512 Ko au plus ; jamais de SVG", () => {
    expect(imageDeLogoValide(new Blob(["x"], { type: "image/webp" }))).toBe(true);
    expect(imageDeLogoValide(new Blob(["x"], { type: "image/jpeg" }))).toBe(true);
    expect(imageDeLogoValide(new Blob(["<svg/>"], { type: "image/svg+xml" }))).toBe(false);
    expect(imageDeLogoValide(new Blob([], { type: "image/webp" }))).toBe(false);
    expect(imageDeLogoValide(new Blob([new Uint8Array(TAILLE_MAX_LOGO + 1)], { type: "image/webp" }))).toBe(false);
    expect(imageDeLogoValide("logo")).toBe(false);
  });

  it("la migration : compartiment privé, WebP/JPEG, lecture aux membres, écriture au responsable", () => {
    const sql = lire("supabase", "migrations", "0026_logo_du_club.sql");
    expect(sql).toMatch(/values \('logos-clubs', 'logos-clubs', false, 524288,\s+array\['image\/webp', 'image\/jpeg'\]\)/u);
    expect(sql).toContain("public.est_membre(public.club_du_logo(name))");
    expect(sql.match(/public\.a_role\(public\.club_du_logo\(name\), 'responsable'\)/gu)).toHaveLength(4);
    expect(sql).not.toMatch(/\bto anon\b/u);
    expect(sql).not.toMatch(/\bdrop table\b|\bdrop column\b/iu);
  });

  it("le retour en arrière existe", () => {
    expect(lire("supabase", "retours", "0026_logo_du_club.sql")).toContain("drop function if exists public.club_du_logo(text)");
  });

  it("l'accueil : plus de « Club actif », le logo et le nom du club sous la météo", () => {
    const page = lire("src", "app", "accueil", "page.tsx");
    expect(page).not.toContain("clubActif");
    expect(page.indexOf("<MeteoAccueil")).toBeLessThan(page.indexOf("accueil-club"));
    expect(page).toContain("<LogoClub");
  });
});
