/**
 * Les chiffres du « Protocole de montée en niveau » (D79), recopiés du
 * document remis par Nassim (§02 à §08, annexes A et C). Aucun calcul ici :
 * les calculs vivent dans `calculs.ts` et `generateur.ts`, testés.
 */

import type { AxeQuete, DefiBonus, RangQuete, SectionCle, TestEntree } from "./types";

export const PALIER_MIN = 1;
export const PALIER_MAX = 10;

/** §03 — le coefficient de chaque palier (P1 à P10). */
export const COEFFICIENTS = [1.0, 1.3, 1.6, 1.9, 2.2, 2.6, 2.9, 3.3, 3.6, 4.0] as const;

/** §02 — les quêtes à valider pour passer du palier p au palier p + 1 (p = 1 à 9). */
export const QUETES_POUR_MONTER = [10, 10, 10, 10, 14, 14, 14, 18, 18] as const;

/** §02 — les paliers de chaque rang. */
export const PALIERS_DU_RANG: Record<RangQuete, readonly number[]> = {
  E: [1, 2],
  D: [3, 4],
  C: [5, 6],
  B: [7],
  A: [8, 9],
  S: [10],
};

/**
 * §03 — séries par exercice et repos entre séries (secondes), selon le rang.
 * D130 : trois séries au plus (le rang S en comptait quatre) : la quête ne doit
 * pas épuiser le joueur.
 */
export const SERIES_PAR_RANG: Record<RangQuete, number> = { E: 2, D: 2, C: 3, B: 3, A: 3, S: 3 };
export const REPOS_PAR_RANG: Record<RangQuete, number> = {
  E: 60,
  D: 60,
  C: 60,
  B: 45,
  A: 45,
  S: 40,
};
/** §03 — pliométrie et vivacité (sections VIII et IX) : repos longs, toujours. */
export const REPOS_EXPLOSIF = 120;
export const SECTIONS_EXPLOSIVES: readonly SectionCle[] = ["VIII", "IX"];

/**
 * D130 — durée d'une quête sans footing, en minutes, selon le rang (trois
 * exercices au plus). Un jour de footing, la durée est celle de la course.
 */
export const DUREE_PAR_RANG: Record<RangQuete, readonly [number, number]> = {
  E: [10, 12],
  D: [12, 15],
  C: [15, 18],
  B: [15, 20],
  A: [18, 22],
  S: [20, 25],
};

/** Le plus grand numéro d'exercice que la base accepte (migration 0032). */
export const NUMERO_MAX_QUETE = 120;

/** D130 (demande de Nassim, 17 décembre) : trois exercices au plus par quête. */
export const EXERCICES_MAX = 3;

/** §06 — le bonus de série : à partir de N jours consécutifs, × bonus. */
export const BONUS_DE_SERIE: readonly { jours: number; bonus: number }[] = [
  { jours: 100, bonus: 2.5 },
  { jours: 30, bonus: 2.0 },
  { jours: 14, bonus: 1.5 },
  { jours: 7, bonus: 1.25 },
  { jours: 3, bonus: 1.1 },
  { jours: 1, bonus: 1.0 },
];

/** §06 — les titres, gagnés à la meilleure série et jamais retirés. */
export const TITRES: readonly { jours: number; cle: "constant" | "discipline" | "inebranlable" | "centenaire" }[] =
  [
    { jours: 7, cle: "constant" },
    { jours: 14, cle: "discipline" },
    { jours: 30, cle: "inebranlable" },
    { jours: 100, cle: "centenaire" },
  ];
export type TitreQuete = (typeof TITRES)[number]["cle"];

/** §06 — à 30 jours de série, palier offert si la barre est à moitié remplie. */
export const SERIE_PALIER_OFFERT = 30;
/** §06 — à 14 jours de série, un exercice du rang supérieur entre dans la quête. */
export const SERIE_DEBLOCAGE = 14;

/** §06 — les quêtes bonus et leur XP (ajoutée telle quelle, sans multiplicateur). */
export const XP_DEFIS: Record<DefiBonus, number> = {
  centurion: 150,
  mur: 100,
  pied_faible: 120,
  sans_faille: 250,
};

/** §06 — zone de pénalité. */
export const ALLEGEMENT_MANQUE_1 = 0.8;
export const ALLEGEMENT_MANQUE_2 = 0.5;
/** Annexe A : une semaine allégée toutes les quatre, à 60 % du volume, sans sortie intense. */
export const ALLEGEMENT_SEMAINE = 0.6;
export const SEMAINES_PAR_CYCLE = 4;
export const JOURS_GEL = 3;

/** §06 — un jour de repos déclaré par semaine, posé jusqu'à 7 jours à l'avance. */
export const REPOS_PAR_SEMAINE = 1;
export const REPOS_A_L_AVANCE = 7;

/** §04 et annexe C — l'axe le plus faible est imposé s'il est 20 % sous la moyenne. */
export const ECART_AXE_FAIBLE = 0.2;

/** Annexe B — les trois exercices de prévention, disponibles dès le rang E. */
export const NUMERO_COPENHAGUE = 30;
export const NUMERO_NORDIC = 53;
export const NUMERO_EQUILIBRE = 62;
/** §04 : l'équilibre yeux fermés, imposé quand l'agilité est l'axe faible. */
export const NUMERO_EQUILIBRE_YEUX_FERMES = 63;
export const EXERCICES_PREVENTION: readonly number[] = [
  NUMERO_COPENHAGUE,
  NUMERO_NORDIC,
  NUMERO_EQUILIBRE,
];
/** Annexe B, refondu par D130 — le Nordic le lundi ; la Copenhague le samedi. */
export const JOURS_NORDIC: readonly number[] = [1];
/**
 * Les footings (D130) : une distance dans un temps. Les sorties de terrain
 * (sprints, côtes, navettes, fractionnés) sont retirées : tout se fait depuis
 * la maison. Endurance au mardi des rangs E et D ; à partir du rang C, le mardi
 * alterne tempo et endurance (le tempo seul aux rangs A et S). Le jeudi est un
 * footing de récupération, le dimanche aussi, facultatif.
 */
export const NUMERO_FOOTING = 93;
export const NUMERO_FOOTING_TEMPO = 94;
export const NUMERO_FOOTING_RECUP = 100;
export const COURSE_DU_MARDI: Record<RangQuete, readonly number[]> = {
  E: [NUMERO_FOOTING],
  D: [NUMERO_FOOTING],
  C: [NUMERO_FOOTING_TEMPO, NUMERO_FOOTING],
  B: [NUMERO_FOOTING_TEMPO, NUMERO_FOOTING],
  A: [NUMERO_FOOTING_TEMPO],
  S: [NUMERO_FOOTING_TEMPO],
};

/** D130 : la section du ballon à la maison (n° 101 à 110). */
export const SECTION_BALLON = "XII" as const;

/**
 * §07, refondu par D130 — la semaine type d'un joueur qui a match le week-end
 * (1 = lundi), trois exercices au plus :
 * - `renforcement` : les groupes de sections où puise chaque exercice de
 *   renforcement, dans l'ordre (un exercice par groupe) ;
 * - `prevention` : un exercice de prévention (Nordic ou Copenhague) en plus ;
 * - `course` : le footing du jour ;
 * - `ballon` : un exercice de la section XII.
 */
export type JourType = {
  cle: "bas" | "cardio" | "haut" | "mobilite" | "explosif" | "match" | "repos";
  renforcement: readonly (readonly SectionCle[])[];
  prevention: boolean;
  course: "mardi" | "recup" | null;
  ballon: boolean;
};
export const SEMAINE_TYPE: Record<number, JourType> = {
  1: { cle: "bas", renforcement: [["IV", "V", "VI"]], prevention: true, course: null, ballon: true },
  2: { cle: "cardio", renforcement: [], prevention: false, course: "mardi", ballon: true },
  3: { cle: "haut", renforcement: [["I"], ["II", "III"]], prevention: false, course: null, ballon: true },
  4: { cle: "mobilite", renforcement: [["X"]], prevention: false, course: "recup", ballon: true },
  5: { cle: "explosif", renforcement: [["VIII", "IX"]], prevention: false, course: null, ballon: true },
  6: { cle: "match", renforcement: [], prevention: true, course: null, ballon: false },
  7: { cle: "repos", renforcement: [], prevention: false, course: "recup", ballon: false },
};

/** §08 — les six tests d'entrée : les bornes basses des paliers 3, 5, 7 et 9. */
export const PLACEMENT: Record<TestEntree, readonly [number, number, number, number]> = {
  pompes: [12, 21, 31, 43],
  squats: [20, 33, 46, 61],
  gainage: [30, 51, 76, 111],
  saut: [150, 176, 201, 231],
  navette: [8, 11, 14, 17],
  course: [1900, 2301, 2701, 3101],
};

/** Les bornes de saisie des tests (les mêmes que la base, migration 0013). */
export const BORNES_TESTS: Record<TestEntree, readonly [number, number]> = {
  pompes: [0, 200],
  squats: [0, 500],
  gainage: [0, 900],
  saut: [0, 400],
  navette: [0, 60],
  course: [0, 6000],
};

/** §04 — les sections qui nourrissent chaque axe (pour le guide). */
export const SECTIONS_DE_L_AXE: Record<AxeQuete, readonly SectionCle[]> = {
  FOR: ["I", "II", "III", "IV", "V", "VI"],
  EXP: ["VIII", "V"],
  END: ["XI", "III"],
  VIT: ["IX", "XI", "XII"],
  AGI: ["IX", "VII", "XII"],
  MOB: ["X", "VII"],
};
