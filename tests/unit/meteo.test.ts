import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { conditionDuCode, meteoDeLaVille, meteoDepuisReponse } from "@/lib/meteo/meteo";

/** La météo de l'accueil sur 3 jours (D109). */
describe("météo de l'accueil (D109)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("regroupe les codes météo comme l'app Météo de l'iPhone", () => {
    expect(conditionDuCode(0)).toBe("soleil");
    expect(conditionDuCode(2)).toBe("eclaircies");
    expect(conditionDuCode(3)).toBe("nuages");
    expect(conditionDuCode(45)).toBe("brouillard");
    expect(conditionDuCode(53)).toBe("bruine");
    expect(conditionDuCode(63)).toBe("pluie");
    expect(conditionDuCode(81)).toBe("pluie");
    expect(conditionDuCode(73)).toBe("neige");
    expect(conditionDuCode(95)).toBe("orage");
  });

  it("garde 3 jours, températures arrondies au degré", () => {
    const meteo = meteoDepuisReponse("Montélimar", {
      current: { temperature_2m: 8.4, weather_code: 3 },
      daily: {
        time: ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"],
        weather_code: [61, 61, 2, 0],
        temperature_2m_max: [12.6, 12.2, 8.4, 9],
        temperature_2m_min: [5.5, 7.6, 3.9, 1],
      },
    });
    expect(meteo).toEqual({
      ville: "Montélimar",
      maintenant: { temperature: 8, condition: "nuages" },
      jours: [
        { date: "2026-12-10", condition: "pluie", min: 6, max: 13 },
        { date: "2026-12-11", condition: "pluie", min: 8, max: 12 },
        { date: "2026-12-12", condition: "eclaircies", min: 4, max: 8 },
      ],
    });
  });

  it("une réponse incomplète ne donne rien", () => {
    expect(meteoDepuisReponse("X", {})).toBeNull();
    expect(meteoDepuisReponse("X", { current: { temperature_2m: 1, weather_code: 0 }, daily: { time: ["2026-12-10"], weather_code: [0], temperature_2m_max: [1], temperature_2m_min: [0] } })).toBeNull();
  });

  it("sans ville, rien n'est demandé ; ville inconnue ou service en panne : « indisponible », jamais une erreur", async () => {
    const appel = vi.fn();
    vi.stubGlobal("fetch", appel);
    expect(await meteoDeLaVille("  ")).toEqual({ etat: "sans-ville" });
    expect(appel).not.toHaveBeenCalled();

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({}), { status: 200 })));
    expect(await meteoDeLaVille("Villefictive")).toEqual({ etat: "indisponible" });

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("réseau")));
    expect(await meteoDeLaVille("Montélimar")).toEqual({ etat: "indisponible" });
  });

  it("n'envoie que le nom de la ville, puis ses coordonnées : aucune donnée d'une personne", async () => {
    const adresses: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (adresse: string) => {
        adresses.push(adresse);
        return new Response(
          JSON.stringify(
            adresse.includes("geocoding")
              ? { results: [{ latitude: 44.55, longitude: 4.75, name: "Montélimar" }] }
              : {
                  current: { temperature_2m: 8, weather_code: 3 },
                  daily: { time: ["a", "b", "c"], weather_code: [0, 0, 0], temperature_2m_max: [1, 2, 3], temperature_2m_min: [0, 0, 0] },
                }
          )
        );
      })
    );
    expect((await meteoDeLaVille("Montélimar")).etat).toBe("ok");
    expect(adresses).toHaveLength(2);
    expect(adresses[0]).toMatch(/^https:\/\/geocoding-api\.open-meteo\.com\/v1\/search\?name=Mont%C3%A9limar&/u);
    expect(adresses[1]).toMatch(/^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=44\.55&longitude=4\.75&/u);
  });

  it("l'accueil ne dit plus « Bonjour » : la date, puis la météo", () => {
    const page = readFileSync(join(process.cwd(), "src", "app", "accueil", "page.tsx"), "utf8");
    expect(page).not.toContain("bonjour");
    expect(page).toContain("<MeteoAccueil");
  });
});
