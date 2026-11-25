import type { PiedFort, Poste } from "@/lib/donnees/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

/** Aides de présentation. Tous les mots viennent de `src/textes/fr.ts` (règle L1). */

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

const MOIS = [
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
];

/** « 1998-03-12 » devient « 12 mars 1998 ». Pas d'Intl : même rendu partout. */
export function formaterDate(iso: string): string {
  const [annee, mois, jour] = iso.split("-");
  if (annee === undefined || mois === undefined || jour === undefined) return iso;
  const libelleMois = MOIS[Number(mois) - 1] ?? mois;
  return `${Number(jour)} ${libelleMois} ${annee}`;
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
