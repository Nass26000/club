/**
 * Les calculs de l'espace joueur (D78). Purs, sans base ni navigateur : testés
 * dans `tests/unit/evolution.test.ts`.
 *
 * Rien ici ne fabrique une note. On compte, on range, on trace des mesures
 * brutes ; la lecture de progression est TOUJOURS celle du métier
 * (`lireProgression` : 2 × l'erreur type, sinon « incertain »).
 */

import type { ResultatJoueur } from "@/lib/evaluation/fiche";
import { lireProgression, type LectureProgression } from "@/lib/metier";

import type { RendezVousJoueur, TestSuivi } from "./types";

// ---------------------------------------------------------------------------
// Des résultats de la base aux tests suivis
// ---------------------------------------------------------------------------

/**
 * Regroupe les résultats d'un joueur par test. La clé est l'identifiant du
 * protocole, qui désigne UNE version : deux versions font deux tests, jamais
 * une courbe commune. Les résultats sans mesure valide (toutes tentatives
 * écartées) n'entrent pas dans la courbe.
 */
export function regrouperParTest(resultats: readonly ResultatJoueur[]): TestSuivi[] {
  const parCle = new Map<string, ResultatJoueur[]>();
  for (const resultat of resultats) {
    if (!Number.isFinite(resultat.valeur)) continue;
    const cle = resultat.atelier.protocoleId;
    parCle.set(cle, [...(parCle.get(cle) ?? []), resultat]);
  }

  return [...parCle.values()].map((liste) => {
    const tries = [...liste].sort((a, b) => a.journee.date.localeCompare(b.journee.date));
    const dernier = tries.at(-1);
    if (dernier === undefined) throw new Error("groupe vide");
    const { atelier } = dernier;
    return {
      cle: atelier.protocoleId,
      nom: atelier.protocoleNom,
      dimension: atelier.dimension,
      version: atelier.protocoleVersion,
      unite: atelier.unite,
      sens: atelier.sens,
      erreurType: atelier.erreurType,
      erreurTypeMesuree: atelier.erreurTypeMesuree,
      decimales: atelier.decimales,
      mesures: tries.map((resultat) => ({
        date: resultat.journee.date,
        libelle: resultat.journee.libelle,
        valeur: resultat.valeur,
      })),
      rang:
        dernier.rang === null
          ? null
          : {
              rang: dernier.rang.rang,
              effectif: dernier.rang.effectif,
              exAequo: dernier.rang.exAequo,
            },
      progression: dernier.progression,
      ecart: dernier.ecart,
    };
  });
}

// ---------------------------------------------------------------------------
// Le bilan de l'en-tête (à la place du « Niveau global »)
// ---------------------------------------------------------------------------

export type Bilan = {
  /** Tests avec au moins une mesure. */
  mesures: number;
  progres: number;
  incertains: number;
  reculs: number;
  /** Tests mesurés une seule fois : pas encore de lecture possible. */
  premieres: number;
  journees: number;
  derniereDate: string | null;
};

export function bilanDesTests(tests: readonly TestSuivi[]): Bilan {
  const avecMesure = tests.filter((test) => test.mesures.length > 0);
  const compter = (lecture: LectureProgression) =>
    avecMesure.filter((test) => test.progression === lecture).length;
  const dates = new Set(avecMesure.flatMap((test) => test.mesures.map((mesure) => mesure.date)));
  const triees = [...dates].sort();
  return {
    mesures: avecMesure.length,
    progres: compter("progres"),
    incertains: compter("incertain"),
    reculs: compter("recul"),
    premieres: avecMesure.filter((test) => test.mesures.length === 1).length,
    journees: dates.size,
    derniereDate: triees.at(-1) ?? null,
  };
}

// ---------------------------------------------------------------------------
// Points forts et axes de travail, d'après les rangs
// ---------------------------------------------------------------------------

export type Repere = { test: TestSuivi; raison: "rang" | "recul" };

/**
 * Point fort : premier tiers de l'équipe. Axe de travail : dernier tiers, ou un
 * recul déclaré. Calculé à la volée, jamais stocké (CLAUDE.md : rangs).
 * Sans rang, un test n'est ni l'un ni l'autre : on ne devine pas.
 */
export function forcesEtAxes(tests: readonly TestSuivi[]): { forces: Repere[]; axes: Repere[] } {
  const forces: Repere[] = [];
  const axes: Repere[] = [];
  for (const test of tests) {
    if (test.progression === "recul") {
      axes.push({ test, raison: "recul" });
      continue;
    }
    if (test.rang === null || test.rang.effectif < 2) continue;
    const position = test.rang.rang / test.rang.effectif;
    if (position <= 1 / 3) forces.push({ test, raison: "rang" });
    else if (position > 2 / 3) axes.push({ test, raison: "rang" });
  }
  const parRang = (a: Repere, b: Repere) =>
    (a.test.rang?.rang ?? 0) / (a.test.rang?.effectif ?? 1) -
    (b.test.rang?.rang ?? 0) / (b.test.rang?.effectif ?? 1);
  return { forces: forces.sort(parRang), axes: axes.sort(parRang).reverse() };
}

/** Le meilleur rang relatif, pour la tuile « Classement dans l'équipe ». */
export function meilleurRang(tests: readonly TestSuivi[]): TestSuivi | null {
  const classes = tests.filter((test) => test.rang !== null && test.rang.effectif >= 2);
  const position = (test: TestSuivi) => (test.rang?.rang ?? 0) / (test.rang?.effectif ?? 1);
  return [...classes].sort((a, b) => position(a) - position(b))[0] ?? null;
}

// ---------------------------------------------------------------------------
// Historique
// ---------------------------------------------------------------------------

export type LigneHistorique = {
  date: string;
  test: TestSuivi;
  valeur: number;
  /** Par rapport à la mesure d'avant du même test ; `null` à la première. */
  lecture: LectureProgression | null;
  ecart: number | null;
};

/**
 * Chaque mesure, de la plus récente à la plus ancienne, avec sa lecture par
 * rapport à la mesure d'avant du même test. Tant que l'erreur type est
 * estimée, pas de lecture : on ne déclare rien sur un seuil inconnu.
 */
export function historique(tests: readonly TestSuivi[]): LigneHistorique[] {
  const lignes: LigneHistorique[] = [];
  for (const test of tests) {
    test.mesures.forEach((mesure, index) => {
      const avant = index === 0 ? undefined : test.mesures[index - 1];
      lignes.push({
        date: mesure.date,
        test,
        valeur: mesure.valeur,
        lecture:
          avant === undefined || !test.erreurTypeMesuree
            ? null
            : lireProgression(avant.valeur, mesure.valeur, test.sens, test.erreurType),
        ecart: avant === undefined ? null : mesure.valeur - avant.valeur,
      });
    });
  }
  return lignes.sort(
    (a, b) => b.date.localeCompare(a.date) || a.test.nom.localeCompare(b.test.nom)
  );
}

/** Le test qui a le plus de mesures : celui de la courbe affichée d'abord. */
export function testPrincipal(tests: readonly TestSuivi[]): TestSuivi | null {
  return (
    [...tests]
      .filter((test) => test.mesures.length > 0)
      .sort((a, b) => b.mesures.length - a.mesures.length || a.nom.localeCompare(b.nom))[0] ??
    null
  );
}

// ---------------------------------------------------------------------------
// Géométrie d'une courbe (SVG)
// ---------------------------------------------------------------------------

export type PointCourbe = {
  x: number;
  y: number;
  /** La barre d'erreur : ± l'erreur type, en pixels. */
  yHaut: number;
  yBas: number;
  date: string;
  valeur: number;
};

export type Courbe = {
  points: PointCourbe[];
  /** Les valeurs aux deux bouts de l'axe, pour les écrire. */
  valeurEnHaut: number;
  valeurEnBas: number;
};

/**
 * Place les mesures d'un test dans un cadre de `largeur` × `hauteur`.
 * « Meilleur en haut » : pour un temps (plus bas = meilleur), l'axe est
 * retourné. L'échelle couvre les mesures ET leurs barres d'erreur, plus une
 * marge, pour qu'aucune barre ne sorte du cadre.
 */
export function geometrieCourbe(
  test: Pick<TestSuivi, "mesures" | "sens" | "erreurType">,
  largeur: number,
  hauteur: number
): Courbe {
  const valeurs = test.mesures.map((mesure) => mesure.valeur);
  if (valeurs.length === 0) return { points: [], valeurEnHaut: 0, valeurEnBas: 0 };

  const marge = Math.max(test.erreurType, 1e-9);
  let min = Math.min(...valeurs) - marge;
  let max = Math.max(...valeurs) + marge;
  const etendue = max - min;
  min -= etendue * 0.1;
  max += etendue * 0.1;

  const meilleurEnHaut = test.sens === "plus_haut";
  const valeurEnHaut = meilleurEnHaut ? max : min;
  const valeurEnBas = meilleurEnHaut ? min : max;
  const versY = (valeur: number) =>
    meilleurEnHaut
      ? hauteur - ((valeur - min) / (max - min)) * hauteur
      : ((valeur - min) / (max - min)) * hauteur;

  const pas = valeurs.length === 1 ? 0 : largeur / (valeurs.length - 1);
  const points = test.mesures.map((mesure, index) => {
    const y = versY(mesure.valeur);
    const a = versY(mesure.valeur + test.erreurType);
    const b = versY(mesure.valeur - test.erreurType);
    return {
      x: valeurs.length === 1 ? largeur / 2 : index * pas,
      y,
      yHaut: Math.min(a, b),
      yBas: Math.max(a, b),
      date: mesure.date,
      valeur: mesure.valeur,
    };
  });
  return { points, valeurEnHaut, valeurEnBas };
}

// ---------------------------------------------------------------------------
// Rendez-vous
// ---------------------------------------------------------------------------

/** Les entraînements à venir et le prochain match, déjà triés par date. */
export function separerRendezVous(aVenir: readonly RendezVousJoueur[]): {
  entrainements: RendezVousJoueur[];
  prochainMatch: RendezVousJoueur | null;
} {
  return {
    entrainements: aVenir.filter((rdv) => rdv.type === "seance"),
    prochainMatch: aVenir.find((rdv) => rdv.type === "match") ?? null,
  };
}
