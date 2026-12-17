/**
 * Les courses à pied du joueur, gardées DANS SON TÉLÉPHONE (D131, comme la
 * Santé, D122) : le tracé montre par où il passe, souvent depuis chez lui ;
 * rien ne part dans la base. Une clé par compte et par club : un autre compte
 * sur le même téléphone ne voit rien.
 *
 * Trois choses sont gardées :
 *  - la course EN COURS, recopiée toutes les quelques secondes : si Safari
 *    recharge la page, elle reprend où elle en était ;
 *  - la course arrêtée EN ATTENTE (le bilan affiché, pas encore enregistré) ;
 *  - les courses ENREGISTRÉES (le bilan et le tracé allégé), 12 mois au plus.
 *
 * Le téléphone ne se croit pas lui-même : tout ce qui est relu est vérifié et
 * borné, une valeur abîmée est ignorée. Branché sur `useSyncExternalStore`.
 */

import { estIdentifiant } from "@/lib/forme";

import {
  alleger,
  type CourseEnCours,
  type Mesures,
  mesurer,
  objectifAtteint,
  type ObjectifCourse,
  type PointGps,
  pointValide,
  type Raccord,
  type Troncon,
} from "./calculs";

export const PREFIXE_COURSES = "clubxi.course.v1.";
export const CONSERVATION_MOIS = 12;
export const COURSES_MAX = 200;
/** Une course en cours plus vieille que ça est abandonnée (oubliée dans le téléphone). */
export const COURSE_EN_COURS_MAX_MS = 12 * 3600_000;
const POINTS_EN_COURS_MAX = 20_000;

export type CourseEnregistree = {
  id: string;
  /** Le jour de la course, à Paris (« 2026-12-17 »). */
  jour: string;
  debut: number;
  numero: number | null;
  objectif: ObjectifCourse | null;
  atteint: boolean;
  distanceM: number;
  estimeeM: number;
  sansGpsMs: number;
  deplacementMs: number;
  dureeMs: number;
  deniveleM: number | null;
  trace: { raccord: Raccord; points: [number, number][] }[];
};

export type CoursesTelephone = {
  enCours: CourseEnCours | null;
  /** Le bilan d'une course arrêtée, en attente de « Enregistrer » ou « Supprimer ». */
  enAttente: CourseEnregistree | null;
  courses: readonly CourseEnregistree[];
};

const VIDE: CoursesTelephone = { enCours: null, enAttente: null, courses: [] };

/** La clé des courses : un compte, un club (`demo` pour la maquette). */
export function cleCourses(compte: string, club: string): string {
  return `${PREFIXE_COURSES}${compte}.${club}`;
}

export function limiteConservation(aujourdhui: string): string {
  const date = new Date(`${aujourdhui}T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - CONSERVATION_MOIS);
  return date.toISOString().slice(0, 10);
}

function objet(valeur: unknown): Record<string, unknown> | null {
  return typeof valeur === "object" && valeur !== null && !Array.isArray(valeur)
    ? (valeur as Record<string, unknown>)
    : null;
}

function nombre(valeur: unknown, min: number, max: number): number | null {
  return typeof valeur === "number" && Number.isFinite(valeur) && valeur >= min && valeur <= max
    ? valeur
    : null;
}

function lireObjectif(valeur: unknown): ObjectifCourse | null {
  const o = objet(valeur);
  if (o === null) return null;
  const km = nombre(o.km, 0.5, 100);
  const minutes = nombre(o.minutes, 1, 600);
  return km === null || minutes === null ? null : { km, minutes };
}

function lireNumero(valeur: unknown): number | null {
  return typeof valeur === "number" && Number.isInteger(valeur) && valeur >= 1 && valeur <= 120
    ? valeur
    : null;
}

const RACCORDS: readonly Raccord[] = ["depart", "pause", "coupure"];
function lireRaccord(valeur: unknown): Raccord | null {
  return RACCORDS.find((raccord) => raccord === valeur) ?? null;
}

function lirePoint(valeur: unknown): PointGps | null {
  const o = objet(valeur);
  if (o === null) return null;
  const altitude = o.altitude === null ? null : nombre(o.altitude, -500, 9000);
  if (o.altitude !== null && altitude === null) return null;
  const point = {
    t: typeof o.t === "number" ? o.t : Number.NaN,
    lat: typeof o.lat === "number" ? o.lat : Number.NaN,
    lon: typeof o.lon === "number" ? o.lon : Number.NaN,
    precision: typeof o.precision === "number" ? o.precision : Number.NaN,
    altitude,
  };
  return pointValide(point) ? point : null;
}

function lireEnCours(valeur: unknown, maintenant: number): CourseEnCours | null {
  const o = objet(valeur);
  if (o === null || typeof o.id !== "string" || !estIdentifiant(o.id)) return null;
  const debut = nombre(o.debut, 1, maintenant + 60_000);
  const vuLe = nombre(o.vuLe, 1, maintenant + 60_000);
  const pauses = nombre(o.pauses, 0, COURSE_EN_COURS_MAX_MS);
  const pauseDepuis =
    o.pauseDepuis === null ? null : nombre(o.pauseDepuis, 1, maintenant + 60_000);
  if (
    debut === null ||
    vuLe === null ||
    pauses === null ||
    (o.pauseDepuis !== null && pauseDepuis === null)
  )
    return null;
  if (maintenant - vuLe > COURSE_EN_COURS_MAX_MS) return null;
  if (!Array.isArray(o.troncons) || o.troncons.length === 0) return null;
  const troncons: Troncon[] = [];
  let total = 0;
  for (const brut of o.troncons) {
    const t = objet(brut);
    const raccord = lireRaccord(t?.raccord);
    if (t === null || raccord === null || !Array.isArray(t.points)) return null;
    const points = t.points.flatMap((p) => {
      const point = lirePoint(p);
      return point === null ? [] : [point];
    });
    total += points.length;
    troncons.push({ raccord, points });
  }
  if (total > POINTS_EN_COURS_MAX) return null;
  return {
    id: o.id,
    numero: lireNumero(o.numero),
    objectif: lireObjectif(o.objectif),
    debut,
    troncons,
    pauseDepuis,
    pauses,
    vuLe,
  };
}

function lireTrace(valeur: unknown): CourseEnregistree["trace"] | null {
  if (!Array.isArray(valeur)) return null;
  const trace: CourseEnregistree["trace"] = [];
  for (const brut of valeur) {
    const t = objet(brut);
    const raccord = lireRaccord(t?.raccord);
    if (t === null || raccord === null || !Array.isArray(t.points)) return null;
    const points: [number, number][] = [];
    for (const p of t.points) {
      if (!Array.isArray(p) || p.length !== 2) return null;
      const lat = nombre(p[0], -90, 90);
      const lon = nombre(p[1], -180, 180);
      if (lat === null || lon === null) return null;
      points.push([lat, lon]);
    }
    trace.push({ raccord, points });
  }
  return trace;
}

function lireEnregistree(
  valeur: unknown,
  premier: string,
  dernier: string
): CourseEnregistree | null {
  const o = objet(valeur);
  if (o === null || typeof o.id !== "string" || !estIdentifiant(o.id)) return null;
  if (
    typeof o.jour !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/u.test(o.jour) ||
    o.jour < premier ||
    o.jour > dernier
  ) {
    return null;
  }
  const debut = nombre(o.debut, 1, Number.MAX_SAFE_INTEGER);
  const distanceM = nombre(o.distanceM, 0, 500_000);
  const estimeeM = nombre(o.estimeeM, 0, 500_000);
  const sansGpsMs = nombre(o.sansGpsMs, 0, 86_400_000);
  const deplacementMs = nombre(o.deplacementMs, 0, 86_400_000);
  const dureeMs = nombre(o.dureeMs, 0, 86_400_000);
  const deniveleM = o.deniveleM === null ? null : nombre(o.deniveleM, 0, 20_000);
  const trace = lireTrace(o.trace);
  if (
    debut === null ||
    distanceM === null ||
    estimeeM === null ||
    sansGpsMs === null ||
    deplacementMs === null ||
    dureeMs === null ||
    (o.deniveleM !== null && deniveleM === null) ||
    trace === null ||
    typeof o.atteint !== "boolean"
  ) {
    return null;
  }
  return {
    id: o.id,
    jour: o.jour,
    debut,
    numero: lireNumero(o.numero),
    objectif: lireObjectif(o.objectif),
    atteint: o.atteint,
    distanceM,
    estimeeM,
    sansGpsMs,
    deplacementMs,
    dureeMs,
    deniveleM,
    trace,
  };
}

/** Relit ce que le téléphone garde : vérifié, borné, plus vieux que 12 mois retiré. */
export function analyserCourses(
  brut: string | null,
  aujourdhui: string,
  maintenant: number
): CoursesTelephone {
  if (brut === null) return VIDE;
  let donnees: unknown;
  try {
    donnees = JSON.parse(brut);
  } catch {
    return VIDE;
  }
  const o = objet(donnees);
  if (o === null) return VIDE;
  const premier = limiteConservation(aujourdhui);
  // Un jour d'avance toléré : l'horloge du téléphone peut différer un peu de Paris.
  const dernier = new Date(Date.parse(`${aujourdhui}T12:00:00Z`) + 86_400_000)
    .toISOString()
    .slice(0, 10);
  const vues = new Set<string>();
  const courses = (Array.isArray(o.courses) ? o.courses : [])
    .flatMap((c) => {
      const course = lireEnregistree(c, premier, dernier);
      if (course === null || vues.has(course.id)) return [];
      vues.add(course.id);
      return [course];
    })
    .sort((a, b) => b.debut - a.debut)
    .slice(0, COURSES_MAX);
  const enAttente = lireEnregistree(o.enAttente, premier, dernier);
  return { enCours: lireEnCours(o.enCours, maintenant), enAttente, courses };
}

/** Le bilan d'une course arrêtée, prêt à être enregistré. */
export function bilanDe(
  course: CourseEnCours,
  maintenant: number,
  jour: string
): CourseEnregistree {
  const mesures: Mesures = mesurer(course);
  const pauseEnCours =
    course.pauseDepuis === null ? 0 : Math.max(0, maintenant - course.pauseDepuis);
  return {
    id: course.id,
    jour,
    debut: course.debut,
    numero: course.numero,
    objectif: course.objectif,
    atteint: objectifAtteint(course.numero, course.objectif, mesures),
    distanceM: Math.round(mesures.distanceM),
    estimeeM: Math.round(mesures.estimeeM),
    sansGpsMs: mesures.sansGpsMs,
    deplacementMs: mesures.deplacementMs,
    dureeMs: Math.max(0, maintenant - course.debut - course.pauses - pauseEnCours),
    deniveleM: mesures.deniveleM,
    trace: alleger(course.troncons),
  };
}

export function avecEnCours(
  donnees: CoursesTelephone,
  enCours: CourseEnCours | null
): CoursesTelephone {
  return { ...donnees, enCours };
}

/** La course s'arrête : son bilan attend « Enregistrer » ou « Supprimer ». */
export function arreter(donnees: CoursesTelephone, bilan: CourseEnregistree): CoursesTelephone {
  return { ...donnees, enCours: null, enAttente: bilan };
}

/** Le bilan affiché part à la poubelle : rien n'est gardé de cette course. */
export function abandonner(donnees: CoursesTelephone): CoursesTelephone {
  return { ...donnees, enCours: null, enAttente: null };
}

/** Enregistre le bilan (une seule fois par course) et oublie la course en cours. */
export function enregistrer(
  donnees: CoursesTelephone,
  course: CourseEnregistree
): CoursesTelephone {
  const autres = donnees.courses.filter((c) => c.id !== course.id);
  return { enCours: null, enAttente: null, courses: [course, ...autres].slice(0, COURSES_MAX) };
}

export function supprimerCourse(donnees: CoursesTelephone, id: string): CoursesTelephone {
  return { ...donnees, courses: donnees.courses.filter((c) => c.id !== id) };
}

/** La course enregistrée aujourd'hui qui valide ce footing, s'il y en a une. */
export function footingReussi(
  donnees: CoursesTelephone | null,
  jour: string,
  numero: number
): boolean {
  return (
    donnees?.courses.some((c) => c.jour === jour && c.numero === numero && c.atteint) ?? false
  );
}

// --- Le magasin, côté téléphone ---------------------------------------------

const enMemoire = new Map<string, CoursesTelephone>();
const abonnes = new Set<() => void>();
let ecouteAutresOnglets = false;

function stockage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function prevenir(): void {
  for (const abonne of abonnes) abonne();
}

/** Le jour à Paris (« 2026-12-17 »), calculé dans le téléphone. */
export function jourAParis(maintenant: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(maintenant);
}

/** Les courses de ce compte dans ce club, relues une fois puis gardées en mémoire. */
export function lireCourses(cle: string): CoursesTelephone {
  const deja = enMemoire.get(cle);
  if (deja !== undefined) return deja;
  const magasin = stockage();
  let brut: string | null = null;
  try {
    brut = magasin?.getItem(cle) ?? null;
  } catch {
    brut = null;
  }
  const maintenant = Date.now();
  const donnees = analyserCourses(brut, jourAParis(maintenant), maintenant);
  enMemoire.set(cle, donnees);
  return donnees;
}

/** Le rendu serveur ne sait rien : le téléphone lit juste après. */
export function lireCoursesServeur(): null {
  return null;
}

/**
 * Pendant la course : la mémoire suit chaque point (l'écran se redessine), le
 * téléphone n'est réécrit que si `persister` (toutes les quelques secondes).
 */
export function garderEnCours(cle: string, course: CourseEnCours, persister: boolean): void {
  const donnees = avecEnCours(lireCourses(cle), course);
  if (persister) ecrireCourses(cle, donnees);
  else {
    enMemoire.set(cle, donnees);
    prevenir();
  }
}

/** Écrit les courses ; sans rien à garder, la clé quitte le téléphone. */
export function ecrireCourses(cle: string, donnees: CoursesTelephone): boolean {
  enMemoire.set(cle, donnees);
  const magasin = stockage();
  let ecrit = false;
  try {
    if (donnees.enCours === null && donnees.enAttente === null && donnees.courses.length === 0)
      magasin?.removeItem(cle);
    else magasin?.setItem(cle, JSON.stringify(donnees));
    ecrit = magasin !== null;
  } catch {
    ecrit = false;
  }
  prevenir();
  return ecrit;
}

/** Efface tout ce que ce téléphone garde des courses de ce compte. */
export function effacerCourses(cle: string): void {
  ecrireCourses(cle, VIDE);
}

/** Les clés des courses gardées dans ce téléphone, tous comptes confondus. */
function clesDuTelephone(magasin: Storage, debut: string): string[] {
  const cles: string[] = [];
  try {
    for (let index = 0; index < magasin.length; index += 1) {
      const cle = magasin.key(index);
      if (cle !== null && cle.startsWith(debut)) cles.push(cle);
    }
  } catch {
    return [];
  }
  return cles;
}

/**
 * Les 12 mois (D131, comme la Santé D122) : à chaque ouverture de
 * l'application, chaque clé des courses est relue (plus de 12 mois, valeurs
 * abîmées et course oubliée retirées) et réécrite si quelque chose est parti.
 * Une clé en mémoire est laissée : sa page l'écrit elle-même, déjà relue.
 */
export function purgerCoursesTelephone(maintenant: number = Date.now()): number {
  const magasin = stockage();
  if (magasin === null) return 0;
  let reecrites = 0;
  for (const cle of clesDuTelephone(magasin, PREFIXE_COURSES)) {
    if (enMemoire.has(cle)) continue;
    let brut: string | null;
    try {
      brut = magasin.getItem(cle);
    } catch {
      continue;
    }
    const donnees = analyserCourses(brut, jourAParis(maintenant), maintenant);
    if (JSON.stringify(donnees) === brut) continue;
    try {
      if (
        donnees.enCours === null &&
        donnees.enAttente === null &&
        donnees.courses.length === 0
      )
        magasin.removeItem(cle);
      else magasin.setItem(cle, JSON.stringify(donnees));
      reecrites += 1;
    } catch {
      // Téléphone plein ou stockage refusé : rien de plus à faire ici.
    }
  }
  return reecrites;
}

/**
 * Départ du club (D131, comme la Santé D84) : efface dans ce téléphone les
 * courses de ce compte pour tout club où il n'est plus joueur.
 */
export function nettoyerCoursesAutresClubs(
  compte: string,
  clubsJoueur: readonly string[]
): number {
  const magasin = stockage();
  if (magasin === null) return 0;
  const gardees = new Set(clubsJoueur.map((club) => cleCourses(compte, club)));
  const aEffacer = clesDuTelephone(magasin, `${PREFIXE_COURSES}${compte}.`).filter(
    (cle) => !gardees.has(cle)
  );
  for (const cle of aEffacer) effacerCourses(cle);
  return aEffacer.length;
}

export function abonnerCourses(abonne: () => void): () => void {
  abonnes.add(abonne);
  if (!ecouteAutresOnglets && typeof window !== "undefined") {
    ecouteAutresOnglets = true;
    window.addEventListener("storage", (evenement) => {
      if (evenement.key !== null && evenement.key.startsWith(PREFIXE_COURSES)) {
        enMemoire.delete(evenement.key);
        prevenir();
      }
    });
  }
  return () => abonnes.delete(abonne);
}
