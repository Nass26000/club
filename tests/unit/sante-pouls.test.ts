import { describe, expect, it } from "vitest";

import { analyserPouls, courbeRecente, doigtPose, type Echantillon } from "@/lib/sante/pouls";

/** Un tirage reproductible (le même à chaque lancement). */
function hasard(graine: number): () => number {
  let x = graine >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

/**
 * Un doigt sur l'objectif, flash allumé : un rouge fort, qui baisse un peu à
 * chaque battement (un creux pointu, puis une remontée), avec une dérive lente,
 * du bruit, une cadence d'images irrégulière et un départ instable.
 */
function doigtFabrique({
  bpm,
  dureeMs = 30_000,
  graine = 7,
  bruit = 0.4,
  amplitude = 3,
  variabilite = 0.02,
}: {
  bpm: number;
  dureeMs?: number;
  graine?: number;
  bruit?: number;
  amplitude?: number;
  variabilite?: number;
}): Echantillon[] {
  const aleatoire = hasard(graine);
  const echantillons: Echantillon[] = [];
  // Les battements, légèrement irréguliers (comme un vrai cœur).
  const battements: number[] = [];
  for (let t = 200; t < dureeMs + 2000; ) {
    battements.push(t);
    t += (60_000 / bpm) * (1 + (aleatoire() - 0.5) * 2 * variabilite);
  }
  let t = 1000;
  while (t < 1000 + dureeMs) {
    const ecoule = t - 1000;
    let creux = 0;
    for (const b of battements) {
      const d = (ecoule - b) / 1000;
      if (d >= 0 && d < 0.6) creux += Math.exp(-((d - 0.08) ** 2) / 0.004) + 0.3 * Math.exp(-((d - 0.3) ** 2) / 0.006);
    }
    const derive = 4 * Math.sin(ecoule / 5000) + (ecoule < 2000 ? 20 * (1 - ecoule / 2000) : 0);
    const rouge = 200 + derive - amplitude * creux + (aleatoire() - 0.5) * 2 * bruit;
    echantillons.push({ t, rouge, vert: 20 + aleatoire() * 3, bleu: 12 + aleatoire() * 3 });
    t += 33 + (aleatoire() - 0.5) * 16;
  }
  return echantillons;
}

describe("le pouls au doigt (D137)", () => {
  it.each([
    [50, 7],
    [72, 7],
    [150, 7],
    [72, 11],
    [58, 19],
    [95, 23],
  ])("retrouve %i bpm dans sa marge (tirage %i)", (bpm, graine) => {
    const resultat = analyserPouls(doigtFabrique({ bpm, graine, variabilite: 0.05 }));
    expect(resultat.etat).toBe("mesure");
    if (resultat.etat !== "mesure") return;
    expect(Math.abs(resultat.bpm - bpm)).toBeLessThanOrEqual(Math.max(resultat.marge, 2));
    expect(resultat.marge).toBeGreaterThanOrEqual(2);
    expect(resultat.marge).toBeLessThanOrEqual(10);
    expect(resultat.battements).toBeGreaterThanOrEqual(15);
  });

  it("donne toujours une marge, d'au moins ± 2", () => {
    const resultat = analyserPouls(doigtFabrique({ bpm: 64, bruit: 0.05, variabilite: 0 }));
    expect(resultat).toMatchObject({ etat: "mesure", marge: 2 });
  });

  it("sans doigt sur l'objectif, aucune mesure", () => {
    const image = doigtFabrique({ bpm: 70 }).map((e) => ({ ...e, rouge: 90, vert: 110, bleu: 100 }));
    expect(analyserPouls(image)).toEqual({ etat: "sans-doigt" });
    expect(doigtPose({ t: 0, rouge: 220, vert: 30, bleu: 20 })).toBe(true);
    expect(doigtPose({ t: 0, rouge: 40, vert: 10, bleu: 10 })).toBe(false);
    expect(doigtPose({ t: 0, rouge: 200, vert: 150, bleu: 140 })).toBe(false);
  });

  it("une mesure trop courte n'est pas donnée", () => {
    expect(analyserPouls([])).toEqual({ etat: "trop-court" });
    expect(analyserPouls(doigtFabrique({ bpm: 70, dureeMs: 12_000 }))).toEqual({ etat: "trop-court" });
  });

  it("un signal sans battement réel est « incertain », sans chiffre", () => {
    const plat = doigtFabrique({ bpm: 70, amplitude: 0, bruit: 3 });
    expect(analyserPouls(plat)).toEqual({ etat: "incertaine" });
  });

  it("des battements très irréguliers (doigt qui bouge) sont « incertains »", () => {
    for (const graine of [1, 2, 3, 4, 5, 6, 7, 8]) {
      expect(analyserPouls(doigtFabrique({ bpm: 80, variabilite: 0.45, graine })).etat).toBe("incertaine");
    }
  });

  it("la courbe en direct reste entre 0 et 1", () => {
    const courbe = courbeRecente(doigtFabrique({ bpm: 72, dureeMs: 8_000 }));
    expect(courbe.length).toBeGreaterThan(100);
    expect(Math.min(...courbe)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...courbe)).toBeLessThanOrEqual(1);
    expect(courbeRecente([])).toEqual([]);
  });
});
