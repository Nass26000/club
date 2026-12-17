/**
 * L'adresse d'une course (D131) : `/quete/course?n=93&km=4&min=25`. Le footing
 * de la quête et son objectif viennent du bouton « Lancer la course » ; rien
 * n'est cru sans vérification (un numéro qui n'est pas un footing, un objectif
 * hors bornes : course libre). Le serveur ne reçoit jamais la course elle-même.
 */
import { exerciceQuete } from "@/lib/quete/calculs";
import { NUMERO_FOOTING, NUMERO_FOOTING_RECUP, NUMERO_FOOTING_TEMPO } from "@/lib/quete/regles";

import type { ObjectifCourse } from "./calculs";

const FOOTINGS: readonly number[] = [
  NUMERO_FOOTING,
  NUMERO_FOOTING_TEMPO,
  NUMERO_FOOTING_RECUP,
];

export type ParametresCourse = { n?: string; km?: string; min?: string };

export type CourseDemandee = {
  numero: number | null;
  objectif: ObjectifCourse | null;
  nom: string | null;
};

function nombre(valeur: string | undefined, min: number, max: number): number | null {
  if (valeur === undefined || !/^\d{1,3}(?:\.\d{1,2})?$/u.test(valeur)) return null;
  const lu = Number(valeur);
  return lu >= min && lu <= max ? lu : null;
}

export function lireCourseDemandee(parametres: ParametresCourse): CourseDemandee {
  const numero = nombre(parametres.n, 1, 120);
  if (numero === null || !FOOTINGS.includes(numero))
    return { numero: null, objectif: null, nom: null };
  const km = nombre(parametres.km, 0.5, 50);
  const minutes = nombre(parametres.min, 1, 300);
  return {
    numero,
    objectif: km === null || minutes === null ? null : { km, minutes },
    nom: exerciceQuete(numero)?.nom ?? null,
  };
}
