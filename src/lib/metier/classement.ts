import type { SensProtocole } from "@/lib/donnees/types";

/**
 * Classement interne (XI-01) et lecture d'une progression.
 *
 * Deux règles non négociables :
 *  - deux mesures trop proches pour être distinguées sont ex aequo ;
 *  - un écart n'est un progrès que s'il dépasse 2 × l'erreur type, sinon il est
 *    « incertain ». Jamais de note globale, jamais de score sur 100.
 *
 * Attention, point à faire trancher par la spec du Palier 5 (décision D22) :
 * la règle « écart < erreur type → ex aequo » ne peut PAS être satisfaite à la
 * lettre, parce que « être proche » ne se transmet pas : A peut être proche de
 * B, B proche de C, sans que A soit proche de C. Aucun classement en rangs
 * uniques ne peut donc respecter la règle sur toutes les paires.
 *
 * Règle retenue ici, la plus simple et la plus explicable :
 *   rang = 1 + le nombre de joueurs qui font MIEUX de plus d'une erreur type.
 * Autrement dit, on n'est devancé que par ceux dont on est sûr qu'ils font
 * mieux. Deux mesures identiques ont toujours le même rang, et le résultat ne
 * dépend pas de l'ordre de tri.
 */

export type MesureClassable = {
  joueurId: string;
  valeur: number;
};

export type LigneClassement = MesureClassable & {
  rang: number;
  /** Nombre total de joueurs classés : « 3e sur 22 ». */
  total: number;
  /** Vrai si un autre joueur est trop proche pour être départagé. */
  exAequo: boolean;
};

/** De combien `valeur` est-elle meilleure que `reference` ? Négatif = moins bonne. */
function avance(valeur: number, reference: number, sens: SensProtocole): number {
  return sens === "plus_haut" ? valeur - reference : reference - valeur;
}

export function classer(
  mesures: readonly MesureClassable[],
  sens: SensProtocole,
  erreurType: number
): LigneClassement[] {
  const total = mesures.length;
  const marge = Math.max(0, erreurType);

  const lignes = mesures.map((mesure) => {
    let devancants = 0;
    let aUnVoisin = false;

    for (const autre of mesures) {
      if (autre === mesure) continue;
      const ecart = avance(autre.valeur, mesure.valeur, sens);
      // Devancé seulement si l'autre fait mieux de PLUS d'une erreur type :
      // en deçà, l'écart peut venir de la mesure elle-même.
      if (ecart > marge) devancants++;
      else if (Math.abs(ecart) <= marge) aUnVoisin = true;
    }

    return {
      ...mesure,
      rang: devancants + 1,
      total,
      exAequo: aUnVoisin,
    };
  });

  return lignes.sort((a, b) => a.rang - b.rang || avance(b.valeur, a.valeur, sens));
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
  const gain = avance(apres, avant, sens);
  const seuil = 2 * erreurType;

  if (gain > seuil) return "progres";
  if (gain < -seuil) return "recul";
  return "incertain";
}
