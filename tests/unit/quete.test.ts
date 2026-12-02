import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  ajouterJours,
  axeFaible,
  axesVides,
  bonusDeSerie,
  estSemaineAllegee,
  etatQuete,
  jourDeSemaine,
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
  poserRepos,
  validerQuete,
} from "@/lib/quete/operations";
import { EXERCICES_PAR_RANG, EXERCICES_PREVENTION, NUMERO_NORDIC } from "@/lib/quete/regles";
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
function donnees(journees: JourneeQuete[], palierDepart = 1, commenceLe?: string): DonneesQuete {
  return {
    profil: { palierDepart, commenceLe: commenceLe ?? journees[0]?.jour ?? AUJOURDHUI },
    journees,
    tests: [],
  };
}

describe("le catalogue du protocole (PDF de Nassim, 2 décembre)", () => {
  it("compte 100 exercices numérotés de 1 à 100, dans 11 sections", () => {
    expect(EXERCICES_QUETE).toHaveLength(100);
    expect(EXERCICES_QUETE.map((exercice) => exercice.numero)).toEqual(
      Array.from({ length: 100 }, (_, index) => index + 1)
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
  });

  it("compte les rangs de déblocage du document : E 36, D 31, C 18, B 8, A 6, S 1", () => {
    const parRang = Object.fromEntries(
      RANGS_QUETE.map((rang) => [rang, EXERCICES_QUETE.filter((e) => e.rang === rang).length])
    );
    expect(parRang).toEqual({ E: 36, D: 31, C: 18, B: 8, A: 6, S: 1 });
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
      palierDepuisTests({ pompes: 24, squats: 41, gainage: 72, saut: 198, navette: 12, course: 2480 })
    ).toBe(4);
    // Tout en bas : jamais sous le palier 1.
    expect(
      palierDepuisTests({ pompes: 2, squats: 5, gainage: 10, saut: 90, navette: 3, course: 1200 })
    ).toBe(1);
    // Tout en haut : palier 9 − 1.
    expect(
      palierDepuisTests({ pompes: 60, squats: 80, gainage: 200, saut: 260, navette: 20, course: 3300 })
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
    const semaine = [...suite("2026-11-28", 6), repos("2026-11-29"), validee(LUNDI), validee("2026-12-01")];
    expect(etatQuete(donnees(semaine), "2026-12-01").serie).toBe(9);

    // Deux repos la même semaine : le second ne compte pas, la série casse.
    const deux = [validee("2026-11-23"), repos("2026-11-24"), repos("2026-11-25"), validee("2026-11-26")];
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

describe("la quête du jour", () => {
  const base = { palier: 5, rang: "C" as RangQuete, serie: 3, penalite: null, axeFaible: null };

  it("suit le squelette et compte les exercices de travail selon le rang (§05)", () => {
    for (const rang of RANGS_QUETE) {
      const quete = queteDuJour({ ...base, rang, palier: 1, jour: "2026-12-02", serie: 0 });
      const travail = quete.blocs
        .filter((bloc) => bloc.bloc === "force" || bloc.bloc === "centre" || bloc.bloc === "explosif")
        .reduce((total, bloc) => total + bloc.lignes.length, 0);
      expect(travail).toBe(EXERCICES_PAR_RANG[rang]);
      expect(quete.blocs.map((bloc) => bloc.bloc)).toEqual([
        "activation",
        "force",
        "centre",
        "verrou",
        "retour",
      ]);
    }
  });

  it("ne propose rien au-dessus du rang, sauf les trois exercices de prévention", () => {
    for (let decalage = 0; decalage < 14; decalage += 1) {
      const quete = queteDuJour({ ...base, rang: "E", palier: 1, jour: ajouterJours(LUNDI, decalage) });
      for (const numero of numerosDeLaQuete(quete)) {
        const exercice = EXERCICES_QUETE.find((candidat) => candidat.numero === numero);
        const autorise =
          exercice?.rang === "E" || EXERCICES_PREVENTION.includes(numero) || exercice?.section === "XI";
        expect(autorise, `n° ${numero} le ${quete.jour}`).toBe(true);
      }
    }
  });

  it("met le Verrou tous les jours, le Nordic le lundi", () => {
    for (let decalage = 0; decalage < 6; decalage += 1) {
      const quete = queteDuJour({ ...base, jour: ajouterJours(LUNDI, decalage) });
      expect(quete.blocs.some((bloc) => bloc.bloc === "verrou")).toBe(true);
    }
    const lundi = queteDuJour({ ...base, jour: LUNDI });
    expect(lundi.blocs.find((bloc) => bloc.bloc === "verrou")?.lignes[0]?.numero).toBe(NUMERO_NORDIC);
  });

  it("place l'explosif juste après l'Activation le vendredi, repos long compris", () => {
    const vendredi = queteDuJour({ ...base, jour: "2026-12-04" });
    expect(jourDeSemaine("2026-12-04")).toBe(5);
    expect(vendredi.blocs[1]?.bloc).toBe("explosif");
    for (const ligne of vendredi.blocs[1]?.lignes ?? []) {
      const exercice = EXERCICES_QUETE.find((candidat) => candidat.numero === ligne.numero);
      if (exercice?.section !== "XI") expect(ligne.reposSec).toBe(120);
    }
  });

  it("réduit le samedi à l'Activation et au Verrou, et conseille le repos le dimanche", () => {
    const samedi = queteDuJour({ ...base, jour: "2026-12-05" });
    expect(samedi.blocs.map((bloc) => bloc.bloc)).toEqual(["activation", "verrou"]);
    const dimanche = queteDuJour({ ...base, jour: "2026-12-06" });
    expect(dimanche.reposConseille).toBe(true);
  });

  it("met la course le mardi, selon le rang (footing facile au rang E)", () => {
    const mardiE = queteDuJour({ ...base, rang: "E", palier: 1, jour: "2026-12-01" });
    expect(mardiE.blocs.find((bloc) => bloc.bloc === "force")?.lignes[0]?.numero).toBe(93);
    const mardiC = queteDuJour({ ...base, jour: "2026-12-01" });
    expect(mardiC.blocs.find((bloc) => bloc.bloc === "force")?.lignes[0]?.numero).toBe(95);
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
    const gainage = EXERCICES_QUETE.find((exercice) => exercice.numero === 22);
    if (gainage === undefined) throw new Error("n° 22 absent");
    expect(volumeAuPalier(gainage, 5, 0.8)).toBe(35); // 45 × 0,8 = 36 → arrondi à 5

    const rattrapage = queteDuJour({ ...base, penalite: "manque_2", jour: AUJOURDHUI });
    expect(rattrapage.rattrapage).toBe(true);
    expect(rattrapage.dureeMin).toEqual([10, 10]);
    expect(rattrapage.coefficient).toBe(0.5);

    expect(queteDuJour({ ...base, penalite: "gel", jour: AUJOURDHUI }).rangJoue).toBe("D");
    const reprise = queteDuJour({ ...base, penalite: "reprise", repriseAcceptee: true, jour: AUJOURDHUI });
    expect(reprise.palierJoue).toBe(4);
  });

  it("applique la checklist de trente secondes sans rien enregistrer", () => {
    const vendredi = { ...base, jour: "2026-12-04" };
    const fatigue = queteDuJour({ ...vendredi, allegements: { malDormi: true } });
    expect(fatigue.blocs.some((bloc) => bloc.bloc === "explosif")).toBe(false);
    const court = queteDuJour({ ...vendredi, allegements: { presse: true } });
    expect(court.blocs.map((bloc) => bloc.bloc)).toEqual(["activation", "force", "verrou"]);
  });

  it("force un exercice de l'axe faible quand la quête n'en a pas (§04)", () => {
    const quete = queteDuJour({ ...base, jour: "2026-12-02", axeFaible: "VIT" });
    const nourrit = numerosDeLaQuete(quete).some(
      (numero) => (EXERCICES_QUETE.find((exercice) => exercice.numero === numero)?.axes.VIT ?? 0) > 0
    );
    expect(nourrit).toBe(true);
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
        if (donnees !== null) donnees = { ...donnees, tests: [...donnees.tests, { id, jour: AUJOURDHUI, resultats }] };
      },
      enregistrerJournee: async (journee) => {
        if (donnees !== null) {
          donnees = { ...donnees, journees: [...donnees.journees.filter((j) => j.jour !== journee.jour), journee] };
        }
      },
      supprimerJournee: async (id) => {
        if (donnees !== null) donnees = { ...donnees, journees: donnees.journees.filter((j) => j.id !== id) };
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
    expect(lireNumeros(formulaire({ exercice: ["1", "1", "0", "101", "abc", "53"] }))).toEqual([1, 53]);
    expect(lireDefis(formulaire({ defi: ["mur", "triche", "mur"] }))).toEqual(["mur"]);
  });

  it("refuse un test d'entrée incomplet ou hors bornes", () => {
    const complet = { pompes: "24", squats: "41", gainage: "72", saut: "198", navette: "12", course: "2480" };
    expect(lireTests(formulaire(complet))).toEqual({
      pompes: 24, squats: 41, gainage: 72, saut: 198, navette: 12, course: 2480,
    });
    expect(lireTests(formulaire({ ...complet, course: "" }))).toBeNull();
    expect(lireTests(formulaire({ ...complet, pompes: "900" }))).toBeNull();
  });

  it("commence au palier calculé par le test, ou au palier 1 sans test", async () => {
    const avecTest = magasinEnMemoire(vide);
    const complet = { pompes: "24", squats: "41", gainage: "72", saut: "198", navette: "12", course: "2480" };
    expect(await commencer(avecTest.magasin, formulaire(complet))).toBe("commence");
    expect(avecTest.lire()?.profil?.palierDepart).toBe(4);
    const sansTest = magasinEnMemoire(vide);
    expect(await commencer(sansTest.magasin, formulaire({ mode: "sans-test" }))).toBe("commence");
    expect(sansTest.lire()?.profil?.palierDepart).toBe(1);
  });

  it("valide la quête au jour du serveur, au palier recalculé, une seule fois", async () => {
    const { magasin, lire } = magasinEnMemoire(donnees(suite(ajouterJours(AUJOURDHUI, -1), 10)));
    const envoi = formulaire({ exercice: ["1", "22"], jour: "2020-01-01" });
    expect(await validerQuete(magasin, envoi, AUJOURDHUI)).toBe("valide");
    const du = lire()?.journees.find((journee) => journee.jour === AUJOURDHUI);
    expect(du?.exercices).toEqual([1, 22]);
    expect(lire()?.journees.some((journee) => journee.jour === "2020-01-01")).toBe(false);
    expect(await validerQuete(magasin, envoi, AUJOURDHUI)).toBe("deja-validee");
  });

  it("pose un repos dans la fenêtre, un seul par semaine", async () => {
    const { magasin } = magasinEnMemoire(donnees([validee(LUNDI)]));
    expect(await poserRepos(magasin, formulaire({ jour: "2026-12-03" }), AUJOURDHUI)).toBe("repos");
    expect(await poserRepos(magasin, formulaire({ jour: "2026-12-04" }), AUJOURDHUI)).toBe("repos-deja-pris");
    expect(await poserRepos(magasin, formulaire({ jour: "2026-12-07" }), AUJOURDHUI)).toBe("repos");
    expect(await poserRepos(magasin, formulaire({ jour: "2026-12-20" }), AUJOURDHUI)).toBe("repos-hors-fenetre");
    expect(await poserRepos(magasin, formulaire({ jour: "2026-11-01" }), AUJOURDHUI)).toBe("repos-hors-fenetre");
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
  });

  it("prépare les huit variantes de la checklist, la version courte plus courte", () => {
    const variantes = variantesDuJour({
      jour: "2026-12-04", palier: 5, rang: "C", serie: 3, penalite: null, axeFaible: null,
    });
    expect(Object.keys(variantes)).toHaveLength(8);
    const lignes = (cle: string) => variantes[cle]?.blocs.flatMap((bloc) => bloc.lignes).length ?? 0;
    expect(lignes("001")).toBeLessThan(lignes("000"));
    expect(variantes["100"]?.blocs.some((bloc) => bloc.cle === "explosif")).toBe(false);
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
  const exercice = (numero: number) => EXERCICES_QUETE.find((candidat) => candidat.numero === numero);
  const travail = (quete: ReturnType<typeof queteDuJour>) =>
    quete.blocs
      .filter((bloc) => bloc.bloc === "explosif" || bloc.bloc === "force" || bloc.bloc === "centre")
      .flatMap((bloc) => bloc.lignes);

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

  it("le vendredi ne garde que pliométrie et vivacité, trois au plus, sans course ni force", () => {
    for (const rang of RANGS_QUETE) {
      const vendredi = queteDuJour({ ...base, rang, palier: 1, jour: "2026-12-04" });
      expect(vendredi.blocs.some((bloc) => bloc.bloc === "force")).toBe(false);
      const explosif = vendredi.blocs.find((bloc) => bloc.bloc === "explosif")?.lignes ?? [];
      expect(explosif.length).toBeGreaterThan(0);
      expect(explosif.length).toBeLessThanOrEqual(3);
      for (const ligne of explosif) expect(["VIII", "IX"]).toContain(exercice(ligne.numero)?.section);
    }
  });

  it("« mal dormi » retire l'explosif sans rien ajouter ailleurs", () => {
    for (const jour of ["2026-12-04", "2026-12-02"]) {
      const entree = { ...base, rang: "S" as RangQuete, palier: 10, jour, axeFaible: "EXP" as const };
      const normale = travail(queteDuJour(entree)).length;
      const fatiguee = queteDuJour({ ...entree, allegements: { malDormi: true } });
      expect(fatiguee.blocs.some((bloc) => bloc.bloc === "explosif")).toBe(false);
      expect(travail(fatiguee).length).toBeLessThan(normale);
      const lourdes = queteDuJour({ ...entree, allegements: { jambesLourdes: true } });
      expect(travail(lourdes).length).toBeLessThanOrEqual(normale);
    }
  });

  it("propose au moins deux footings par semaine à chaque rang (tableau §05)", () => {
    const footings = [93, 94, 100];
    for (const rang of RANGS_QUETE) {
      let compte = 0;
      for (let decalage = 0; decalage < 7; decalage += 1) {
        const quete = queteDuJour({ ...base, rang, palier: 1, jour: ajouterJours(LUNDI, decalage) });
        if (numerosDeLaQuete(quete).some((numero) => footings.includes(numero))) compte += 1;
      }
      expect(compte, rang).toBeGreaterThanOrEqual(2);
    }
  });

  it("fait entrer un exercice du rang supérieur à 14 jours de série", () => {
    const quete = queteDuJour({ ...base, rang: "D", palier: 3, serie: 14, jour: LUNDI });
    const rangs = numerosDeLaQuete(quete).map((numero) => exercice(numero)?.rang);
    expect(rangs).toContain("C");
    const sans = queteDuJour({ ...base, rang: "D", palier: 3, serie: 13, jour: LUNDI });
    const prevention = new Set(EXERCICES_PREVENTION);
    expect(
      numerosDeLaQuete(sans).filter((numero) => !prevention.has(numero)).map((numero) => exercice(numero)?.rang)
    ).not.toContain("C");
  });

  it("impose l'équilibre yeux fermés (n° 63) quand l'agilité est l'axe faible, dès le rang C", () => {
    const quete = queteDuJour({ ...base, jour: "2026-12-02", axeFaible: "AGI" });
    expect(quete.blocs.find((bloc) => bloc.bloc === "verrou")?.lignes.map((ligne) => ligne.numero)).toContain(63);
  });

  it("allège une semaine sur quatre : 60 %, et un footing au lieu de la sortie intense", () => {
    expect(estSemaineAllegee(LUNDI, LUNDI)).toBe(false);
    expect(estSemaineAllegee(LUNDI, ajouterJours(LUNDI, 21))).toBe(true);
    expect(estSemaineAllegee(LUNDI, ajouterJours(LUNDI, 28))).toBe(false);
    const mardi = queteDuJour({ ...base, jour: "2026-12-01", semaineAllegee: true });
    expect(mardi.coefficient).toBe(0.6);
    expect(mardi.semaineAllegee).toBe(true);
    expect(mardi.blocs.find((bloc) => bloc.bloc === "force")?.lignes[0]?.numero).toBe(93);
  });

  it("ne garde aucun palier dans une journée : tout se recalcule", () => {
    const journee = validee(AUJOURDHUI);
    expect(Object.keys(journee).sort()).toEqual(["defis", "exercices", "id", "jour", "statut"]);
  });
});
