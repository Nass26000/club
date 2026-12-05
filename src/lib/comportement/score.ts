/**
 * Le score comportemental (D100) : un TOTAL DE POINTS sur les 12 derniers
 * mois, calculé à la volée depuis la liste des événements, jamais stocké.
 *
 * Ce n'est ni une note, ni un score sur 100, ni un classement : 0 point veut
 * dire « aucun événement », et chaque point se relit dans la liste. Le barème
 * est écrit ici, une seule fois, et affiché tel quel à côté du score.
 */

import { MOIS_CONSERVES, TYPES_EVENEMENT, type EvenementComportement, type TypeEvenement } from "./types";

/** Les points de chaque type de fait. */
export const BAREME: Readonly<Record<TypeEvenement, number>> = {
  absence_non_prevenue: 2,
  comportement_inadapte: 3,
  carton_jaune: 1,
  carton_rouge: 3,
};

export type LigneScore = { type: TypeEvenement; nombre: number; points: number };

export type ScoreComportemental = {
  /** Le total des points sur la période. */
  points: number;
  /** Le nombre de faits comptés. */
  nombre: number;
  /** Le détail par type, dans l'ordre du barème, sans les types absents. */
  detail: LigneScore[];
  /** Le premier jour compté, `AAAA-MM-JJ`. */
  depuis: string;
};

/** Le jour `MOIS_CONSERVES` mois avant `aujourdhui` (`AAAA-MM-JJ`). */
export function debutDeLaPeriode(aujourdhui: string): string {
  const [annee, mois, jour] = aujourdhui.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(annee - Math.floor(MOIS_CONSERVES / 12), mois - 1 - (MOIS_CONSERVES % 12), jour));
  // Un 29 février, un an avant, n'existe pas : on prend le 28, comme Postgres.
  if (date.getUTCDate() !== jour) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

/** Le score des événements datés de la période (les plus vieux sont ignorés). */
export function scoreComportemental(
  evenements: readonly EvenementComportement[],
  aujourdhui: string
): ScoreComportemental {
  const depuis = debutDeLaPeriode(aujourdhui);
  const comptes = new Map<TypeEvenement, number>();
  for (const evenement of evenements) {
    if (evenement.date < depuis || evenement.date > aujourdhui) continue;
    comptes.set(evenement.type, (comptes.get(evenement.type) ?? 0) + 1);
  }
  const detail = TYPES_EVENEMENT.filter((type) => comptes.has(type)).map((type) => {
    const nombre = comptes.get(type) ?? 0;
    return { type, nombre, points: nombre * BAREME[type] };
  });
  return {
    points: detail.reduce((total, ligne) => total + ligne.points, 0),
    nombre: detail.reduce((total, ligne) => total + ligne.nombre, 0),
    detail,
    depuis,
  };
}
