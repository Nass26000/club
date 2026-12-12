/**
 * Les calculs de jours de calendrier, sans fuseau (« 2026-12-02 »).
 *
 * À part de `calculs.ts`, qui embarque le catalogue des 100 exercices : un
 * écran qui n'a besoin que d'ajouter trois jours ne doit pas le télécharger.
 */

const JOUR_MS = 86_400_000;

function enMs(iso: string): number {
  const [annee, mois, jour] = iso.split("-").map(Number);
  return Date.UTC(annee ?? 1970, (mois ?? 1) - 1, jour ?? 1);
}

/** « 2026-12-02 » + 3 → « 2026-12-05 ». Des jours de calendrier, sans fuseau. */
export function ajouterJours(iso: string, jours: number): string {
  return new Date(enMs(iso) + jours * JOUR_MS).toISOString().slice(0, 10);
}

/** Nombre de jours de `debut` à `fin` (positif si `fin` est après). */
export function ecartEnJours(debut: string, fin: string): number {
  return Math.round((enMs(fin) - enMs(debut)) / JOUR_MS);
}

/** 1 = lundi … 7 = dimanche. */
export function jourDeSemaine(iso: string): number {
  return ((new Date(enMs(iso)).getUTCDay() + 6) % 7) + 1;
}

/** Le lundi de la semaine de `iso` : la clé de la semaine. */
export function lundiDe(iso: string): string {
  return ajouterJours(iso, 1 - jourDeSemaine(iso));
}
