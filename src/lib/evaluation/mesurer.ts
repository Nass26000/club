/**
 * Le bouton « Mesurer » d'un test (D101, réponse à la question 31) : les règles
 * pures, sans base ni écran, pour être testées seules.
 *
 * Depuis D97, il n'y a plus d'onglet « Journées ». Mesurer un test crée donc,
 * sans la montrer, une journée d'un seul atelier (« tous les joueurs ») tenu par
 * l'entraîneur choisi. Rien ne change dans la base : seul l'évaluateur saisit,
 * seul le responsable le nomme (D48), le joueur voit sa mesure à la publication.
 */

import type { TypeJournee } from "./types";

/** Une mesure lancée et pas encore publiée, telle que la liste l'écran Tests. */
export type MesureEnCours = {
  journeeId: string;
  atelierId: string;
  date: string;
  protocoleId: string;
  protocoleNom: string;
  evaluateurId: string | null;
  evaluateurNom: string | null;
  /** Vrai quand c'est moi qui tiens l'atelier : moi seul y saisis. */
  aMoi: boolean;
  /** Le nombre de joueurs déjà mesurés (pas de tentatives). */
  joueursMesures: number;
};

/**
 * « Référence » pour la toute première mesure d'un test dans le club, « re-test »
 * ensuite : c'est ce que disaient les journées quand on les créait à la main.
 */
export function typeDeLaMesure(protocoleId: string, testsDejaMesures: ReadonlySet<string>): TypeJournee {
  return testsDejaMesures.has(protocoleId) ? "retest" : "reference";
}

/**
 * Un double appui, ou le même geste sur deux appareils, ne lance pas deux
 * mesures : même test, même évaluateur, même jour → on rouvre celle qui existe.
 */
export function mesureDejaLancee(
  enCours: readonly MesureEnCours[],
  protocoleId: string,
  evaluateurId: string,
  date: string
): MesureEnCours | undefined {
  return enCours.find(
    (mesure) =>
      mesure.protocoleId === protocoleId &&
      mesure.evaluateurId === evaluateurId &&
      mesure.date === date
  );
}

/**
 * Les entraîneurs proposés pour « Qui mesure ? » : moi d'abord si j'en suis un,
 * puis les autres par ordre alphabétique.
 */
export function entraineursPourMesurer<T extends { userId: string; nom: string }>(
  entraineurs: readonly T[],
  moi: string | null
): T[] {
  return [...entraineurs].sort((a, b) => {
    if (a.userId === moi) return -1;
    if (b.userId === moi) return 1;
    return a.nom.localeCompare(b.nom, "fr");
  });
}
