/**
 * Le générateur de la quête du jour (D79, refondu par D130).
 *
 * Déterministe : la même date et le même état donnent la même quête, toute la
 * journée, sur tous les téléphones (pas de hasard, un « tirage » réglé par la date).
 *
 * D130 (demande de Nassim, 17 décembre) : trois exercices au plus, tous faisables
 * depuis la maison — renforcement au poids du corps, ballon dans un petit espace,
 * footing en « X km en Y minutes ». Le jour de la semaine choisit le programme
 * (`SEMAINE_TYPE`) ; les exercices `retire` (terrain) ne sont jamais proposés.
 */

import { EXERCICES_QUETE } from "@/textes/quete-exercices";

import {
  ecartEnJours,
  exerciceQuete,
  indexRang,
  jourDeSemaine,
  rangInferieur,
  rangSuperieur,
} from "./calculs";
import {
  ALLEGEMENT_MANQUE_1,
  ALLEGEMENT_MANQUE_2,
  ALLEGEMENT_SEMAINE,
  COURSE_DU_MARDI,
  DUREE_PAR_RANG,
  EXERCICES_MAX,
  EXERCICES_PREVENTION,
  JOURS_NORDIC,
  NUMERO_COPENHAGUE,
  NUMERO_FOOTING,
  NUMERO_FOOTING_RECUP,
  NUMERO_NORDIC,
  REPOS_EXPLOSIF,
  REPOS_PAR_RANG,
  SECTION_BALLON,
  SECTIONS_DE_L_AXE,
  SECTIONS_EXPLOSIVES,
  SEMAINE_TYPE,
  SERIE_DEBLOCAGE,
  SERIES_PAR_RANG,
  type JourType,
} from "./regles";
import type {
  AxeQuete,
  BlocQuete,
  ExerciceQuete,
  PenaliteQuete,
  RangQuete,
  SectionCle,
  VolumeQuete,
} from "./types";

export type LigneQuete = {
  numero: number;
  /** Le volume d'UNE série, au palier joué, allègement compris. */
  volume: VolumeQuete;
  series: number;
  /** Repos entre les séries, en secondes (0 : une seule série). */
  reposSec: number;
};

export type BlocDeQuete = { bloc: BlocQuete; lignes: readonly LigneQuete[] };

/** La checklist de trente secondes (annexe B) : réglée sur le téléphone, jamais enregistrée. */
export type Allegements = {
  /** « Ai-je dormi correctement ? » — non : pas de détente, footing de récupération. */
  malDormi?: boolean;
  /** « Mes jambes sont-elles fraîches ? » — non : mobilité à la place des jambes, footing de récupération. */
  jambesLourdes?: boolean;
  /** « Ai-je 20 minutes devant moi ? » — non : un renforcement et le ballon, sans footing. */
  presse?: boolean;
};

export type EntreeGenerateur = {
  jour: string;
  palier: number;
  rang: RangQuete;
  serie: number;
  penalite: PenaliteQuete;
  axeFaible: AxeQuete | null;
  /** Après 7 jours d'arrêt : le joueur a accepté le palier de reprise (un cran en dessous). */
  repriseAcceptee?: boolean;
  /** Annexe A : une semaine allégée toutes les quatre (60 % du volume, sans sortie intense). */
  semaineAllegee?: boolean;
  allegements?: Allegements;
};

export type QueteDuJour = {
  jour: string;
  dominante: JourType["cle"];
  /** Dimanche : jour de repos conseillé, le footing de récupération est facultatif. */
  reposConseille: boolean;
  /** Le rang dont la quête est composée (le rang inférieur en cas de gel). */
  rangJoue: RangQuete;
  /** Le palier dont les volumes sont lus. */
  palierJoue: number;
  /** Le palier acquis (le palier joué peut être un cran dessous, en reprise). */
  palierAcquis: number;
  /** 1 sans allègement ; 0,8 ou 0,5 en zone de pénalité ; 0,6 en semaine allégée. */
  coefficient: number;
  semaineAllegee: boolean;
  rattrapage: boolean;
  dureeMin: readonly [number, number];
  blocs: readonly BlocDeQuete[];
};

// ------------------------------------------------------------------ Tirage

/** Un nombre tiré de la date et du bloc : stable, sans hasard. */
function graine(texte: string): number {
  let valeur = 2166136261;
  for (const caractere of texte) {
    valeur ^= caractere.charCodeAt(0);
    valeur = Math.imul(valeur, 16777619);
  }
  return valeur >>> 0;
}

function tirer(
  pool: readonly ExerciceQuete[],
  combien: number,
  cle: string,
  dejaPris: Set<number>
): ExerciceQuete[] {
  const libres = pool.filter((exercice) => !dejaPris.has(exercice.numero));
  if (libres.length === 0 || combien <= 0) return [];
  const depart = graine(cle) % libres.length;
  const tires: ExerciceQuete[] = [];
  for (let pas = 0; pas < libres.length && tires.length < combien; pas += 1) {
    const exercice = libres[(depart + pas * 7) % libres.length];
    if (exercice !== undefined && !tires.includes(exercice)) tires.push(exercice);
  }
  // Le pas de 7 peut boucler sur lui-même : on complète dans l'ordre.
  for (const exercice of libres) {
    if (tires.length >= combien) break;
    if (!tires.includes(exercice)) tires.push(exercice);
  }
  for (const exercice of tires) dejaPris.add(exercice.numero);
  return tires;
}

// ------------------------------------------------------------------ Volumes

function arrondir(valeur: number, unite: ExerciceQuete["unite"]): number {
  if (unite === "sec" || unite === "sec_cote") return Math.max(5, Math.round(valeur / 5) * 5);
  return Math.max(1, Math.round(valeur));
}

/** Le volume d'une série au palier donné, réduit par l'allègement de pénalité. */
export function volumeAuPalier(
  exercice: ExerciceQuete,
  palier: number,
  coefficient = 1
): VolumeQuete {
  const volume =
    exercice.echelle[Math.min(9, Math.max(0, palier - 1))] ?? exercice.echelle[0] ?? 1;
  if (coefficient === 1) return volume;
  if (typeof volume === "number") return arrondir(volume * coefficient, exercice.unite);
  if ("km" in volume) {
    // Moins de distance, à la même allure : on arrondit au demi-kilomètre.
    const km = Math.max(1, Math.round(volume.km * coefficient * 2) / 2);
    return { km, minutes: Math.max(1, Math.round((volume.minutes * km) / volume.km)) };
  }
  return {
    series: volume.series,
    repetitions: Math.max(1, Math.round(volume.repetitions * coefficient)),
  };
}

// ------------------------------------------------------------------ Composition

function estDebloque(exercice: ExerciceQuete, rang: RangQuete): boolean {
  if (exercice.retire === true) return false;
  return (
    indexRang(exercice.rang) <= indexRang(rang) ||
    EXERCICES_PREVENTION.includes(exercice.numero)
  );
}

/** Les minutes d'un footing, ou 0. */
function minutesDe(ligne: LigneQuete | undefined): number {
  const volume = ligne?.volume;
  return typeof volume === "object" && "km" in volume ? volume.minutes : 0;
}

/**
 * La quête du jour : trois exercices au plus (D130). Lundi jambes, prévention et
 * ballon ; mardi footing et ballon ; mercredi haut du corps, gainage et ballon ;
 * jeudi mobilité, footing de récupération et ballon ; vendredi vivacité et ballon ;
 * samedi (match) la Copenhague seule ; dimanche repos.
 */
export function queteDuJour(entree: EntreeGenerateur): QueteDuJour {
  const { jour, serie, penalite, axeFaible } = entree;
  const allegements = entree.allegements ?? {};
  const rangJoue = penalite === "gel" ? rangInferieur(entree.rang) : entree.rang;
  const palierJoue =
    penalite === "reprise" && entree.repriseAcceptee === true
      ? Math.max(1, entree.palier - 1)
      : entree.palier;
  const rattrapage = penalite === "manque_2";
  const semaineAllegee = entree.semaineAllegee === true;
  const coefficient = Math.min(
    rattrapage ? ALLEGEMENT_MANQUE_2 : penalite === "manque_1" ? ALLEGEMENT_MANQUE_1 : 1,
    semaineAllegee ? ALLEGEMENT_SEMAINE : 1
  );
  const type: JourType | undefined = SEMAINE_TYPE[jourDeSemaine(jour)] ?? SEMAINE_TYPE[1];
  if (type === undefined) throw new Error("semaine type incomplète");

  const debloques = EXERCICES_QUETE.filter((exercice) => estDebloque(exercice, rangJoue));
  const pris = new Set<number>();
  const dans = (sections: readonly SectionCle[]) =>
    debloques.filter((exercice) => sections.includes(exercice.section));
  const series = SERIES_PAR_RANG[rangJoue];

  const ligne = (exercice: ExerciceQuete, nombreSeries: number, repos: number): LigneQuete => ({
    numero: exercice.numero,
    volume: volumeAuPalier(exercice, palierJoue, coefficient),
    series: nombreSeries,
    reposSec: nombreSeries <= 1 ? 0 : repos,
  });
  /** Footing et mobilité : une seule fois, sans repos. */
  const doux = (exercice: ExerciceQuete): LigneQuete => ligne(exercice, 1, 0);
  const travail = (exercice: ExerciceQuete): LigneQuete => {
    if (exercice.section === "XI" || exercice.section === "X") return doux(exercice);
    const repos = SECTIONS_EXPLOSIVES.includes(exercice.section)
      ? REPOS_EXPLOSIF
      : REPOS_PAR_RANG[rangJoue];
    return ligne(exercice, series, repos);
  };
  const parNumero = (numero: number) => exerciceQuete(numero);
  const prendre = (exercice: ExerciceQuete | undefined): ExerciceQuete[] => {
    if (exercice === undefined || pris.has(exercice.numero)) return [];
    pris.add(exercice.numero);
    return [exercice];
  };

  const quete = (
    renforcement: readonly ExerciceQuete[],
    course: readonly ExerciceQuete[],
    ballon: readonly ExerciceQuete[],
    duree?: readonly [number, number],
    reposConseille = false
  ): QueteDuJour => {
    const blocs: BlocDeQuete[] = [
      { bloc: "renforcement" as BlocQuete, lignes: renforcement.map(travail) },
      { bloc: "course" as BlocQuete, lignes: course.map(doux) },
      { bloc: "ballon" as BlocQuete, lignes: ballon.map(travail) },
    ];
    // Jamais plus de trois exercices (D130) : on coupe en partant de la fin.
    let reste = EXERCICES_MAX;
    const coupes = blocs.map((bloc) => {
      const lignes = bloc.lignes.slice(0, Math.max(0, reste));
      reste -= lignes.length;
      return { bloc: bloc.bloc, lignes };
    });
    const minutes = minutesDe(coupes[1]?.lignes[0]);
    const autres = coupes[0]!.lignes.length + coupes[2]!.lignes.length;
    const calculee: readonly [number, number] =
      minutes > 0 ? [minutes, minutes + (autres > 0 ? 10 : 5)] : DUREE_PAR_RANG[rangJoue];
    return {
      jour,
      dominante: type.cle,
      reposConseille,
      rangJoue,
      palierJoue,
      palierAcquis: entree.palier,
      coefficient,
      semaineAllegee,
      rattrapage,
      dureeMin: duree ?? calculee,
      blocs: coupes.filter((bloc) => bloc.lignes.length > 0),
    };
  };

  // ----- Dimanche : repos déclaré, footing de récupération facultatif.
  if (type.cle === "repos") {
    const recup = prendre(parNumero(NUMERO_FOOTING_RECUP));
    const minutes = recup[0] === undefined ? 0 : minutesDe(doux(recup[0]));
    return quete([], recup, [], [0, minutes], true);
  }

  // ----- Prévention (annexe B) : Nordic le lundi, Copenhague le samedi.
  const prevention = type.prevention
    ? prendre(
        parNumero(
          JOURS_NORDIC.includes(jourDeSemaine(jour)) ? NUMERO_NORDIC : NUMERO_COPENHAGUE
        )
      )
    : [];

  // ----- Samedi (match) : la Copenhague seule.
  if (type.cle === "match") return quete(prevention, [], [], [5, 5]);

  // ----- Le ballon à la maison (section XII).
  const ballon = type.ballon ? tirer(dans([SECTION_BALLON]), 1, `${jour}-ballon`, pris) : [];

  // ----- Renforcement : un exercice par groupe de sections du jour.
  const jambes = (sections: readonly SectionCle[]) =>
    sections.some((section) => ["IV", "V", "VI", "VIII", "IX"].includes(section));
  // « Mal dormi » : aucun exercice de détente (sauts), où qu'il soit rangé.
  const permis = (exercice: ExerciceQuete) =>
    !(allegements.malDormi === true && (exercice.axes.EXP ?? 0) > 0);
  let renforcement: ExerciceQuete[] = [];
  type.renforcement.forEach((sections, index) => {
    // « Jambes lourdes » : de la mobilité à la place des jambes ;
    // « mal dormi » : pas de détente (le ballon reste).
    if (
      allegements.malDormi === true &&
      sections.some((section) => SECTIONS_EXPLOSIVES.includes(section))
    )
      return;
    const groupe =
      allegements.jambesLourdes === true && jambes(sections) ? (["X"] as const) : sections;
    renforcement.push(...tirer(dans(groupe).filter(permis), 1, `${jour}-renfo-${index}`, pris));
  });

  // §06 : 14 jours de série → un exercice du rang supérieur prend la première place.
  const superieur = rangSuperieur(rangJoue);
  const premier = renforcement[0];
  if (
    serie >= SERIE_DEBLOCAGE &&
    superieur !== null &&
    premier !== undefined &&
    premier.section !== "X"
  ) {
    const groupe = type.renforcement[0] ?? [];
    const bonus = tirer(
      EXERCICES_QUETE.filter(
        (exercice) =>
          exercice.retire !== true &&
          exercice.rang === superieur &&
          permis(exercice) &&
          !(allegements.jambesLourdes === true && jambes(groupe)) &&
          groupe.includes(exercice.section)
      ),
      1,
      `${jour}-deblocage`,
      pris
    );
    if (bonus.length > 0) renforcement = [...bonus, ...renforcement.slice(1)];
  }

  // ----- Le footing du jour : récupération si la semaine est allégée, si le
  // joueur a mal dormi ou a les jambes lourdes.
  const anneeSemaine = Math.floor(ecartEnJours("2026-01-05", jour) / 7);
  const fatigue =
    semaineAllegee || allegements.malDormi === true || allegements.jambesLourdes === true;
  let course: ExerciceQuete[] = [];
  if (type.course === "recup") course = prendre(parNumero(NUMERO_FOOTING_RECUP));
  else if (type.course === "mardi") {
    const choix = COURSE_DU_MARDI[rangJoue];
    const numero = fatigue
      ? NUMERO_FOOTING_RECUP
      : (choix[anneeSemaine % choix.length] ?? NUMERO_FOOTING);
    course = prendre(parNumero(numero));
  }

  // ----- Axe faible (§04) : s'il manque à la quête, il remplace le dernier renforcement.
  // Jamais quand la checklist allège la quête (« mal dormi », « jambes lourdes ») :
  // l'allègement passe avant le rééquilibrage.
  const allegee = allegements.malDormi === true || allegements.jambesLourdes === true;
  if (axeFaible !== null && renforcement.length > 0 && !allegee) {
    const nourrit = (exercice: ExerciceQuete) => (exercice.axes[axeFaible] ?? 0) > 0;
    if (![...renforcement, ...prevention, ...course, ...ballon].some(nourrit)) {
      const remplacant = tirer(
        dans(
          SECTIONS_DE_L_AXE[axeFaible].filter(
            (section) => section !== "XI" && section !== SECTION_BALLON
          )
        ).filter(nourrit),
        1,
        `${jour}-axe-${axeFaible as AxeQuete}`,
        pris
      );
      if (remplacant.length > 0) renforcement = [...renforcement.slice(0, -1), ...remplacant];
    }
  }

  const renfoEtPrevention = [...renforcement, ...prevention];

  // ----- Rattrapage (2 jours manqués) ou « pas 20 minutes » : un renforcement
  // (ou la prévention) et le ballon, sans footing.
  if (rattrapage || allegements.presse === true) {
    return quete(renfoEtPrevention.slice(0, 1), [], ballon, [10, 10]);
  }

  return quete(renfoEtPrevention, course, ballon);
}

/** Les numéros de tous les exercices d'une quête, dans l'ordre. */
export function numerosDeLaQuete(quete: QueteDuJour): number[] {
  return quete.blocs.flatMap((bloc) => bloc.lignes.map((ligne) => ligne.numero));
}
