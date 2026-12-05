import { describe, expect, it } from "vitest";

import { etatActu } from "@/lib/actus/types";

/** L'état d'une actu du club (D87). */
describe("l'état d'une actu", () => {
  const maintenant = new Date("2026-12-03T12:00:00Z");

  it("est un brouillon sans date de publication", () => {
    expect(etatActu({ publieLe: null, archiveLe: null }, maintenant)).toBe("brouillon");
  });

  it("est publiée dès que la date est passée, pas avant", () => {
    expect(etatActu({ publieLe: "2026-12-03T11:59:00Z", archiveLe: null }, maintenant)).toBe("publiee");
    expect(etatActu({ publieLe: "2026-12-03T12:01:00Z", archiveLe: null }, maintenant)).toBe("brouillon");
  });

  it("est archivée, même publiée : l'archive l'emporte", () => {
    expect(etatActu({ publieLe: "2026-12-01T10:00:00Z", archiveLe: "2026-12-02T10:00:00Z" }, maintenant)).toBe("archivee");
  });
});
