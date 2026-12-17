import type { ObjectifCourse } from "./calculs";

/** L'adresse du bouton « Lancer la course » (D131) : `/quete/course?n=93&km=4&min=25`. */
export function adresseCourse(base: string, numero: number, objectif: ObjectifCourse): string {
  return `${base}/course?n=${numero}&km=${objectif.km}&min=${objectif.minutes}`;
}
