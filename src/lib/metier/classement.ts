import type { SensProtocole } from "@/lib/donnees/types";

/**
 * Classement interne (XI-01) et lecture d'une progression.
 *
 * Deux règles non négociables :
 *  - deux mesures plus proches que l'erreur type du protocole sont ex aequo ;
 *  - un écart n'est un progrès que s'il dépasse 2 × l'erreur type, sinon il est
 *    « incertain ». Jamais de note globale, jamais de score sur 100.
 */

export type MesureClassable = {
  joueurId: string;
  valeur: number;
};

export type LigneClassement = MesureClassable & {
  rang: number;
  /** Nombre total de joueurs classés : « 3e sur 22 ». */
  total: number;
  exAequo: boolean;
};

export function classer(
  mesures: readonly MesureClassable[],
  sens: SensProtocole,
  erreurType: number
): LigneClassement[] {
  const triees = [...mesures].sort((a, b) =>
    sens === "plus_haut" ? b.valeur - a.valeur : a.valeur - b.valeur
  );
  const total = triees.length;
  const lignes: LigneClassement[] = [];

  let rangDuGroupe = 1;
  let valeurDeTete: number | null = null;

  for (const [index, mesure] of triees.entries()) {
    // Un nouveau groupe commence dès que l'écart avec la tête du groupe
    // dépasse l'erreur type. On compare à la tête, pas au voisin : sinon une
    // longue chaîne de petits écarts rendrait tout le monde ex aequo.
    if (valeurDeTete === null || Math.abs(mesure.valeur - valeurDeTete) >= erreurType) {
      rangDuGroupe = index + 1;
      valeurDeTete = mesure.valeur;
    }
    lignes.push({ ...mesure, rang: rangDuGroupe, total, exAequo: false });
  }

  // Un rang partagé par plusieurs joueurs est un ex aequo.
  const effectifParRang = new Map<number, number>();
  for (const ligne of lignes) {
    effectifParRang.set(ligne.rang, (effectifParRang.get(ligne.rang) ?? 0) + 1);
  }
  return lignes.map((ligne) => ({
    ...ligne,
    exAequo: (effectifParRang.get(ligne.rang) ?? 1) > 1,
  }));
}

export type LectureProgression = "progres" | "incertain" | "recul";

/**
 * Compare deux mesures du MÊME protocole (même version, cf. EVAL-F02).
 * Progrès déclaré seulement si l'écart dépasse 2 × l'erreur type.
 */
export function lireProgression(
  avant: number,
  apres: number,
  sens: SensProtocole,
  erreurType: number
): LectureProgression {
  const brut = apres - avant;
  const gain = sens === "plus_haut" ? brut : -brut;
  const seuil = 2 * erreurType;

  if (gain > seuil) return "progres";
  if (gain < -seuil) return "recul";
  return "incertain";
}
