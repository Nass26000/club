/**
 * La course à pied suivie au GPS (D131) : tout ce qui se calcule, sans écran ni
 * téléphone (fonctions pures, testées dans `tests/unit/quete-course.test.ts`).
 *
 * Ce que le GPS donne n'est pas cru tel quel :
 *  - un point moins précis que 25 m est écarté ;
 *  - un saut plus rapide que 12 m/s (43 km/h) est écarté : personne ne court ainsi ;
 *  - à l'arrêt, le GPS « tremble » de quelques mètres : un point n'est gardé
 *    qu'une fois le coureur sorti du cercle de précision du point précédent ;
 *  - une coupure se repère au silence du GPS (aucune lecture), jamais à un
 *    point écarté : un coureur arrêté au feu n'est pas « coupé ».
 *
 * Une course est faite de tronçons : un nouveau tronçon commence après une
 * pause (la distance faite en pause ne compte pas) ou après une coupure du GPS
 * (téléphone verrouillé, autre appli : la partie manquante est comptée en ligne
 * droite, dite « estimée »). Aucun nombre de cette page n'est stocké dans la
 * base : la course reste dans le téléphone du joueur.
 */

/** Un point tel que le téléphone le donne. `t` : millisecondes depuis 1970. */
export type PointGps = {
  t: number;
  lat: number;
  lon: number;
  /** Rayon de précision, en mètres. */
  precision: number;
  /** Altitude en mètres, si l'iPhone la donne. */
  altitude: number | null;
};

/** Ce qui précède un tronçon. */
export type Raccord = "depart" | "pause" | "coupure";

export type Troncon = { raccord: Raccord; points: readonly PointGps[] };

/** L'objectif d'un footing de la quête (D130) : tant de km en tant de minutes. */
export type ObjectifCourse = { km: number; minutes: number };

export type CourseEnCours = {
  id: string;
  /** Le numéro du footing de la quête (93, 94, 100), ou `null` : course libre. */
  numero: number | null;
  objectif: ObjectifCourse | null;
  debut: number;
  troncons: readonly Troncon[];
  /** Début de la pause en cours, ou `null`. */
  pauseDepuis: number | null;
  /** Total des pauses terminées, en millisecondes. */
  pauses: number;
  /** Dernière lecture du GPS ou signe de vie de la page (pour repérer une coupure). */
  vuLe: number;
};

export const PRECISION_MAX_M = 25;
export const VITESSE_MAX_MS = 12;
/** Le plus petit pas gardé, et le plus grand (un GPS très imprécis ne bloque pas tout). */
export const PAS_MIN_M = 3;
export const PAS_MAX_M = 12;
/** En dessous, le coureur est arrêté : ce temps ne compte pas en déplacement. */
export const VITESSE_ARRET_MS = 0.5;
/** Sans point depuis ce temps (page cachée ou GPS perdu), c'est une coupure. */
export const COUPURE_MS = 20_000;
/** L'allure du moment se calcule sur ces dernières secondes. */
export const FENETRE_ALLURE_MS = 30_000;
/** Le dénivelé ne compte une montée qu'au-delà de ce seuil (bruit de l'altitude). */
export const SEUIL_DENIVELE_M = 3;
/** Au-delà de cette part estimée, l'objectif du footing n'est pas validé. */
export const PART_ESTIMEE_MAX = 0.25;
/** Le footing de récupération : seule la distance compte, jamais la vitesse. */
export const NUMERO_RECUPERATION = 100;

const RAYON_TERRE_M = 6_371_008.8;

/** La distance entre deux points, en mètres (formule de haversine). */
export function distanceM(
  a: Pick<PointGps, "lat" | "lon">,
  b: Pick<PointGps, "lat" | "lon">
): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * RAYON_TERRE_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Un point lisible : coordonnées possibles, précision et heure positives. */
export function pointValide(point: PointGps): boolean {
  return (
    Number.isFinite(point.t) &&
    point.t > 0 &&
    Number.isFinite(point.lat) &&
    Math.abs(point.lat) <= 90 &&
    Number.isFinite(point.lon) &&
    Math.abs(point.lon) <= 180 &&
    Number.isFinite(point.precision) &&
    point.precision >= 0 &&
    (point.altitude === null || Number.isFinite(point.altitude))
  );
}

/** Le GPS est-il assez précis pour partir ? */
export function etatGps(precision: number | null): "attente" | "faible" | "pret" {
  if (precision === null) return "attente";
  return precision <= PRECISION_MAX_M ? "pret" : "faible";
}

export function nouvelleCourse(
  id: string,
  maintenant: number,
  numero: number | null,
  objectif: ObjectifCourse | null
): CourseEnCours {
  return {
    id,
    numero,
    objectif,
    debut: maintenant,
    troncons: [{ raccord: "depart", points: [] }],
    pauseDepuis: null,
    pauses: 0,
    vuLe: maintenant,
  };
}

function dernierPoint(course: CourseEnCours): PointGps | undefined {
  for (let i = course.troncons.length - 1; i >= 0; i -= 1) {
    const points = course.troncons[i]?.points ?? [];
    const dernier = points[points.length - 1];
    if (dernier !== undefined) return dernier;
  }
  return undefined;
}

function avecNouveauTroncon(course: CourseEnCours, raccord: Raccord): CourseEnCours {
  const dernier = course.troncons[course.troncons.length - 1];
  // Un tronçon encore vide prend simplement le nouveau raccord : la coupure
  // l'emporte, sauf sur une pause (ce qui a été marché en pause ne compte
  // jamais, ni en distance ni en durée de déplacement).
  if (dernier !== undefined && dernier.points.length === 0) {
    const garde: Raccord =
      dernier.raccord === "pause"
        ? "pause"
        : dernier.raccord === "coupure" || raccord === "coupure"
          ? "coupure"
          : raccord;
    return {
      ...course,
      troncons: [
        ...course.troncons.slice(0, -1),
        { raccord: dernier.raccord === "depart" ? "depart" : garde, points: [] },
      ],
    };
  }
  return { ...course, troncons: [...course.troncons, { raccord, points: [] }] };
}

/**
 * Ajoute un point du GPS, s'il le mérite. Pendant une pause, rien n'est gardé.
 * Un point arrivé après un long silence ouvre un tronçon « coupure ».
 */
export function ajouterPoint(course: CourseEnCours, point: PointGps): CourseEnCours {
  if (course.pauseDepuis !== null || !pointValide(point)) return course;
  // Toute lecture prouve que le GPS vit, même imprécise ou écartée.
  const silence = point.t - course.vuLe;
  let vu: CourseEnCours = { ...course, vuLe: Math.max(course.vuLe, point.t) };
  if (silence >= COUPURE_MS && (vu.troncons[vu.troncons.length - 1]?.points.length ?? 0) > 0) {
    vu = avecNouveauTroncon(vu, "coupure");
  }
  if (point.precision > PRECISION_MAX_M) return vu;
  const dernier = dernierPoint(vu);
  if (dernier === undefined) return remplacerDernierTroncon(vu, [point]);
  const ecart = point.t - dernier.t;
  if (ecart <= 0) return vu;
  const pas = distanceM(dernier, point);
  const troncon = vu.troncons[vu.troncons.length - 1];
  const ouvert = troncon !== undefined && troncon.points.length > 0;
  // Après une pause, le joueur a pu marcher : le premier point n'est pas un saut.
  const apresPause = !ouvert && troncon?.raccord === "pause";
  if (!apresPause && pas / (ecart / 1000) > VITESSE_MAX_MS) return vu;
  const seuil = Math.min(PAS_MAX_M, Math.max(PAS_MIN_M, point.precision, dernier.precision));
  if (ouvert && pas < seuil) return vu;
  return remplacerDernierTroncon(vu, [...(troncon?.points ?? []), point]);
}

function remplacerDernierTroncon(
  course: CourseEnCours,
  points: readonly PointGps[]
): CourseEnCours {
  const dernier = course.troncons[course.troncons.length - 1] ?? {
    raccord: "depart" as const,
    points: [],
  };
  return { ...course, troncons: [...course.troncons.slice(0, -1), { ...dernier, points }] };
}

export function mettreEnPause(course: CourseEnCours, maintenant: number): CourseEnCours {
  if (course.pauseDepuis !== null) return course;
  return { ...course, pauseDepuis: maintenant, vuLe: maintenant };
}

export function reprendre(course: CourseEnCours, maintenant: number): CourseEnCours {
  if (course.pauseDepuis === null) return course;
  const pause = Math.max(0, maintenant - course.pauseDepuis);
  return avecNouveauTroncon(
    { ...course, pauseDepuis: null, pauses: course.pauses + pause, vuLe: maintenant },
    "pause"
  );
}

/**
 * Au retour sur la page (téléphone déverrouillé) : si elle est restée cachée
 * trop longtemps, le prochain point ouvrira un tronçon « coupure ».
 */
export function noterRetour(course: CourseEnCours, maintenant: number): CourseEnCours {
  if (course.pauseDepuis !== null) return { ...course, vuLe: maintenant };
  if (maintenant - course.vuLe < COUPURE_MS) return { ...course, vuLe: maintenant };
  return { ...avecNouveauTroncon(course, "coupure"), vuLe: maintenant };
}

/** La durée du chrono : depuis le départ, sans les pauses (millisecondes). */
export function dureeChronoMs(course: CourseEnCours, maintenant: number): number {
  const pauseEnCours =
    course.pauseDepuis === null ? 0 : Math.max(0, maintenant - course.pauseDepuis);
  return Math.max(0, maintenant - course.debut - course.pauses - pauseEnCours);
}

export type Mesures = {
  /** Distance totale, estimée comprise (mètres). */
  distanceM: number;
  /** La part comptée en ligne droite à travers les coupures (mètres). */
  estimeeM: number;
  /** Temps passé sans GPS (millisecondes). */
  sansGpsMs: number;
  /** Temps en mouvement : ni pause ni arrêt (millisecondes). */
  deplacementMs: number;
  /** Dénivelé positif (mètres), ou `null` si l'iPhone ne donne pas l'altitude. */
  deniveleM: number | null;
};

/** Ce que mesure une course, d'après ses tronçons. */
export function mesurer(course: Pick<CourseEnCours, "troncons">): Mesures {
  let distance = 0;
  let estimee = 0;
  let sansGps = 0;
  let deplacement = 0;
  let precedent: PointGps | undefined;
  for (const troncon of course.troncons) {
    const premier = troncon.points[0];
    if (premier !== undefined && precedent !== undefined && troncon.raccord === "coupure") {
      const pas = distanceM(precedent, premier);
      distance += pas;
      estimee += pas;
      const ecart = Math.max(0, premier.t - precedent.t);
      sansGps += ecart;
      // Il courait : le temps de la coupure compte en déplacement, s'il a avancé.
      if (ecart > 0 && pas / (ecart / 1000) >= VITESSE_ARRET_MS) deplacement += ecart;
    }
    for (let i = 1; i < troncon.points.length; i += 1) {
      const a = troncon.points[i - 1];
      const b = troncon.points[i];
      if (a === undefined || b === undefined) continue;
      const pas = distanceM(a, b);
      const ecart = Math.max(0, b.t - a.t);
      distance += pas;
      if (ecart > 0 && pas / (ecart / 1000) >= VITESSE_ARRET_MS) deplacement += ecart;
    }
    const dernier = troncon.points[troncon.points.length - 1];
    if (dernier !== undefined) precedent = dernier;
  }
  return {
    distanceM: distance,
    estimeeM: estimee,
    sansGpsMs: sansGps,
    deplacementMs: deplacement,
    deniveleM: denivelePositif(course.troncons.flatMap((troncon) => troncon.points)),
  };
}

/** Le dénivelé positif, sur l'altitude lissée (moyenne de cinq points), avec un seuil de 3 m. */
export function denivelePositif(points: readonly PointGps[]): number | null {
  const altitudes = points.flatMap((point) =>
    point.altitude === null ? [] : [point.altitude]
  );
  if (altitudes.length < 2) return null;
  const lissees = altitudes.map((_, i) => {
    const fenetre = altitudes.slice(Math.max(0, i - 2), i + 3);
    return fenetre.reduce((total, valeur) => total + valeur, 0) / fenetre.length;
  });
  let gain = 0;
  let reference = lissees[0] ?? 0;
  for (const altitude of lissees) {
    if (altitude - reference >= SEUIL_DENIVELE_M) {
      gain += altitude - reference;
      reference = altitude;
    } else if (reference - altitude >= SEUIL_DENIVELE_M) {
      reference = altitude;
    }
  }
  return Math.round(gain);
}

/** L'allure du moment (secondes par km) sur les 30 dernières secondes, ou `null`. */
export function allureDuMoment(course: CourseEnCours): number | null {
  if (course.pauseDepuis !== null) return null;
  const points = course.troncons[course.troncons.length - 1]?.points ?? [];
  const dernier = points[points.length - 1];
  if (dernier === undefined) return null;
  let distance = 0;
  let debut = dernier.t;
  for (let i = points.length - 1; i > 0; i -= 1) {
    const b = points[i];
    const a = points[i - 1];
    if (a === undefined || b === undefined || dernier.t - a.t > FENETRE_ALLURE_MS) break;
    distance += distanceM(a, b);
    debut = a.t;
  }
  if (distance < 20 || dernier.t <= debut) return null;
  return allureSecondesParKm(distance, dernier.t - debut);
}

/** Une allure en secondes par km, ou `null` sans distance. */
export function allureSecondesParKm(distance: number, dureeMs: number): number | null {
  if (distance <= 0 || dureeMs <= 0) return null;
  return dureeMs / 1000 / (distance / 1000);
}

/** « 4:37 » ; « -:-- » sans allure (au-delà d'une heure au km, ce n'est plus une allure). */
export function formaterAllure(secondesParKm: number | null): string {
  if (secondesParKm === null || !Number.isFinite(secondesParKm) || secondesParKm >= 3600)
    return "-:--";
  const total = Math.round(secondesParKm);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** « 00:12:05 » pendant la course ; « 1:11:27 » ou « 12:05 » au bilan. */
export function formaterDuree(ms: number, complet = false): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const heures = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secondes = total % 60;
  const deux = (n: number) => String(n).padStart(2, "0");
  if (complet) return `${deux(heures)}:${deux(minutes)}:${deux(secondes)}`;
  return heures > 0
    ? `${heures}:${deux(minutes)}:${deux(secondes)}`
    : `${minutes}:${deux(secondes)}`;
}

export type MomentJournee = "matin" | "midi" | "apresMidi" | "soir";

/** Le moment de la journée, à l'heure de Paris, pour nommer la course. */
export function momentDeLaJournee(t: number): MomentJournee {
  const heure = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: "Europe/Paris",
    })
      .formatToParts(t)
      .find((partie) => partie.type === "hour")?.value ?? "0"
  );
  if (heure >= 5 && heure < 11) return "matin";
  if (heure >= 11 && heure < 14) return "midi";
  if (heure >= 14 && heure < 18) return "apresMidi";
  return "soir";
}

/**
 * L'objectif du footing est-il atteint ? La distance, et le temps de
 * déplacement au plus celui de l'objectif (sauf la récupération, n° 100 :
 * jamais trop lent). Une course surtout estimée (GPS coupé plus d'un quart de
 * la distance) ne valide rien : il faut des données précises.
 */
export function objectifAtteint(
  numero: number | null,
  objectif: ObjectifCourse | null,
  mesures: Pick<Mesures, "distanceM" | "estimeeM" | "deplacementMs">
): boolean {
  if (objectif === null || mesures.distanceM <= 0) return false;
  if (mesures.estimeeM / mesures.distanceM > PART_ESTIMEE_MAX) return false;
  // 20 m de tolérance : le GPS arrondit, le joueur ne refait pas un tour pour si peu.
  if (mesures.distanceM < objectif.km * 1000 - 20) return false;
  if (numero === NUMERO_RECUPERATION) return true;
  return mesures.deplacementMs <= objectif.minutes * 60_000;
}

/** Le tracé, allégé pour être gardé : au plus `max` points par course. */
export function alleger(
  troncons: readonly Troncon[],
  max = 1500
): { raccord: Raccord; points: [number, number][] }[] {
  const total = troncons.reduce((somme, troncon) => somme + troncon.points.length, 0);
  const pas = Math.max(1, Math.ceil(total / max));
  return troncons
    .filter((troncon) => troncon.points.length > 0)
    .map((troncon) => ({
      raccord: troncon.raccord,
      points: troncon.points
        .filter((_, i) => i % pas === 0 || i === troncon.points.length - 1)
        .map((point): [number, number] => [arrondir(point.lat), arrondir(point.lon)]),
    }));
}

/** Six décimales : à peu près 10 cm, bien plus fin que le GPS. */
function arrondir(valeur: number): number {
  return Math.round(valeur * 1e6) / 1e6;
}
