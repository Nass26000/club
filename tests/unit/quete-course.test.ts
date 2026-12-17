import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  ajouterPoint,
  allureDuMoment,
  type CourseEnCours,
  denivelePositif,
  distanceM,
  dureeChronoMs,
  etatGps,
  formaterAllure,
  formaterDuree,
  mesurer,
  mettreEnPause,
  momentDeLaJournee,
  noterRetour,
  nouvelleCourse,
  objectifAtteint,
  type PointGps,
  reprendre,
} from "@/lib/quete/course/calculs";
import {
  analyserCourses,
  bilanDe,
  cleCourses,
  enregistrer,
  footingReussi,
  nettoyerCoursesAutresClubs,
  purgerCoursesTelephone,
  supprimerCourse,
} from "@/lib/quete/course/telephone";

/**
 * La course à pied suivie au GPS (D131) : les calculs, sur des trajets fictifs
 * fabriqués ici (aucune vraie position).
 */

const ID = "7d3f0b1e-2a4c-4e8f-9b6d-1c2e3f4a5b6c";
const DEPART = Date.parse("2026-12-17T11:30:00Z"); // 12 h 30 à Paris
const LAT0 = 48.85;
const LON0 = 2.25;
/** Un mètre vers le nord, en degrés de latitude. */
const M_LAT = 1 / 111_195;

/** Un bruit fixe de ±2 m (jamais aléatoire : le test rejoue la même course). */
function bruit(i: number): number {
  return Math.sin(i * 12.9898) * 2;
}

function point(seconde: number, nord: number, options: Partial<PointGps> = {}): PointGps {
  return {
    t: DEPART + seconde * 1000,
    lat: LAT0 + (nord + bruit(seconde)) * M_LAT,
    lon: LON0,
    precision: 6,
    altitude: null,
    ...options,
  };
}

/** Une course droite vers le nord, un point par seconde, à `vitesse` m/s. */
function courir(
  course: CourseEnCours,
  de: number,
  a: number,
  vitesse: number,
  depuis = 0
): CourseEnCours {
  let c = course;
  for (let s = de; s <= a; s += 1) c = ajouterPoint(c, point(s, depuis + (s - de) * vitesse));
  return c;
}

describe("la course à pied au GPS (D131)", () => {
  it("mesure 4 km droit à 6:00/km, malgré le bruit du GPS", () => {
    const vitesse = 1000 / 360; // 6:00/km
    const course = courir(
      nouvelleCourse(ID, DEPART, 93, { km: 4, minutes: 25 }),
      0,
      1440,
      vitesse
    );
    const mesures = mesurer(course);
    expect(mesures.distanceM).toBeGreaterThan(3980);
    expect(mesures.distanceM).toBeLessThan(4060);
    expect(mesures.estimeeM).toBe(0);
    expect(Math.abs(mesures.deplacementMs - 1_440_000)).toBeLessThan(5000);
    expect(formaterAllure(mesures.deplacementMs / 1000 / (mesures.distanceM / 1000))).toMatch(
      /^(5:5\d|6:0\d)$/u
    );
    expect(objectifAtteint(93, { km: 4, minutes: 25 }, mesures)).toBe(true);
    // Trop lent pour 4 km en 23 min ; la récupération ne regarde que la distance.
    expect(objectifAtteint(93, { km: 4, minutes: 23 }, mesures)).toBe(false);
    expect(objectifAtteint(100, { km: 4, minutes: 23 }, mesures)).toBe(true);
    expect(objectifAtteint(93, { km: 5, minutes: 40 }, mesures)).toBe(false);
  });

  it("écarte les points imprécis et les sauts impossibles", () => {
    let course = courir(nouvelleCourse(ID, DEPART, null, null), 0, 100, 3);
    const avant = mesurer(course).distanceM;
    course = ajouterPoint(course, point(101, 2000)); // 1,7 km en une seconde
    course = ajouterPoint(course, point(102, 306, { precision: 80 })); // GPS faible
    expect(mesurer(course).distanceM).toBeCloseTo(avant, 5);
    course = ajouterPoint(course, point(103, 309));
    expect(mesurer(course).distanceM).toBeGreaterThan(avant);
  });

  it("ne compte pas le tremblement à l'arrêt, ni ce temps en déplacement", () => {
    let course = courir(nouvelleCourse(ID, DEPART, null, null), 0, 300, 3);
    const distanceAvant = mesurer(course).distanceM;
    const deplacementAvant = mesurer(course).deplacementMs;
    // Deux minutes sur place : le GPS danse de ±2 m autour du même point.
    for (let s = 301; s <= 420; s += 1) course = ajouterPoint(course, point(s, 900));
    const apres = mesurer(course);
    expect(apres.distanceM - distanceAvant).toBeLessThan(15);
    expect(apres.deplacementMs - deplacementAvant).toBeLessThan(15_000);
  });

  it("une pause : le chrono s'arrête, la distance faite en pause ne compte pas", () => {
    let course = courir(nouvelleCourse(ID, DEPART, null, null), 0, 200, 3);
    course = mettreEnPause(course, DEPART + 200_000);
    course = ajouterPoint(course, point(250, 900)); // ignoré : en pause
    course = reprendre(course, DEPART + 260_000);
    course = courir(course, 261, 400, 3, 1500);
    const mesures = mesurer(course);
    expect(course.troncons.map((t) => t.raccord)).toEqual(["depart", "pause"]);
    expect(mesures.estimeeM).toBe(0);
    // 600 m avant, 420 m après ; le saut de 900 m pendant la pause n'est pas compté.
    expect(mesures.distanceM).toBeGreaterThan(990);
    expect(mesures.distanceM).toBeLessThan(1060);
    expect(dureeChronoMs(course, DEPART + 400_000)).toBe(340_000);
  });

  it("une coupure (téléphone verrouillé) : la ligne droite est comptée, et dite estimée", () => {
    let course = courir(nouvelleCourse(ID, DEPART, 93, { km: 1, minutes: 10 }), 0, 100, 3);
    course = noterRetour(course, DEPART + 220_000); // la page revient après deux minutes
    course = courir(course, 220, 300, 3, 660);
    const mesures = mesurer(course);
    expect(course.troncons.map((t) => t.raccord)).toEqual(["depart", "coupure"]);
    expect(mesures.estimeeM).toBeGreaterThan(340);
    expect(mesures.estimeeM).toBeLessThan(380);
    expect(mesures.sansGpsMs).toBeGreaterThanOrEqual(118_000);
    expect(mesures.sansGpsMs).toBeLessThanOrEqual(124_000);
    // Plus d'un quart estimé : l'objectif n'est pas validé, il faut des données précises.
    expect(objectifAtteint(93, { km: 0.5, minutes: 10 }, mesures)).toBe(false);
  });

  it("un long silence du GPS ouvre aussi une coupure, sans retour de la page", () => {
    let course = courir(nouvelleCourse(ID, DEPART, null, null), 0, 50, 3);
    course = courir(course, 100, 120, 3, 300);
    expect(course.troncons.map((t) => t.raccord)).toEqual(["depart", "coupure"]);
  });

  it("dénivelé positif sur l'altitude lissée, seuil de 3 m ; rien sans altitude", () => {
    const montee = Array.from({ length: 60 }, (_, i) =>
      point(i, i * 3, { altitude: 30 + i * 0.5 + bruit(i) * 0.5 })
    );
    const descente = Array.from({ length: 60 }, (_, i) =>
      point(60 + i, 180 + i * 3, { altitude: 60 - i * 0.5 })
    );
    const gain = denivelePositif([...montee, ...descente]);
    expect(gain).toBeGreaterThan(25);
    expect(gain).toBeLessThan(33);
    // Une altitude qui tremble de ±1 m sur le plat ne fait pas de dénivelé.
    expect(
      denivelePositif(
        Array.from({ length: 50 }, (_, i) => point(i, i, { altitude: 50 + bruit(i) * 0.5 }))
      )
    ).toBe(0);
    expect(denivelePositif([point(0, 0), point(1, 3)])).toBeNull();
  });

  it("l'allure du moment, sur les 30 dernières secondes ; les formats", () => {
    const course = courir(nouvelleCourse(ID, DEPART, null, null), 0, 120, 1000 / 300);
    expect(formaterAllure(allureDuMoment(course))).toMatch(/^(4:5\d|5:0\d)$/u);
    expect(allureDuMoment(nouvelleCourse(ID, DEPART, null, null))).toBeNull();
    expect(formaterAllure(null)).toBe("-:--");
    expect(formaterAllure(277)).toBe("4:37");
    expect(formaterDuree(4_287_000)).toBe("1:11:27");
    expect(formaterDuree(725_000)).toBe("12:05");
    expect(formaterDuree(725_000, true)).toBe("00:12:05");
    expect(etatGps(null)).toBe("attente");
    expect(etatGps(40)).toBe("faible");
    expect(etatGps(8)).toBe("pret");
    expect(momentDeLaJournee(DEPART)).toBe("midi");
    expect(momentDeLaJournee(Date.parse("2026-12-17T06:00:00Z"))).toBe("matin");
    expect(momentDeLaJournee(Date.parse("2026-12-17T19:00:00Z"))).toBe("soir");
  });

  it("la distance entre deux points connus (Paris – Lyon, environ 391,5 km à vol d'oiseau)", () => {
    expect(
      distanceM({ lat: 48.8566, lon: 2.3522 }, { lat: 45.764, lon: 4.8357 }) / 1000
    ).toBeCloseTo(391.5, 0);
  });
});

describe("pause puis téléphone verrouillé (D131)", () => {
  it("ce qui a été marché en pause ne devient jamais une distance estimée", () => {
    let course = courir(nouvelleCourse(ID, DEPART, 93, { km: 4, minutes: 25 }), 0, 60, 3);
    course = mettreEnPause(course, DEPART + 61_000);
    course = reprendre(course, DEPART + 120_000);
    // Le joueur verrouille aussitôt : retour 40 s plus tard, sans un seul point.
    course = noterRetour(course, DEPART + 160_000);
    expect(course.troncons[course.troncons.length - 1]?.raccord).toBe("pause");
  });
});

describe("les courses gardées dans le téléphone (D131)", () => {
  const AUJOURDHUI = "2026-12-17";
  const maintenant = DEPART + 1_500_000;

  function bilan() {
    const course = courir(
      nouvelleCourse(ID, DEPART, 93, { km: 4, minutes: 25 }),
      0,
      1440,
      1000 / 360
    );
    return { course, bilan: bilanDe(course, DEPART + 1_441_000, AUJOURDHUI) };
  }

  it("une clé par compte et par club", () => {
    expect(cleCourses("a", "b")).toBe("clubxi.course.v1.a.b");
  });

  it("enregistre le bilan avec un tracé allégé, et coche le footing réussi du jour", () => {
    const { bilan: b } = bilan();
    expect(b.atteint).toBe(true);
    expect(b.trace.flatMap((t) => t.points).length).toBeLessThanOrEqual(1502);
    const donnees = enregistrer({ enCours: null, enAttente: null, courses: [] }, b);
    expect(footingReussi(donnees, AUJOURDHUI, 93)).toBe(true);
    expect(footingReussi(donnees, AUJOURDHUI, 94)).toBe(false);
    expect(footingReussi(donnees, "2026-12-18", 93)).toBe(false);
    // Enregistrer deux fois la même course n'en fait pas deux.
    expect(enregistrer(donnees, b).courses).toHaveLength(1);
    expect(supprimerCourse(donnees, b.id).courses).toHaveLength(0);
  });

  it("relit ce qu'il a écrit, course en cours comprise", () => {
    const { course, bilan: b } = bilan();
    const brut = JSON.stringify({ enCours: course, enAttente: b, courses: [b] });
    const relu = analyserCourses(brut, AUJOURDHUI, maintenant);
    expect(relu.courses).toHaveLength(1);
    expect(relu.enAttente?.id).toBe(b.id);
    expect(relu.courses[0]?.distanceM).toBe(b.distanceM);
    expect(relu.enCours?.troncons[0]?.points.length).toBe(course.troncons[0]?.points.length);
  });

  it("ignore ce qui est abîmé, et retire ce qui a plus de 12 mois", () => {
    const { bilan: b } = bilan();
    const vieille = { ...b, id: "0e9f8a7b-6c5d-4e3f-8a1b-2c3d4e5f6a7b", jour: "2025-12-01" };
    const abimee = { ...b, id: "1e9f8a7b-6c5d-4e3f-8a1b-2c3d4e5f6a7b", distanceM: -5 };
    const fausse = {
      ...b,
      id: "2e9f8a7b-6c5d-4e3f-8a1b-2c3d4e5f6a7b",
      trace: [{ raccord: "depart", points: [[200, 2]] }],
    };
    const relu = analyserCourses(
      JSON.stringify({ courses: [b, vieille, abimee, fausse, "x"] }),
      AUJOURDHUI,
      maintenant
    );
    expect(relu.courses.map((c) => c.id)).toEqual([b.id]);
    expect(analyserCourses("pas du json", AUJOURDHUI, maintenant)).toEqual({
      enCours: null,
      enAttente: null,
      courses: [],
    });
    expect(analyserCourses(null, AUJOURDHUI, maintenant)).toEqual({
      enCours: null,
      enAttente: null,
      courses: [],
    });
  });

  it("abandonne une course en cours oubliée depuis plus de 12 heures", () => {
    const { course } = bilan();
    const relu = analyserCourses(
      JSON.stringify({ enCours: course, courses: [] }),
      AUJOURDHUI,
      DEPART + 13 * 3600_000
    );
    expect(relu.enCours).toBeNull();
  });
});

describe("le ménage des courses dans le téléphone (D131, comme la Santé D122)", () => {
  const cases = new Map<string, string>();
  const stockage = {
    get length() {
      return cases.size;
    },
    key: (index: number) => [...cases.keys()][index] ?? null,
    getItem: (cle: string) => cases.get(cle) ?? null,
    setItem: (cle: string, valeur: string) => void cases.set(cle, valeur),
    removeItem: (cle: string) => void cases.delete(cle),
    clear: () => cases.clear(),
  };
  const AUJOURDHUI = "2026-12-17";
  const MAINTENANT = Date.parse("2026-12-17T15:00:00Z");

  function course(id: string, jour: string) {
    const c = courir(nouvelleCourse(id, DEPART, 93, { km: 4, minutes: 25 }), 0, 60, 3);
    return { ...bilanDe(c, DEPART + 61_000, AUJOURDHUI), jour };
  }

  beforeEach(() => {
    cases.clear();
    (globalThis as { window?: unknown }).window = {
      localStorage: stockage,
      addEventListener: () => undefined,
    };
  });
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("à l'ouverture, ce qui a plus de 12 mois quitte vraiment le téléphone, tous comptes confondus", () => {
    const recente = course("3e9f8a7b-6c5d-4e3f-8a1b-2c3d4e5f6a7b", AUJOURDHUI);
    const vieille = course("4e9f8a7b-6c5d-4e3f-8a1b-2c3d4e5f6a7b", "2025-11-01");
    const garde = cleCourses("menage-a", "club-1");
    const partie = cleCourses("menage-b", "club-1");
    cases.set(
      garde,
      JSON.stringify({ enCours: null, enAttente: null, courses: [recente, vieille] })
    );
    cases.set(partie, JSON.stringify({ enCours: null, enAttente: null, courses: [vieille] }));
    cases.set(cleCourses("menage-c", "club-1"), "pas du json");
    cases.set("clubxi.sante.v1.menage-a.club-1", "{}");
    expect(purgerCoursesTelephone(MAINTENANT)).toBe(3);
    expect(
      JSON.parse(cases.get(garde) ?? "{}").courses.map((c: { id: string }) => c.id)
    ).toEqual([recente.id]);
    expect(cases.has(partie)).toBe(false);
    expect(cases.has(cleCourses("menage-c", "club-1"))).toBe(false);
    // Le reste du téléphone n'est pas touché.
    expect(cases.get("clubxi.sante.v1.menage-a.club-1")).toBe("{}");
    // Un second passage n'a plus rien à faire.
    expect(purgerCoursesTelephone(MAINTENANT)).toBe(0);
  });

  it("au départ du club, les courses de ce compte pour ce club quittent le téléphone", () => {
    const c = JSON.stringify({
      enCours: null,
      enAttente: null,
      courses: [course("5e9f8a7b-6c5d-4e3f-8a1b-2c3d4e5f6a7b", AUJOURDHUI)],
    });
    cases.set(cleCourses("depart-a", "club-1"), c);
    cases.set(cleCourses("depart-a", "club-2"), c);
    cases.set(cleCourses("depart-b", "club-2"), c);
    expect(nettoyerCoursesAutresClubs("depart-a", ["club-1"])).toBe(1);
    expect([...cases.keys()].sort()).toEqual(
      [cleCourses("depart-a", "club-1"), cleCourses("depart-b", "club-2")].sort()
    );
    expect(nettoyerCoursesAutresClubs("depart-a", [])).toBe(1);
    expect(cases.has(cleCourses("depart-a", "club-1"))).toBe(false);
  });
});
