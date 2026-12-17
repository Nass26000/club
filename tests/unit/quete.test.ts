import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  ajouterJours,
  axeFaible,
  axesVides,
  bonusDeSerie,
  estSemaineAllegee,
  etatQuete,
  palierDepuisTests,
  penaliteDe,
  rangDuPalier,
  reposDejaPris,
  xpDeLaQuete,
} from "@/lib/quete/calculs";
import { fabriquerQueteDemo } from "@/lib/donnees/quete";
import { formaterVolume, variantesDuJour } from "@/lib/quete/affichage";
import { numerosDeLaQuete, queteDuJour, volumeAuPalier } from "@/lib/quete/generateur";
import {
  commencer,
  effacerTout,
  lireDefis,
  lireNumeros,
  lireTests,
  type MagasinQuete,
  numerosPossiblesDuJour,
  poserRepos,
  validerQuete,
} from "@/lib/quete/operations";
import {
  EXERCICES_MAX,
  EXERCICES_PREVENTION,
  NUMERO_COPENHAGUE,
  NUMERO_FOOTING,
  NUMERO_FOOTING_RECUP,
  NUMERO_FOOTING_TEMPO,
  NUMERO_NORDIC,
} from "@/lib/quete/regles";
import { calculerXp } from "@/lib/quete/xp";
import {
  type DonneesQuete,
  type JourneeQuete,
  RANGS_QUETE,
  type RangQuete,
  SECTIONS_CLES,
} from "@/lib/quete/types";
import { EXERCICES_QUETE, SECTIONS_QUETE } from "@/textes/quete-exercices";

/** Mercredi 2 décembre 2026. */
const AUJOURDHUI = "2026-12-02";
/** Lundi 30 novembre 2026. */
const LUNDI = "2026-11-30";

function validee(jour: string, exercices: number[] = [1, 22, 31]): JourneeQuete {
  return { id: `id-${jour}`, jour, statut: "validee", exercices, defis: [] };
}
function repos(jour: string): JourneeQuete {
  return { id: `id-${jour}`, jour, statut: "repos", exercices: [], defis: [] };
}
/** `n` jours validés d'affilée, le dernier étant `fin`. */
function suite(fin: string, n: number): JourneeQuete[] {
  return Array.from({ length: n }, (_, index) => validee(ajouterJours(fin, index - n + 1)));
}
function donnees(
  journees: JourneeQuete[],
  palierDepart = 1,
  commenceLe?: string
): DonneesQuete {
  return {
    profil: { palierDepart, commenceLe: commenceLe ?? journees[0]?.jour ?? AUJOURDHUI },
    journees,
    tests: [],
  };
}

describe("le catalogue du protocole (PDF de Nassim, 2 décembre)", () => {
  it("compte 110 exercices numérotés de 1 à 110, dans 12 sections (D130 : le ballon, n° 101 à 110)", () => {
    expect(EXERCICES_QUETE).toHaveLength(110);
    expect(EXERCICES_QUETE.map((exercice) => exercice.numero)).toEqual(
      Array.from({ length: 110 }, (_, index) => index + 1)
    );
    expect(SECTIONS_QUETE.map((section) => section.cle)).toEqual([...SECTIONS_CLES]);
  });

  it("range chaque exercice dans la section qui couvre son numéro", () => {
    for (const exercice of EXERCICES_QUETE) {
      const section = SECTIONS_QUETE.find((candidate) => candidate.cle === exercice.section);
      expect(section).toBeDefined();
      expect(exercice.numero).toBeGreaterThanOrEqual(section?.premier ?? 0);
      expect(exercice.numero).toBeLessThanOrEqual(section?.dernier ?? 0);
    }
  });

  it("donne à chaque fiche ses dix paliers, son XP et au moins un axe", () => {
    for (const exercice of EXERCICES_QUETE) {
      expect(exercice.echelle).toHaveLength(10);
      expect(exercice.xp).toBeGreaterThan(0);
      expect(Object.keys(exercice.axes).length).toBeGreaterThan(0);
      for (const texte of [exercice.execution, exercice.pourquoi, exercice.eviter]) {
        expect(texte.length).toBeGreaterThan(10);
      }
    }
  });

  it("reprend les échelles du document (pompes, squats, gainage, Copenhague)", () => {
    const echelle = (numero: number) =>
      EXERCICES_QUETE.find((exercice) => exercice.numero === numero)?.echelle;
    expect(echelle(1)).toEqual([10, 13, 16, 19, 22, 26, 29, 33, 36, 40]);
    expect(echelle(22)).toEqual([20, 25, 30, 40, 45, 50, 60, 65, 70, 80]);
    expect(echelle(30)).toEqual([10, 15, 15, 20, 20, 25, 30, 35, 35, 40]);
    expect(echelle(95)?.[0]).toEqual({ series: 2, repetitions: 6 });
    // D130 : les footings en « X km en Y minutes », l'allure se resserre avec le palier.
    expect(echelle(93)?.[0]).toEqual({ km: 3, minutes: 20 });
    for (const numero of [93, 94, 100]) {
      const allures = (echelle(numero) ?? []).map((volume) =>
        typeof volume === "object" && "km" in volume ? volume.minutes / volume.km : Number.NaN
      );
      for (let index = 1; index < allures.length; index += 1) {
        expect(allures[index], `n° ${numero} P${index + 1}`).toBeLessThanOrEqual(
          allures[index - 1] ?? 0
        );
      }
    }
  });

  it("retire les exercices de terrain (D130), sans changer leur XP", () => {
    const retires = EXERCICES_QUETE.filter((exercice) => exercice.retire === true).map(
      (e) => e.numero
    );
    expect(retires).toEqual([81, 82, 95, 96, 97, 98, 99]);
    expect(EXERCICES_QUETE.find((exercice) => exercice.numero === 98)?.xp).toBe(28);
  });

  it("met le ballon à la maison dans la section XII, sans centre, frappe ni coup franc", () => {
    const ballon = EXERCICES_QUETE.filter((exercice) => exercice.section === "XII");
    expect(ballon.map((exercice) => exercice.numero)).toEqual([
      101, 102, 103, 104, 105, 106, 107, 108, 109, 110,
    ]);
    for (const exercice of ballon) {
      expect(`${exercice.nom} ${exercice.execution}`).not.toMatch(
        /centre|coup franc|corner|tir au but/iu
      );
    }
  });

  it("compte les rangs de déblocage : ceux du document, plus le ballon (D130)", () => {
    const parRang = Object.fromEntries(
      RANGS_QUETE.map((rang) => [rang, EXERCICES_QUETE.filter((e) => e.rang === rang).length])
    );
    // Document : E 36, D 31, C 18, B 8, A 6, S 1 ; D130 : le footing tempo (n° 94)
    // passe de B à C, et le ballon ajoute 5 E, 3 D et 2 C.
    expect(parRang).toEqual({ E: 41, D: 34, C: 21, B: 7, A: 6, S: 1 });
  });

  it("n'écrit jamais « séance » (D74), ni note sur 100, ni le nom d'une œuvre tierce", () => {
    const texte = readFileSync("src/textes/quete-exercices.ts", "utf8")
      .split("\n")
      .filter((ligne) => !ligne.trim().startsWith("*") && !ligne.trim().startsWith("/"))
      .join("\n");
    expect(texte).not.toMatch(/séance/iu);
    expect(texte).not.toMatch(/\/\s?100/u);
    expect(texte).not.toMatch(/monarque|le système/iu);
  });
});

describe("les rangs, l'XP et le placement", () => {
  it("place chaque palier dans son rang (§02)", () => {
    const rangs = Array.from({ length: 10 }, (_, index) => rangDuPalier(index + 1));
    expect(rangs).toEqual(["E", "E", "D", "D", "C", "C", "B", "A", "A", "S"]);
  });

  it("calcule l'XP avec la formule du document : l'exemple rang C, palier 5 vaut 171", () => {
    // (16 + 18 + 18 + 10 + 20 + 12 + 20) × (1 + 5 × 0,1) × 1 = 171 (le document écrit 176).
    expect(xpDeLaQuete([83, 90, 66, 1, 36, 22, 30], 5, 1)).toBe(171);
    // Bonus de série : × 1,25 à 7 jours ; les défis s'ajoutent tels quels.
    expect(xpDeLaQuete([1], 1, 7)).toBe(Math.round(10 * 1.1 * 1.25));
    expect(xpDeLaQuete([1], 1, 1, ["centurion"])).toBe(11 + 150);
  });

  it("prend le palier médian des six tests, moins un cran (§08)", () => {
    // Les valeurs de l'annexe C : six résultats dans la tranche 5–6.
    expect(
      palierDepuisTests({
        pompes: 24,
        squats: 41,
        gainage: 72,
        saut: 198,
        navette: 12,
        course: 2480,
      })
    ).toBe(4);
    // Tout en bas : jamais sous le palier 1.
    expect(
      palierDepuisTests({
        pompes: 2,
        squats: 5,
        gainage: 10,
        saut: 90,
        navette: 3,
        course: 1200,
      })
    ).toBe(1);
    // Tout en haut : palier 9 − 1.
    expect(
      palierDepuisTests({
        pompes: 60,
        squats: 80,
        gainage: 200,
        saut: 260,
        navette: 20,
        course: 3300,
      })
    ).toBe(8);
  });

  it("désigne l'axe faible seulement s'il est 20 % sous la moyenne", () => {
    expect(axeFaible(axesVides())).toBeNull();
    expect(axeFaible({ FOR: 100, EXP: 50, END: 50, VIT: 50, AGI: 50, MOB: 50 })).toBeNull();
    expect(axeFaible({ FOR: 100, EXP: 50, END: 50, VIT: 10, AGI: 50, MOB: 50 })).toBe("VIT");
  });
});

describe("l'état du joueur, rejoué jour par jour", () => {
  it("monte au palier 2 après 10 quêtes validées, au palier 6 après 14 depuis le 5", () => {
    const dix = etatQuete(donnees(suite(AUJOURDHUI, 10)), AUJOURDHUI);
    expect(dix.palier).toBe(2);
    expect(dix.jetons).toBe(0);
    expect(dix.serie).toBe(10);

    const treize = etatQuete(donnees(suite(AUJOURDHUI, 13), 5), AUJOURDHUI);
    expect(treize.palier).toBe(5);
    expect(treize.jetons).toBe(13);
    expect(treize.jetonsRequis).toBe(14);
    expect(etatQuete(donnees(suite(AUJOURDHUI, 14), 5), AUJOURDHUI).palier).toBe(6);
  });

  it("ne rétrograde jamais : dix jours d'arrêt coûtent la série, pas le palier (loi 4)", () => {
    const fin = ajouterJours(AUJOURDHUI, -11);
    const etat = etatQuete(donnees(suite(fin, 10)), AUJOURDHUI);
    expect(etat.palier).toBe(2);
    expect(etat.serie).toBe(0);
    expect(etat.meilleureSerie).toBe(10);
    expect(etat.joursManques).toBe(10);
    expect(etat.penalite).toBe("reprise");
  });

  it("garde la série avec un jour de repos déclaré, un seul par semaine", () => {
    // Lun 23 → sam 28 validés, dim 29 repos, lun 30 et mar 1er validés.
    const semaine = [
      ...suite("2026-11-28", 6),
      repos("2026-11-29"),
      validee(LUNDI),
      validee("2026-12-01"),
    ];
    expect(etatQuete(donnees(semaine), "2026-12-01").serie).toBe(9);

    // Deux repos la même semaine : le second ne compte pas, la série casse.
    const deux = [
      validee("2026-11-23"),
      repos("2026-11-24"),
      repos("2026-11-25"),
      validee("2026-11-26"),
    ];
    const etat = etatQuete(donnees(deux), "2026-11-26");
    expect(etat.serie).toBe(1);
    expect(reposDejaPris(deux, "2026-11-27")).toBe(true);
    expect(reposDejaPris(deux, LUNDI)).toBe(false);
  });

  it("ne casse rien aujourd'hui tant que la journée n'est pas finie", () => {
    const etat = etatQuete(donnees(suite(ajouterJours(AUJOURDHUI, -1), 5)), AUJOURDHUI);
    expect(etat.serie).toBe(5);
    expect(etat.joursManques).toBe(0);
    expect(etat.penalite).toBeNull();
    expect(etat.aujourdhui).toBeNull();
  });

  it("entre en zone de pénalité selon les jours manqués (§06)", () => {
    const etat = (dernier: number) =>
      etatQuete(donnees(suite(ajouterJours(AUJOURDHUI, -dernier), 3)), AUJOURDHUI);
    expect(etat(2).penalite).toBe("manque_1");
    expect(etat(3).penalite).toBe("manque_2");
    expect(etat(5).penalite).toBe("gel");
    expect(etat(9).penalite).toBe("reprise");
    // Retour après 4 jours d'arrêt : trois jours au rang inférieur.
    expect(penaliteDe(0, 1, 4)).toBe("gel");
    expect(penaliteDe(0, 3, 4)).toBeNull();
  });

  it("donne les titres à la meilleure série, sans jamais les retirer", () => {
    const etat = etatQuete(donnees([...suite("2026-11-20", 14)]), AUJOURDHUI);
    expect(etat.titres).toEqual(["constant", "discipline"]);
    expect(etat.serie).toBe(0);
  });

  it("offre un palier à 30 jours de série si la barre est à moitié remplie", () => {
    // Palier 5 (14 quêtes pour monter) : à 30 jours, 2 paliers gagnés (14 + 14),
    // puis la barre du palier 7 a 2 jetons sur 14 : pas assez pour l'offrande.
    const trente = etatQuete(donnees(suite(AUJOURDHUI, 30), 5), AUJOURDHUI);
    expect(trente.palier).toBe(7);
    // Palier 1 : 10 + 10 + 10 = palier 4 à 30 jours, barre vide : pas d'offrande.
    expect(etatQuete(donnees(suite(AUJOURDHUI, 30), 1), AUJOURDHUI).palier).toBe(4);
    // Palier 8 (18 pour monter) : à 30 jours, 18 → palier 9 et 12 jetons ≥ 9 → palier 10 offert.
    expect(etatQuete(donnees(suite(AUJOURDHUI, 30), 8), AUJOURDHUI).palier).toBe(10);
  });

  it("additionne l'XP et les axes de chaque quête validée", () => {
    const etat = etatQuete(donnees([validee(AUJOURDHUI, [1, 66])]), AUJOURDHUI);
    expect(etat.xpTotal).toBe(Math.round((10 + 18) * 1.1));
    expect(etat.axes.FOR).toBe(3);
    expect(etat.axes.EXP).toBe(4);
    expect(etat.aujourdhui?.statut).toBe("validee");
  });
});

describe("la quête du jour (D130 : trois exercices au plus, à la maison)", () => {
  const base = { palier: 5, rang: "C" as RangQuete, serie: 3, penalite: null, axeFaible: null };
  const exercice = (numero: number) =>
    EXERCICES_QUETE.find((candidat) => candidat.numero === numero);
  const section = (numero: number) => exercice(numero)?.section;
  const bloc = (quete: ReturnType<typeof queteDuJour>, cle: string) =>
    quete.blocs
      .find((candidat) => candidat.bloc === cle)
      ?.lignes.map((ligne) => ligne.numero) ?? [];

  it("ne propose jamais plus de trois exercices, ni un exercice de terrain, à aucun rang ni aucun jour", () => {
    for (const rang of RANGS_QUETE) {
      for (let decalage = 0; decalage < 28; decalage += 1) {
        for (const allegements of [
          {},
          { malDormi: true },
          { jambesLourdes: true },
          { presse: true },
        ]) {
          const quete = queteDuJour({
            ...base,
            rang,
            palier: 1,
            serie: 20,
            jour: ajouterJours(LUNDI, decalage),
            allegements,
          });
          const numeros = numerosDeLaQuete(quete);
          expect(numeros.length, `${rang} ${quete.jour}`).toBeLessThanOrEqual(EXERCICES_MAX);
          for (const numero of numeros)
            expect(exercice(numero)?.retire, `n° ${numero}`).toBeUndefined();
        }
      }
    }
  });

  it("garde les blocs dans l'ordre Renforcement, Footing, Ballon", () => {
    const mercredi = queteDuJour({ ...base, jour: "2026-12-02" });
    expect(mercredi.blocs.map((b) => b.bloc)).toEqual(["renforcement", "ballon"]);
    const jeudi = queteDuJour({ ...base, jour: "2026-12-03" });
    expect(jeudi.blocs.map((b) => b.bloc)).toEqual(["renforcement", "course", "ballon"]);
  });

  it("suit la semaine type : jambes, prévention et ballon le lundi ; haut du corps, gainage et ballon le mercredi", () => {
    const lundi = queteDuJour({ ...base, jour: LUNDI });
    const renfoLundi = bloc(lundi, "renforcement");
    expect(["IV", "V", "VI"]).toContain(section(renfoLundi[0] ?? 0));
    expect(renfoLundi[1]).toBe(NUMERO_NORDIC);
    expect(bloc(lundi, "ballon").map(section)).toEqual(["XII"]);
    const mercredi = queteDuJour({ ...base, jour: "2026-12-02" });
    expect(bloc(mercredi, "renforcement").map(section)).toEqual([
      "I",
      expect.stringMatching(/^(II|III)$/u),
    ]);
    expect(bloc(mercredi, "ballon")).toHaveLength(1);
  });

  it("met un footing le mardi (endurance aux rangs E et D, tempo ensuite) et une récupération le jeudi", () => {
    expect(
      bloc(queteDuJour({ ...base, rang: "E", palier: 1, jour: "2026-12-01" }), "course")
    ).toEqual([NUMERO_FOOTING]);
    expect(
      bloc(queteDuJour({ ...base, rang: "A", palier: 8, jour: "2026-12-01" }), "course")
    ).toEqual([NUMERO_FOOTING_TEMPO]);
    const mardisC = [0, 7].map(
      (decalage) =>
        bloc(queteDuJour({ ...base, jour: ajouterJours("2026-12-01", decalage) }), "course")[0]
    );
    expect(new Set(mardisC)).toEqual(new Set([NUMERO_FOOTING, NUMERO_FOOTING_TEMPO]));
    const jeudi = queteDuJour({ ...base, jour: "2026-12-03" });
    expect(bloc(jeudi, "course")).toEqual([NUMERO_FOOTING_RECUP]);
    expect(bloc(jeudi, "renforcement").map(section)).toEqual(["X"]);
  });

  it("donne au footing une distance et un temps, et la durée de la quête suit la course", () => {
    const mardi = queteDuJour({ ...base, rang: "E", palier: 1, jour: "2026-12-01" });
    const footing = mardi.blocs.find((b) => b.bloc === "course")?.lignes[0];
    expect(footing?.volume).toEqual({ km: 3, minutes: 20 });
    expect(footing?.series).toBe(1);
    expect(mardi.dureeMin).toEqual([20, 30]);
  });

  it("garde le vendredi léger : une vivacité ou détente sur place, repos long, et le ballon", () => {
    for (const rang of RANGS_QUETE) {
      const vendredi = queteDuJour({ ...base, rang, palier: 1, jour: "2026-12-04" });
      const renfo = vendredi.blocs.find((b) => b.bloc === "renforcement")?.lignes ?? [];
      expect(renfo).toHaveLength(1);
      expect(["VIII", "IX"]).toContain(section(renfo[0]?.numero ?? 0));
      expect(renfo[0]?.reposSec).toBe(120);
      expect(bloc(vendredi, "course")).toEqual([]);
      expect(bloc(vendredi, "ballon")).toHaveLength(1);
    }
  });

  it("réduit le samedi à la Copenhague, et conseille le repos le dimanche (footing facultatif)", () => {
    const samedi = queteDuJour({ ...base, jour: "2026-12-05" });
    expect(numerosDeLaQuete(samedi)).toEqual([NUMERO_COPENHAGUE]);
    const dimanche = queteDuJour({ ...base, jour: "2026-12-06" });
    expect(dimanche.reposConseille).toBe(true);
    expect(numerosDeLaQuete(dimanche)).toEqual([NUMERO_FOOTING_RECUP]);
  });

  it("ne propose rien au-dessus du rang, sauf la prévention et les footings", () => {
    for (let decalage = 0; decalage < 14; decalage += 1) {
      const quete = queteDuJour({
        ...base,
        rang: "E",
        palier: 1,
        jour: ajouterJours(LUNDI, decalage),
      });
      for (const numero of numerosDeLaQuete(quete)) {
        const autorise =
          exercice(numero)?.rang === "E" ||
          EXERCICES_PREVENTION.includes(numero) ||
          section(numero) === "XI";
        expect(autorise, `n° ${numero} le ${quete.jour}`).toBe(true);
      }
    }
  });

  it("plafonne les séries à trois, même au rang S", () => {
    const quete = queteDuJour({ ...base, rang: "S", palier: 10, jour: "2026-12-02" });
    for (const b of quete.blocs)
      for (const ligne of b.lignes) expect(ligne.series).toBeLessThanOrEqual(3);
  });

  it("est la même toute la journée, pour une même date", () => {
    const une = queteDuJour({ ...base, jour: AUJOURDHUI });
    const deux = queteDuJour({ ...base, jour: AUJOURDHUI });
    expect(deux).toEqual(une);
    expect(new Set(numerosDeLaQuete(une)).size).toBe(numerosDeLaQuete(une).length);
  });

  it("allège en zone de pénalité : −20 %, rattrapage de 10 minutes, rang inférieur", () => {
    const pompes = EXERCICES_QUETE[0];
    if (pompes === undefined) throw new Error("catalogue vide");
    expect(volumeAuPalier(pompes, 5)).toBe(22);
    expect(volumeAuPalier(pompes, 5, 0.8)).toBe(18);
    const gainage = exercice(22);
    if (gainage === undefined) throw new Error("n° 22 absent");
    expect(volumeAuPalier(gainage, 5, 0.8)).toBe(35); // 45 × 0,8 = 36 → arrondi à 5
    // Un footing allégé : moins de distance, à la même allure.
    const endurance = exercice(93);
    if (endurance === undefined) throw new Error("n° 93 absent");
    expect(volumeAuPalier(endurance, 5, 0.6)).toEqual({ km: 3, minutes: 18 });

    const rattrapage = queteDuJour({ ...base, penalite: "manque_2", jour: AUJOURDHUI });
    expect(rattrapage.rattrapage).toBe(true);
    expect(rattrapage.dureeMin).toEqual([10, 10]);
    expect(rattrapage.coefficient).toBe(0.5);
    expect(numerosDeLaQuete(rattrapage).length).toBeLessThanOrEqual(2);

    expect(queteDuJour({ ...base, penalite: "gel", jour: AUJOURDHUI }).rangJoue).toBe("D");
    const reprise = queteDuJour({
      ...base,
      penalite: "reprise",
      repriseAcceptee: true,
      jour: AUJOURDHUI,
    });
    expect(reprise.palierJoue).toBe(4);
  });

  it("applique la checklist de trente secondes sans rien enregistrer", () => {
    const vendredi = { ...base, jour: "2026-12-04" };
    const fatigue = queteDuJour({ ...vendredi, allegements: { malDormi: true } });
    expect(numerosDeLaQuete(fatigue).map(section)).toEqual(["XII"]);
    const mardi = { ...base, rang: "A" as RangQuete, palier: 8, jour: "2026-12-01" };
    expect(bloc(queteDuJour({ ...mardi, allegements: { malDormi: true } }), "course")).toEqual([
      NUMERO_FOOTING_RECUP,
    ]);
    const lundi = queteDuJour({ ...base, jour: LUNDI, allegements: { jambesLourdes: true } });
    expect(section(bloc(lundi, "renforcement")[0] ?? 0)).toBe("X");
    const court = queteDuJour({ ...base, jour: "2026-12-03", allegements: { presse: true } });
    expect(court.blocs.map((b) => b.bloc)).toEqual(["renforcement", "ballon"]);
  });

  it("ne laisse jamais l'axe faible défaire la checklist (mal dormi, jambes lourdes)", () => {
    const jambes = ["IV", "V", "VI", "VIII", "IX"];
    for (const axeFaible of ["EXP", "FOR", "VIT", "END", "AGI", "MOB"] as const) {
      for (const rang of RANGS_QUETE) {
        for (let decalage = 0; decalage < 7; decalage += 1) {
          const jour = ajouterJours(LUNDI, decalage);
          const malDormi = queteDuJour({
            ...base,
            rang,
            palier: 1,
            jour,
            axeFaible,
            allegements: { malDormi: true },
          });
          for (const numero of numerosDeLaQuete(malDormi)) {
            if (
              numero === NUMERO_NORDIC ||
              section(numero) === "XII" ||
              section(numero) === "XI"
            )
              continue;
            expect(exercice(numero)?.axes.EXP ?? 0, `mal dormi n° ${numero} ${jour}`).toBe(0);
          }
          const lourdes = queteDuJour({
            ...base,
            rang,
            palier: 1,
            jour,
            axeFaible,
            allegements: { jambesLourdes: true },
          });
          for (const numero of bloc(lourdes, "renforcement")) {
            if (numero === NUMERO_NORDIC || numero === NUMERO_COPENHAGUE) continue;
            expect(jambes, `jambes lourdes n° ${numero} ${jour}`).not.toContain(
              section(numero)
            );
          }
        }
      }
    }
  });

  it("force un exercice de l'axe faible quand la quête n'en a pas (§04)", () => {
    const quete = queteDuJour({ ...base, jour: "2026-12-02", axeFaible: "MOB" });
    const nourrit = numerosDeLaQuete(quete).some(
      (numero) => (exercice(numero)?.axes.MOB ?? 0) > 0
    );
    expect(nourrit).toBe(true);
    expect(numerosDeLaQuete(quete).length).toBeLessThanOrEqual(EXERCICES_MAX);
  });
});

describe("les opérations (le serveur ne croit pas le téléphone)", () => {
  function magasinEnMemoire(depart: DonneesQuete | null) {
    let donnees = depart;
    const magasin: MagasinQuete = {
      lire: async () => donnees,
      creerProfil: async (palierDepart) => {
        if (donnees !== null && donnees.profil === null) {
          donnees = { ...donnees, profil: { palierDepart, commenceLe: AUJOURDHUI } };
        }
      },
      ajouterTest: async (id, resultats) => {
        if (donnees !== null)
          donnees = {
            ...donnees,
            tests: [...donnees.tests, { id, jour: AUJOURDHUI, resultats }],
          };
      },
      enregistrerJournee: async (journee) => {
        if (donnees !== null) {
          donnees = {
            ...donnees,
            journees: [...donnees.journees.filter((j) => j.jour !== journee.jour), journee],
          };
        }
      },
      supprimerJournee: async (id) => {
        if (donnees !== null)
          donnees = { ...donnees, journees: donnees.journees.filter((j) => j.id !== id) };
      },
      effacerTout: async () => {
        donnees = { profil: null, journees: [], tests: [] };
      },
      changerVisibilite: async () => {},
    };
    return { magasin, lire: () => donnees };
  }
  function formulaire(champs: Record<string, string | string[]>): FormData {
    const donnees = new FormData();
    for (const [cle, valeur] of Object.entries(champs)) {
      for (const une of Array.isArray(valeur) ? valeur : [valeur]) donnees.append(cle, une);
    }
    return donnees;
  }
  const vide: DonneesQuete = { profil: null, journees: [], tests: [] };

  it("lit les cases cochées sans doublon ni numéro hors catalogue", () => {
    expect(lireNumeros(formulaire({ exercice: ["1", "1", "0", "121", "abc", "53"] }))).toEqual([
      1, 53,
    ]);
    expect(lireDefis(formulaire({ defi: ["mur", "triche", "mur"] }))).toEqual(["mur"]);
  });

  it("refuse un test d'entrée incomplet ou hors bornes", () => {
    const complet = {
      pompes: "24",
      squats: "41",
      gainage: "72",
      saut: "198",
      navette: "12",
      course: "2480",
    };
    expect(lireTests(formulaire(complet))).toEqual({
      pompes: 24,
      squats: 41,
      gainage: 72,
      saut: 198,
      navette: 12,
      course: 2480,
    });
    expect(lireTests(formulaire({ ...complet, course: "" }))).toBeNull();
    expect(lireTests(formulaire({ ...complet, pompes: "900" }))).toBeNull();
  });

  it("commence au palier calculé par le test, ou au palier 1 sans test", async () => {
    const avecTest = magasinEnMemoire(vide);
    const complet = {
      pompes: "24",
      squats: "41",
      gainage: "72",
      saut: "198",
      navette: "12",
      course: "2480",
    };
    expect(await commencer(avecTest.magasin, formulaire(complet))).toBe("commence");
    expect(avecTest.lire()?.profil?.palierDepart).toBe(4);
    const sansTest = magasinEnMemoire(vide);
    expect(await commencer(sansTest.magasin, formulaire({ mode: "sans-test" }))).toBe(
      "commence"
    );
    expect(sansTest.lire()?.profil?.palierDepart).toBe(1);
  });

  it("valide la quête au jour du serveur, au palier recalculé, une seule fois", async () => {
    const { magasin, lire } = magasinEnMemoire(
      donnees(suite(ajouterJours(AUJOURDHUI, -1), 10))
    );
    // Les exercices de la quête du jour comptent ; un exercice hors quête (le
    // n° 38, rang A) est ignoré par le serveur (D130 : trois au plus).
    const depart = lire();
    if (depart === null) throw new Error("magasin vide");
    const duJour = [...numerosPossiblesDuJour(etatQuete(depart, AUJOURDHUI), AUJOURDHUI)].slice(
      0,
      2
    );
    expect(duJour).toHaveLength(2);
    expect(duJour).not.toContain(38);
    const envoi = formulaire({ exercice: [...duJour.map(String), "38"], jour: "2020-01-01" });
    expect(await validerQuete(magasin, envoi, AUJOURDHUI)).toBe("valide");
    const du = lire()?.journees.find((journee) => journee.jour === AUJOURDHUI);
    expect(du?.exercices).toEqual(duJour);
    expect(lire()?.journees.some((journee) => journee.jour === "2020-01-01")).toBe(false);
    expect(await validerQuete(magasin, envoi, AUJOURDHUI)).toBe("deja-validee");
  });

  it("pose un repos dans la fenêtre, un seul par semaine", async () => {
    const { magasin } = magasinEnMemoire(donnees([validee(LUNDI)]));
    expect(await poserRepos(magasin, formulaire({ jour: "2026-12-03" }), AUJOURDHUI)).toBe(
      "repos"
    );
    expect(await poserRepos(magasin, formulaire({ jour: "2026-12-04" }), AUJOURDHUI)).toBe(
      "repos-deja-pris"
    );
    expect(await poserRepos(magasin, formulaire({ jour: "2026-12-07" }), AUJOURDHUI)).toBe(
      "repos"
    );
    expect(await poserRepos(magasin, formulaire({ jour: "2026-12-20" }), AUJOURDHUI)).toBe(
      "repos-hors-fenetre"
    );
    expect(await poserRepos(magasin, formulaire({ jour: "2026-11-01" }), AUJOURDHUI)).toBe(
      "repos-hors-fenetre"
    );
  });

  it("n'efface tout que sur confirmation explicite (RGPD)", async () => {
    const { magasin, lire } = magasinEnMemoire(donnees(suite(AUJOURDHUI, 3)));
    expect(await effacerTout(magasin, formulaire({}))).toBe("annule");
    expect(lire()?.journees).toHaveLength(3);
    expect(await effacerTout(magasin, formulaire({ confirmation: "oui" }))).toBe("efface");
    expect(lire()).toEqual({ profil: null, journees: [], tests: [] });
  });

  it("dit quand la base attend la migration 0013", async () => {
    const { magasin } = magasinEnMemoire(null);
    expect(await validerQuete(magasin, formulaire({}), AUJOURDHUI)).toBe("base-pas-a-jour");
  });
});

describe("la mise en mots et la maquette", () => {
  it("écrit les volumes avec leur unité", () => {
    expect(formaterVolume(22, "rep")).toBe("22 rép.");
    expect(formaterVolume(45, "sec")).toBe("45 s");
    expect(formaterVolume(20, "sec_cote")).toBe("20 s/côté");
    expect(formaterVolume({ series: 2, repetitions: 6 }, "series")).toBe("2 × 6 rép.");
    expect(formaterVolume({ km: 3, minutes: 20 }, "km_temps")).toBe("3 km en 20 min · 6:40/km");
    expect(formaterVolume({ km: 2.5, minutes: 15 }, "km_temps")).toBe(
      "2,5 km en 15 min · 6:00/km"
    );
  });

  it("prépare les huit variantes de la checklist, les versions allégées plus courtes", () => {
    const entree = {
      palier: 5,
      rang: "C" as RangQuete,
      serie: 3,
      penalite: null,
      axeFaible: null,
    };
    const jeudi = variantesDuJour({ ...entree, jour: "2026-12-03" });
    const vendredi = variantesDuJour({ ...entree, jour: "2026-12-04" });
    expect(Object.keys(jeudi)).toHaveLength(8);
    const lignes = (variantes: typeof jeudi, cle: string) =>
      variantes[cle]?.blocs.flatMap((bloc) => bloc.lignes).length ?? 0;
    expect(lignes(jeudi, "001")).toBeLessThan(lignes(jeudi, "000"));
    expect(lignes(vendredi, "100")).toBeLessThan(lignes(vendredi, "000"));
  });

  it("place le joueur fictif au rang C, palier 5, avec 12 jours de série", () => {
    const demo = fabriquerQueteDemo(AUJOURDHUI);
    const etat = etatQuete(demo, AUJOURDHUI);
    expect(etat.rang).toBe("C");
    expect(etat.palier).toBe(5);
    expect(etat.serie).toBe(12);
    expect(etat.meilleureSerie).toBe(21);
    expect(etat.titres).toEqual(["constant", "discipline"]);
    expect(etat.aujourdhui).toBeNull();
    expect(demo.tests).toHaveLength(2);
  });
});

describe("après la vérification (D79)", () => {
  const base = { palier: 5, rang: "C" as RangQuete, serie: 3, penalite: null, axeFaible: null };
  const exercice = (numero: number) =>
    EXERCICES_QUETE.find((candidat) => candidat.numero === numero);

  it("annonce exactement l'XP que le serveur comptera, quelle que soit la somme", () => {
    for (let somme = 40; somme <= 300; somme += 1) {
      for (const palier of [1, 4, 5, 9, 10]) {
        for (const serie of [1, 3, 7, 14, 30, 100]) {
          const attendu = Math.round(somme * (1 + palier * 0.1) * bonusDeSerie(serie));
          expect(calculerXp(somme, palier, serie)).toBe(attendu);
        }
      }
    }
    const numeros = [83, 90, 66, 1, 36, 22, 30];
    const somme = numeros.reduce((total, numero) => total + (exercice(numero)?.xp ?? 0), 0);
    expect(xpDeLaQuete(numeros, 4, 7, ["mur"])).toBe(calculerXp(somme, 4, 7, ["mur"]));
  });

  it("propose au moins deux footings par semaine à chaque rang", () => {
    const footings = [NUMERO_FOOTING, NUMERO_FOOTING_TEMPO, NUMERO_FOOTING_RECUP];
    for (const rang of RANGS_QUETE) {
      let compte = 0;
      for (let decalage = 0; decalage < 6; decalage += 1) {
        const quete = queteDuJour({
          ...base,
          rang,
          palier: 1,
          jour: ajouterJours(LUNDI, decalage),
        });
        if (numerosDeLaQuete(quete).some((numero) => footings.includes(numero))) compte += 1;
      }
      expect(compte, rang).toBeGreaterThanOrEqual(2);
    }
  });

  it("fait entrer un exercice du rang supérieur à 14 jours de série, à la place d'un renforcement", () => {
    const quete = queteDuJour({ ...base, rang: "D", palier: 3, serie: 14, jour: LUNDI });
    const rangs = numerosDeLaQuete(quete).map((numero) => exercice(numero)?.rang);
    expect(rangs).toContain("C");
    expect(numerosDeLaQuete(quete).length).toBeLessThanOrEqual(EXERCICES_MAX);
    const sans = queteDuJour({ ...base, rang: "D", palier: 3, serie: 13, jour: LUNDI });
    const prevention = new Set(EXERCICES_PREVENTION);
    expect(
      numerosDeLaQuete(sans)
        .filter((numero) => !prevention.has(numero))
        .map((numero) => exercice(numero)?.rang)
    ).not.toContain("C");
  });

  it("allège une semaine sur quatre : 60 %, et un footing de récupération au lieu du tempo", () => {
    expect(estSemaineAllegee(LUNDI, LUNDI)).toBe(false);
    expect(estSemaineAllegee(LUNDI, ajouterJours(LUNDI, 21))).toBe(true);
    expect(estSemaineAllegee(LUNDI, ajouterJours(LUNDI, 28))).toBe(false);
    const mardi = queteDuJour({
      ...base,
      rang: "A",
      palier: 8,
      jour: "2026-12-01",
      semaineAllegee: true,
    });
    expect(mardi.coefficient).toBe(0.6);
    expect(mardi.semaineAllegee).toBe(true);
    expect(mardi.blocs.find((bloc) => bloc.bloc === "course")?.lignes[0]?.numero).toBe(
      NUMERO_FOOTING_RECUP
    );
  });

  it("ne garde aucun palier dans une journée : tout se recalcule", () => {
    const journee = validee(AUJOURDHUI);
    expect(Object.keys(journee).sort()).toEqual(["defis", "exercices", "id", "jour", "statut"]);
  });
});
