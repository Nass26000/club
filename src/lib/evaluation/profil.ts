/**
 * Le profil mesuré d'un joueur, dimension par dimension.
 *
 * C'est la réponse de CLUB XI au radar RAP · TIR · PAS · DRI · DÉF · PHY des
 * captures (règle de mise en page du 27 novembre). Les AXES sont repris — ce
 * sont les dimensions que le club a choisi de mesurer — mais pas la façon de
 * les tracer : un radar oblige à ramener chaque axe sur une échelle commune,
 * donc à fabriquer un score. Ici, chaque dimension porte sa **mesure brute**,
 * son unité et sa marge.
 *
 * Et surtout : une dimension sans mesure n'est pas un axe court. Elle est
 * **non évaluée**, en gris, et elle le dit. Le radar, lui, dessinerait un
 * creux là où il n'y a rien — on lirait une faiblesse là où il n'y a qu'une
 * absence de mesure.
 */

import type { ResultatJoueur } from "./fiche";

export type LigneProfil = {
  dimension: string;
  /** `null` quand aucune mesure n'existe sur cette dimension : non évalué. */
  mesure: {
    testNom: string;
    testVersion: number;
    valeur: number;
    unite: string;
    erreurType: number;
    erreurTypeMesuree: boolean;
    decimales: number;
    /** La journée d'où vient la mesure. */
    date: string;
    journeeLibelle: string;
  } | null;
};

/**
 * Pour chaque clé, le résultat de la journée la plus RÉCENTE.
 *
 * Une mesure dont toutes les tentatives ont été écartées ne vaut rien :
 * `lireResultatsDuJoueur` la rend avec une valeur non finie, et elle est ignorée.
 */
export function plusRecenteParCle(
  resultats: readonly ResultatJoueur[],
  cle: (resultat: ResultatJoueur) => string
): Map<string, ResultatJoueur> {
  const parCle = new Map<string, ResultatJoueur>();
  for (const resultat of resultats) {
    if (!Number.isFinite(resultat.valeur)) continue;
    const deja = parCle.get(cle(resultat));
    if (deja === undefined || deja.journee.date < resultat.journee.date) {
      parCle.set(cle(resultat), resultat);
    }
  }
  return parCle;
}

/**
 * Une ligne par dimension du club, la mesure la plus RÉCENTE pour chacune.
 *
 * On prend la plus récente et non la meilleure : le profil répond à « où en
 * est-il aujourd'hui », pas à « quel est son record ». Le record, lui, se lit
 * dans l'historique juste en dessous.
 *
 * Deux versions d'un même test ne se départagent pas non plus par la valeur :
 * la plus récente gagne, parce qu'on ne compare jamais deux versions (EVAL-F02).
 */
export function profilParDimension(
  dimensionsDuClub: readonly string[],
  resultats: readonly ResultatJoueur[]
): LigneProfil[] {
  const meilleureParDimension = plusRecenteParCle(
    resultats,
    (resultat) => resultat.atelier.dimension
  );

  // Les dimensions du club d'abord, dans leur ordre ; puis celles qui n'ont
  // plus de test dans la liste mais gardent des mesures — on ne fait
  // pas disparaître une mesure parce qu'un test a été retiré.
  const connues = [...dimensionsDuClub];
  for (const dimension of meilleureParDimension.keys()) {
    if (!connues.includes(dimension)) connues.push(dimension);
  }

  return connues.map((dimension) => {
    const resultat = meilleureParDimension.get(dimension);
    if (resultat === undefined) return { dimension, mesure: null };

    return {
      dimension,
      mesure: {
        testNom: resultat.atelier.protocoleNom,
        testVersion: resultat.atelier.protocoleVersion,
        valeur: resultat.valeur,
        unite: resultat.atelier.unite,
        erreurType: resultat.atelier.erreurType,
        erreurTypeMesuree: resultat.atelier.erreurTypeMesuree,
        decimales: resultat.atelier.decimales,
        date: resultat.journee.date,
        journeeLibelle: resultat.journee.libelle,
      },
    };
  });
}

/** Combien de dimensions sont mesurées, sur combien en tout. */
export function couverture(lignes: readonly LigneProfil[]): {
  mesurees: number;
  total: number;
} {
  return {
    mesurees: lignes.filter((ligne) => ligne.mesure !== null).length,
    total: lignes.length,
  };
}
