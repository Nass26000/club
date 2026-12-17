/**
 * Les types du module XI Quête (D79) : le protocole de montée en niveau, un
 * travail physique sans matériel que le joueur fait chez lui.
 *
 * Ce que le joueur a fait reste À LUI SEUL (réponse de Nassim, 2 décembre
 * 2026) : le staff ne voit que les exercices et le guide.
 */

export const RANGS_QUETE = ["E", "D", "C", "B", "A", "S"] as const;
export type RangQuete = (typeof RANGS_QUETE)[number];

/** Les six axes de travail. Ce sont des volumes de travail faits, jamais des mesures. */
export const AXES_QUETE = ["FOR", "EXP", "END", "VIT", "AGI", "MOB"] as const;
export type AxeQuete = (typeof AXES_QUETE)[number];

export const SECTIONS_CLES = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
] as const;
export type SectionCle = (typeof SECTIONS_CLES)[number];

export const UNITES_QUETE = [
  "rep",
  "rep_cote",
  "sec",
  "sec_cote",
  "minutes",
  "lignes",
  "montees",
  "navettes",
  "sprints",
  "series",
  /** D130 : un footing « X km en Y minutes » (l'allure en découle). */
  "km_temps",
] as const;
export type UniteQuete = (typeof UNITES_QUETE)[number];

/**
 * Le volume d'une série à un palier : un nombre, « séries × répétitions » (n° 95),
 * ou une distance à courir dans un temps donné (footings, D130).
 */
export type VolumeQuete =
  | number
  | { series: number; repetitions: number }
  | { km: number; minutes: number };

export type SectionQuete = {
  cle: SectionCle;
  titre: string;
  accroche: string;
  premier: number;
  dernier: number;
};

export type ExerciceQuete = {
  numero: number;
  nom: string;
  section: SectionCle;
  /** Rang à partir duquel le générateur le propose. */
  rang: RangQuete;
  /**
   * D130 : demande un terrain (sprints, navettes, côtes…). Plus jamais proposé ni
   * montré ; gardé pour que les journées déjà validées gardent leur XP et leurs axes.
   */
  retire?: true;
  xp: number;
  unite: UniteQuete;
  /** Les dix paliers, P1 à P10, tels que le document les donne. */
  echelle: readonly VolumeQuete[];
  axes: Partial<Record<AxeQuete, number>>;
  execution: string;
  pourquoi: string;
  debutant: string;
  intermediaire: string;
  expert: string;
  eviter: string;
};

/** Les trois blocs de la quête (D130), toujours dans cet ordre. */
export const BLOCS_QUETE = ["renforcement", "course", "ballon"] as const;
export type BlocQuete = (typeof BLOCS_QUETE)[number];

export const STATUTS_JOURNEE = ["validee", "repos"] as const;
export type StatutJournee = (typeof STATUTS_JOURNEE)[number];

export const DEFIS_BONUS = ["centurion", "mur", "pied_faible", "sans_faille"] as const;
export type DefiBonus = (typeof DEFIS_BONUS)[number];

/** Une journée enregistrée (table `quete_journees`). */
export type JourneeQuete = {
  id: string;
  /** AAAA-MM-JJ, jour de Paris. */
  jour: string;
  statut: StatutJournee;
  /** Les numéros des exercices faits. */
  exercices: readonly number[];
  defis: readonly DefiBonus[];
};

/** Les six tests d'entrée (table `quete_tests`). Valeurs déclarées par le joueur. */
export const TESTS_ENTREE = [
  "pompes",
  "squats",
  "gainage",
  "saut",
  "navette",
  "course",
] as const;
export type TestEntree = (typeof TESTS_ENTREE)[number];

export type ResultatsTests = Record<TestEntree, number>;

export type TestQuete = { id: string; jour: string; resultats: ResultatsTests };

export type ProfilQuete = {
  palierDepart: number;
  commenceLe: string;
  /** Apparaître nommé dans le classement (D80) ; absent tant que la 0014 n'est pas jouée. */
  visibleClassement?: boolean;
};

/** Ce que l'écran reçoit, de la base ou de la maquette. */
export type DonneesQuete = {
  profil: ProfilQuete | null;
  journees: readonly JourneeQuete[];
  tests: readonly TestQuete[];
};

export type PenaliteQuete = null | "manque_1" | "manque_2" | "gel" | "reprise";
