import type { Categorie, Perimetre, Role } from "@/lib/club/types";
import type { PiedFort, Poste } from "@/lib/donnees/types";
import type {
  Groupe,
  Methode,
  Sens,
  Source,
  StatutJournee,
  TypeJournee,
} from "@/lib/evaluation/types";
import type { Evenement } from "@/lib/evenements/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

/** Aides de présentation. Tous les mots viennent de `src/textes/fr.ts` (règle L1). */

export function libelleRole(role: Role): string {
  return textes.roles[role];
}

export function libellePerimetre(perimetre: Perimetre): string {
  return textes.perimetres[perimetre];
}

export function libelleCategorie(categorie: Categorie): string {
  return textes.categories[categorie];
}

export function libellePoste(poste: Poste): string {
  return textes.postes[poste];
}

export function libellePostes(postes: readonly Poste[]): string {
  return postes.map(libellePoste).join(" · ");
}

export function libellePied(pied: PiedFort): string {
  return textes.pieds[pied];
}

export function formaterPourcentage(valeur: number | null): string {
  if (valeur === null) return "—";
  return `${formaterNombre(valeur, 0)} %`;
}

/** Les mois, en français : dates, onglets et titre du calendrier. */
export const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
] as const;

/** Les mois abrégés à la française, pour les axes des courbes (D78). */
export const MOIS_COURTS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
] as const;

/** « 2026-11-16 » devient « 16 nov. ». */
export function formaterDateCourte(iso: string): string {
  const [, mois, jour] = iso.split("-");
  if (mois === undefined || jour === undefined) return iso;
  return `${Number(jour)} ${MOIS_COURTS[Number(mois) - 1] ?? mois}`;
}

/** « 1998-03-12 » devient « 12 mars 1998 ». Pas d'Intl : même rendu partout. */
export function formaterDate(iso: string): string {
  const [annee, mois, jour] = iso.split("-");
  if (annee === undefined || mois === undefined || jour === undefined) return iso;
  const libelleMois = MOIS[Number(mois) - 1] ?? mois;
  return `${Number(jour)} ${libelleMois} ${annee}`;
}

/**
 * « 2026-11-26T14:03:00Z » devient « 26 novembre 2026 à 15:03 ».
 * Heure de Paris, comme l'exige le TRD §3 (dates stockées en UTC, affichées à
 * l'heure locale du club pilote).
 */
export function formaterHorodatage(iso: string): string {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return iso;
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(instant);
}

export function ageEnAnnees(dateNaissanceIso: string, aujourdhuiIso: string): number {
  const naissance = new Date(`${dateNaissanceIso}T12:00:00Z`);
  const reference = new Date(`${aujourdhuiIso}T12:00:00Z`);
  let age = reference.getUTCFullYear() - naissance.getUTCFullYear();
  const moisEcart = reference.getUTCMonth() - naissance.getUTCMonth();
  if (moisEcart < 0 || (moisEcart === 0 && reference.getUTCDate() < naissance.getUTCDate())) {
    age--;
  }
  return age;
}

/** « Match contre Lyon », « Entraînement » : le titre d'un événement. */
export function titreEvenement(evenement: Pick<Evenement, "type" | "adversaire">): string {
  const type = evenement.type === "match" ? textes.evenements.match : textes.evenements.seance;
  return evenement.adversaire === null
    ? type
    : `${type} ${textes.evenements.contre} ${evenement.adversaire}`;
}

// --- Centre d'évaluation ---------------------------------------------------

export function libelleGroupe(groupe: Groupe): string {
  return textes.groupes[groupe];
}

export function libelleSens(sens: Sens): string {
  return textes.sens[sens];
}

export function libelleMethode(methode: Methode): string {
  return textes.methodes[methode];
}

export function libelleTypeJournee(type: TypeJournee): string {
  return textes.typesJournee[type];
}

export function libelleStatutJournee(statut: StatutJournee): string {
  return textes.statutsJournee[statut];
}

export function libelleSource(source: Source): string {
  return textes.sources[source];
}

/** « version 2 », pour qu'on ne confonde jamais deux versions d'un test. */
export function libelleVersion(version: number): string {
  return `${textes.protocoles.version} ${formaterNombre(version)}`;
}

/**
 * Accorde un mot avec son nombre, à la française : zéro et un restent au
 * singulier (« 0 match », « 1 match », « 2 matchs »).
 *
 * Écrire « 1 matchs » dans un écran qu'un éducateur montre à ses joueurs, c'est
 * petit et c'est voyant. Autant le faire une fois pour toutes.
 */
export function accorder(nombre: number, singulier: string, pluriel: string): string {
  return `${formaterNombre(nombre)} ${Math.abs(nombre) < 2 ? singulier : pluriel}`;
}
