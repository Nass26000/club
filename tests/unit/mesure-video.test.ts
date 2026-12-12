import { describe, expect, it } from "vitest";

import { estErreurMesure, mesureDepuisMarques, uniteMesurableEnVideo } from "@/lib/metier";

/** Ce que deux marques sur une vidéo savent mesurer (D111, question 26). */
describe("la mesure par vidéo", () => {
  it("un sprint : le temps, en secondes", () => {
    const { valeur, marge } = mesureDepuisMarques(0, 1008, 240, "s");
    expect(valeur).toBeCloseTo(4.2);
    expect(marge).toBeCloseTo(2 / 240);
  });

  it("une détente : 0,50 s de vol font 30,7 cm, pas 0,50 cm", () => {
    const { valeur, marge } = mesureDepuisMarques(0, 120, 240, "cm");
    expect(valeur).toBeCloseTo(30.65, 1);
    expect(marge).toBeGreaterThan(0.5);
    expect(marge).toBeLessThan(2);
  });

  it("refuse une unité qu'une vidéo ne mesure pas", () => {
    for (const unite of ["s", " S ", "sec", "cm", "Centimètres"]) {
      expect(uniteMesurableEnVideo(unite), unite).toBe(true);
    }
    for (const unite of ["", "m", "km/h", "palier", "rép."]) {
      expect(uniteMesurableEnVideo(unite), unite).toBe(false);
    }
  });

  it("refuse des marques à l'envers", () => {
    try {
      mesureDepuisMarques(120, 100, 240, "cm");
      expect.unreachable();
    } catch (souci) {
      expect(estErreurMesure(souci)).toBe(true);
    }
  });
});
