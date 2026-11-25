import { describe, expect, it } from "vitest";

import {
  CADENCE_MINIMALE_MESURE,
  ErreurMesure,
  cadenceAcceptable,
  cadencesDepuisPiste,
  formaterMesure,
  formaterNombre,
  hauteurDetente,
  imageDepuisTemps,
  margeHauteurDetente,
  tempsDepuisImage,
  tempsDepuisImages,
} from "@/lib/metier";

describe("hauteurDetente", () => {
  it("rend 0,307 m pour un vol de 0,50 s (contrôle du TRD §6)", () => {
    expect(hauteurDetente(0.5)).toBeCloseTo(0.307, 3);
  });

  it("rend 0 pour un vol de 0 s", () => {
    expect(hauteurDetente(0)).toBe(0);
  });

  it("donne une hauteur plausible pour un saut ordinaire", () => {
    // Entre 25 et 50 cm (contrôle de bon sens de la recette).
    expect(hauteurDetente(0.45) * 100).toBeGreaterThan(24);
    expect(hauteurDetente(0.64) * 100).toBeLessThan(51);
  });

  it("refuse un temps de vol négatif", () => {
    expect(() => hauteurDetente(-0.1)).toThrowError(ErreurMesure);
    try {
      hauteurDetente(-0.1);
    } catch (erreur) {
      expect((erreur as ErreurMesure).code).toBe("TEMPS_NEGATIF");
    }
  });
});

describe("margeHauteurDetente", () => {
  it("rend une marge d'environ 1 cm à 240 images/s pour 0,50 s de vol", () => {
    expect(margeHauteurDetente(0.5, 240) * 100).toBeCloseTo(1.02, 1);
  });

  it("rend une marge plus grande quand la cadence est plus faible", () => {
    expect(margeHauteurDetente(0.5, 120)).toBeGreaterThan(margeHauteurDetente(0.5, 240));
  });
});

describe("tempsDepuisImages", () => {
  it("rend 0,50 s pour 120 images à 240 images/s", () => {
    expect(tempsDepuisImages(0, 120, 240)).toBeCloseTo(0.5, 6);
  });

  it("rend le même 0,50 s pour 60 images à 120 images/s", () => {
    expect(tempsDepuisImages(0, 60, 120)).toBeCloseTo(0.5, 6);
  });

  it("refuse une image de fin égale à l'image de début", () => {
    expect(() => tempsDepuisImages(40, 40, 240)).toThrowError(ErreurMesure);
  });

  it("refuse une image de fin avant l'image de début : jamais de temps négatif", () => {
    try {
      tempsDepuisImages(180, 60, 240);
      throw new Error("une erreur était attendue");
    } catch (erreur) {
      expect(erreur).toBeInstanceOf(ErreurMesure);
      expect((erreur as ErreurMesure).code).toBe("MARQUES_DANS_LE_MAUVAIS_ORDRE");
    }
  });

  it("refuse une cadence nulle ou absurde", () => {
    expect(() => tempsDepuisImages(0, 120, 0)).toThrowError(ErreurMesure);
    expect(() => tempsDepuisImages(0, 120, Number.NaN)).toThrowError(ErreurMesure);
  });
});

describe("imageDepuisTemps et tempsDepuisImage", () => {
  it("se répondent : viser l'image n puis la relire rend n", () => {
    for (const n of [0, 1, 59, 120, 263]) {
      expect(imageDepuisTemps(tempsDepuisImage(n, 240), 240)).toBe(n);
    }
  });

  it("vise le milieu de l'image, pas sa frontière (TRD §6)", () => {
    expect(tempsDepuisImage(0, 240)).toBeCloseTo(0.5 / 240, 9);
  });
});

describe("cadenceAcceptable", () => {
  it("refuse 30 images/s pour une détente", () => {
    expect(cadenceAcceptable(30, "detente")).toBe(false);
  });

  it("accepte 240 images/s pour une détente", () => {
    expect(cadenceAcceptable(240, "detente")).toBe(true);
  });

  it("accepte tout juste la cadence minimale, pour la détente et le sprint", () => {
    expect(cadenceAcceptable(CADENCE_MINIMALE_MESURE, "detente")).toBe(true);
    expect(cadenceAcceptable(CADENCE_MINIMALE_MESURE, "sprint")).toBe(true);
    expect(cadenceAcceptable(CADENCE_MINIMALE_MESURE - 1, "sprint")).toBe(false);
  });

  it("n'impose pas le ralenti aux autres tests", () => {
    expect(cadenceAcceptable(30, "autre")).toBe(true);
  });

  it("refuse une cadence absente ou absurde", () => {
    expect(cadenceAcceptable(0, "detente")).toBe(false);
    expect(cadenceAcceptable(Number.NaN, "detente")).toBe(false);
  });
});

describe("formaterMesure", () => {
  it("écrit la virgule française, l'unité et la marge", () => {
    expect(formaterMesure(4.21, "s", 0.05)).toBe("4,21 s ± 0,05 s");
  });

  it("met en forme une détente comme dans la charte", () => {
    expect(formaterMesure(30.68, "cm", 0.5)).toBe("30,7 cm ± 0,5 cm");
  });

  it("écrit l'unité même sans marge", () => {
    expect(formaterMesure(30.68, "cm")).toBe("30,7 cm");
  });

  it("n'écrit jamais de point décimal", () => {
    expect(formaterMesure(0.5, "s", 0.008)).not.toContain(".");
  });

  it("arrondit la marge au-dessus, pour ne jamais la sous-estimer", () => {
    // 0,15 affiché « ± 0,1 » ferait croire la mesure plus sûre qu'elle ne l'est.
    expect(formaterMesure(9.63, "s", 0.15)).toBe("9,6 s ± 0,2 s");
    expect(formaterMesure(1.834, "s", 0.03)).toBe("1,83 s ± 0,03 s");
  });

  it("ne rend pas « -0 »", () => {
    expect(formaterMesure(-0.001, "cm", 0.5)).toBe("0,0 cm ± 0,5 cm");
  });

  it("formaterNombre écrit aussi à la française", () => {
    expect(formaterNombre(240)).toBe("240");
    expect(formaterNombre(0.5, 2)).toBe("0,50");
  });
});

describe("cadencesDepuisPiste", () => {
  it("calcule 240 images/s à partir du nombre d'images et de l'échelle de temps", () => {
    const cadences = cadencesDepuisPiste({
      nombreImages: 264,
      dureePiste: 660,
      echellePiste: 600,
      dureeFilm: 660,
      echelleFilm: 600,
    });
    expect(cadences.cadenceEnregistrement).toBe(240);
    expect(cadences.cadenceLecture).toBe(240);
    expect(cadences.nombreImages).toBe(264);
  });

  it("distingue la cadence d'enregistrement de la cadence de lecture (ralenti exporté)", () => {
    // Piège Android : 240 images/s filmées, exportées à 30 images/s de lecture.
    const cadences = cadencesDepuisPiste({
      nombreImages: 240,
      dureePiste: 600,
      echellePiste: 600,
      dureeFilm: 4800,
      echelleFilm: 600,
    });
    expect(cadences.cadenceEnregistrement).toBe(240);
    expect(cadences.cadenceLecture).toBe(30);
  });

  it("refuse plutôt que de deviner quand la durée est absente", () => {
    expect(() =>
      cadencesDepuisPiste({
        nombreImages: 264,
        dureePiste: 0,
        echellePiste: 600,
        dureeFilm: 0,
        echelleFilm: 600,
      })
    ).toThrowError(ErreurMesure);
  });

  it("refuse un fichier d'une seule image", () => {
    expect(() =>
      cadencesDepuisPiste({
        nombreImages: 1,
        dureePiste: 600,
        echellePiste: 600,
        dureeFilm: 600,
        echelleFilm: 600,
      })
    ).toThrowError(ErreurMesure);
  });
});

describe("chaîne complète : des images à la hauteur", () => {
  it("120 images à 240 images/s donnent 30,7 cm", () => {
    const temps = tempsDepuisImages(60, 180, 240);
    const hauteur = hauteurDetente(temps) * 100;
    const marge = margeHauteurDetente(temps, 240) * 100;
    // La marge réelle vaut 1,02 cm : affichée arrondie au-dessus, jamais en dessous.
    expect(formaterMesure(hauteur, "cm", marge)).toBe("30,7 cm ± 1,1 cm");
  });
});

describe("formaterMesure : la marge affichée doit rester celle du protocole", () => {
  it("garde les décimales du protocole, même si la marge en demande moins", () => {
    // T-test : erreur type 0,15 s, protocole à 2 décimales.
    // Sans la précision du protocole, on afficherait « 10,2 s ± 0,2 s » :
    // une incertitude annoncée 33 % plus grande que celle qui sert aux calculs,
    // et deux joueurs départagés alors qu'ils s'affichent pareil.
    expect(formaterMesure(10.18, "s", 0.15, 2)).toBe("10,18 s ± 0,15 s");
    expect(formaterMesure(9.63, "s", 0.15, 2)).toBe("9,63 s ± 0,15 s");
  });
});
