/**
 * Les petites mises en forme partagées par l'écran de course et le bilan
 * (D131) : distance « 15,50 », objectif « 4 km en 25 min ».
 */
import { formaterNombre } from "@/lib/metier";
import type { ObjectifCourse, Raccord, Troncon } from "@/lib/quete/course/calculs";
import { textes } from "@/textes/fr";

import type { TraceCarte } from "./CarteCourse";

const T = textes.quete.course;

export function formaterKm(metres: number): string {
  return formaterNombre(metres / 1000, 2);
}

export function texteObjectif(objectif: ObjectifCourse | null): string | null {
  if (objectif === null) return null;
  return T.objectifCourt(
    formaterNombre(objectif.km, Number.isInteger(objectif.km) ? 0 : 1),
    formaterNombre(objectif.minutes)
  );
}

/** Les tronçons d'une course en cours, pour la carte. */
export function traceDe(troncons: readonly Troncon[]): TraceCarte {
  return troncons.map((troncon): { raccord: Raccord; points: [number, number][] } => ({
    raccord: troncon.raccord,
    points: troncon.points.map((point): [number, number] => [point.lat, point.lon]),
  }));
}
