/**
 * Le compte à rebours de la quête du jour (D126) : le temps qui reste avant
 * minuit, heure de Paris. Une quête validée compte pour le jour de Paris
 * (migration 0013) : le décompte suit la même horloge, heure d'été et d'hiver
 * comprises (un jour peut durer 23 ou 25 heures).
 */

const FUSEAU = "Europe/Paris";

const lecteur = new Intl.DateTimeFormat("en-GB", {
  timeZone: FUSEAU,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

type Mur = { annee: number; mois: number; jour: number; heure: number; minute: number; seconde: number };

/** L'heure affichée à Paris à cet instant. */
function heureDeParis(instant: number): Mur {
  const parties = Object.fromEntries(
    lecteur.formatToParts(new Date(instant)).map((partie) => [partie.type, partie.value])
  );
  return {
    annee: Number(parties.year),
    mois: Number(parties.month),
    jour: Number(parties.day),
    heure: Number(parties.hour),
    minute: Number(parties.minute),
    seconde: Number(parties.second),
  };
}

/** L'avance de Paris sur le temps universel à cet instant, en millisecondes. */
function decalage(instant: number): number {
  const mur = heureDeParis(instant);
  const commeUtc = Date.UTC(mur.annee, mur.mois - 1, mur.jour, mur.heure, mur.minute, mur.seconde);
  return commeUtc - Math.floor(instant / 1000) * 1000;
}

/** Secondes entières qui restent avant le prochain minuit de Paris (1 à 90 000). */
export function secondesAvantMinuit(instant: number): number {
  const mur = heureDeParis(instant);
  // Minuit du lendemain, écrit à l'heure de Paris, puis ramené au temps universel.
  const minuitMur = Date.UTC(mur.annee, mur.mois - 1, mur.jour + 1, 0, 0, 0);
  let minuit = minuitMur - decalage(instant);
  minuit = minuitMur - decalage(minuit);
  return Math.max(1, Math.ceil((minuit - instant) / 1000));
}

/** « 23:58:32 » : heures, minutes, secondes sur deux chiffres. */
export function formaterDecompte(secondes: number): string {
  const total = Math.max(0, Math.floor(secondes));
  const deux = (valeur: number) => String(valeur).padStart(2, "0");
  return `${deux(Math.floor(total / 3600))}:${deux(Math.floor((total % 3600) / 60))}:${deux(total % 60)}`;
}
