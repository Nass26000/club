/**
 * L'onglet « Gestion d'équipe » : qui est titulaire, remplaçant ou réserviste.
 *
 * CLUB XI ne garde pas ces rôles à part : ils se lisent sur la feuille du match
 * retenu (le prochain, sinon le dernier — D66). Rien n'est stocké, rien ne peut
 * donc diverger de la feuille de match.
 *
 *   · titulaire  : marqué titulaire sur la feuille ;
 *   · remplaçant : sur la feuille sans être titulaire, ou convoqué sans avoir
 *                  répondu « non » ;
 *   · réserviste : le reste de l'équipe.
 *
 * Fonctions pures : testées sans base.
 */

import type { Evenement } from "@/lib/presence/types";

export type RoleDansLEquipe = "titulaire" | "remplacant" | "reserviste";

export type Repartition<T> = {
  titulaires: T[];
  remplacants: T[];
  reservistes: T[];
};

export function repartir<T extends { id: string }>(
  effectif: readonly T[],
  feuille: readonly { joueurId: string; titulaire: boolean }[],
  convocations: readonly { joueurId: string; reponse: "oui" | "non" | null }[]
): Repartition<T> {
  const titulaires = new Set(
    feuille.filter((ligne) => ligne.titulaire).map((ligne) => ligne.joueurId)
  );
  const remplacants = new Set<string>([
    ...feuille.filter((ligne) => !ligne.titulaire).map((ligne) => ligne.joueurId),
    ...convocations
      .filter((convocation) => convocation.reponse !== "non")
      .map((convocation) => convocation.joueurId),
  ]);

  const repartition: Repartition<T> = { titulaires: [], remplacants: [], reservistes: [] };
  for (const joueur of effectif) {
    if (titulaires.has(joueur.id)) repartition.titulaires.push(joueur);
    else if (remplacants.has(joueur.id)) repartition.remplacants.push(joueur);
    else repartition.reservistes.push(joueur);
  }
  return repartition;
}

/**
 * Le match qui sert de référence : le prochain match non annulé (aujourd'hui
 * compris), sinon le dernier joué. `null` si l'équipe n'a aucun match.
 */
export function matchDeReference(
  evenements: readonly Evenement[],
  aujourdhui: string
): Evenement | null {
  const matchs = evenements
    .filter((evenement) => evenement.type === "match" && evenement.annuleLe === null)
    .sort((a, b) => cle(a).localeCompare(cle(b)));

  const prochain = matchs.find((match) => match.date >= aujourdhui);
  if (prochain !== undefined) return prochain;
  return matchs.at(-1) ?? null;
}

function cle(evenement: Evenement): string {
  return `${evenement.date} ${evenement.heure ?? "00:00"}`;
}

/** « Karim Benali » → « KB ». Pour la pastille quand il n'y a pas de photo. */
export function initiales(prenom: string, nom: string): string {
  return `${prenom.trim().charAt(0)}${nom.trim().charAt(0)}`.toLocaleUpperCase("fr-FR");
}

/**
 * La date du jour À PARIS (AAAA-MM-JJ). `toISOString()` donne celle de
 * Londres : entre minuit et 2 h, le « prochain match » aurait été celui de la veille.
 */
export function aujourdhuiAParis(maintenant: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(maintenant);
}
