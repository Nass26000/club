import type { Evenement } from "./types";

/** Au-delà, les entraînements passés encombrent : les plus récents suffisent. */
export const PASSES_AFFICHES = 20;

/**
 * Les entraînements d'une liste d'événements, rangés pour l'écran Entraînement
 * (D74) : « À venir » du plus proche au plus lointain, le jour même compris ;
 * « Passés » du plus récent au plus ancien, limités aux `PASSES_AFFICHES`
 * derniers. Un entraînement annulé reste à sa place. Calcul pur, testé.
 */
export function separerEntrainements(
  evenements: readonly Evenement[],
  aujourdhui: string,
  limite: number = PASSES_AFFICHES
): { aVenir: Evenement[]; passes: Evenement[]; passesMasques: number } {
  const entrainements = evenements.filter((evenement) => evenement.type === "seance");
  const cle = (evenement: Evenement) => `${evenement.date} ${evenement.heure ?? ""}`;
  const aVenir = entrainements
    .filter((evenement) => evenement.date >= aujourdhui)
    .sort((a, b) => cle(a).localeCompare(cle(b)));
  const tousPasses = entrainements
    .filter((evenement) => evenement.date < aujourdhui)
    .sort((a, b) => cle(b).localeCompare(cle(a)));
  return {
    aVenir,
    passes: tousPasses.slice(0, limite),
    passesMasques: Math.max(0, tousPasses.length - limite),
  };
}
