/**
 * Le générateur de la quête du jour (D79, §05 et §07 du protocole).
 *
 * Déterministe : la même date et le même état donnent la même quête, toute la
 * journée, sur tous les téléphones (pas de hasard, un « tirage » réglé par la date).
 *
 * La quête suit toujours le même squelette — Activation, Explosif, Force,
 * Centre, Verrou, Retour au calme — et le jour de la semaine en choisit la
 * dominante (semaine type d'un joueur qui a match le week-end).
 */

import { EXERCICES_QUETE } from "@/textes/quete-exercices";

import { ecartEnJours, exerciceQuete, indexRang, jourDeSemaine, rangInferieur, rangSuperieur } from "./calculs";
import {
  ALLEGEMENT_MANQUE_1,
  ALLEGEMENT_MANQUE_2,
  ALLEGEMENT_SEMAINE,
  COEFFICIENTS,
  COURSE_DU_MARDI,
  DUREE_PAR_RANG,
  EXERCICES_PAR_RANG,
  EXERCICES_PREVENTION,
  JOURS_NORDIC,
  type JourType,
  NUMERO_COPENHAGUE,
  NUMERO_EQUILIBRE,
  NUMERO_EQUILIBRE_YEUX_FERMES,
  NUMERO_FOOTING,
  NUMERO_FOOTING_RECUP,
  NUMERO_MARCHE_TALONS,
  NUMERO_NORDIC,
  REPOS_EXPLOSIF,
  REPOS_PAR_RANG,
  SECTIONS_DE_L_AXE,
  SECTIONS_EXPLOSIVES,
  SEMAINE_TYPE,
  SERIE_DEBLOCAGE,
  SERIES_PAR_RANG,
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
  /** « Ai-je dormi correctement ? » — non : on retire le bloc explosif. */
  malDormi?: boolean;
  /** « Mes jambes sont-elles fraîches ? » — non : mobilité à la place de la pliométrie. */
  jambesLourdes?: boolean;
  /** « Ai-je 20 minutes devant moi ? » — non : activation, verrou, un exercice de force. */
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
  const volume = exercice.echelle[Math.min(9, Math.max(0, palier - 1))] ?? exercice.echelle[0] ?? 1;
  if (coefficient === 1) return volume;
  if (typeof volume === "number") return arrondir(volume * coefficient, exercice.unite);
  return { series: volume.series, repetitions: Math.max(1, Math.round(volume.repetitions * coefficient)) };
}

/** §03 : le coefficient du palier (pour le guide). */
export function coefficientDuPalier(palier: number): number {
  return COEFFICIENTS[Math.min(9, Math.max(0, palier - 1))] ?? 1;
}

// ------------------------------------------------------------------ Composition

function estDebloque(exercice: ExerciceQuete, rang: RangQuete): boolean {
  return indexRang(exercice.rang) <= indexRang(rang) || EXERCICES_PREVENTION.includes(exercice.numero);
}

const MOBILITE_DYNAMIQUE = (exercice: ExerciceQuete) =>
  exercice.section === "X" && (exercice.unite === "rep" || exercice.unite === "rep_cote");
const ETIREMENT_TENU = (exercice: ExerciceQuete) =>
  exercice.section === "X" && (exercice.unite === "sec" || exercice.unite === "sec_cote");

/**
 * La quête du jour. Le bloc Force puise dans les sections de la dominante du
 * jour ; mardi est le jour de course, jeudi la mobilité et le footing souple,
 * samedi (match) se réduit à l'Activation et au Verrou, dimanche est un repos.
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
  const type = SEMAINE_TYPE[jourDeSemaine(jour)] ?? SEMAINE_TYPE[1];
  if (type === undefined) throw new Error("semaine type incomplète");

  const debloques = EXERCICES_QUETE.filter((exercice) => estDebloque(exercice, rangJoue));
  const pris = new Set<number>();
  const dans = (sections: readonly SectionCle[]) =>
    debloques.filter((exercice) => sections.includes(exercice.section));
  const series = SERIES_PAR_RANG[rangJoue];
  const seriesVerrou = Math.min(3, series);

  const ligne = (exercice: ExerciceQuete, nombreSeries: number, repos: number): LigneQuete => ({
    numero: exercice.numero,
    volume: volumeAuPalier(exercice, palierJoue, coefficient),
    series: exercice.section === "XI" ? 1 : nombreSeries,
    reposSec: exercice.section === "XI" || nombreSeries <= 1 ? 0 : repos,
  });
  const travail = (exercice: ExerciceQuete): LigneQuete =>
    ligne(
      exercice,
      series,
      SECTIONS_EXPLOSIVES.includes(exercice.section) ? REPOS_EXPLOSIF : REPOS_PAR_RANG[rangJoue]
    );
  const doux = (exercice: ExerciceQuete): LigneQuete => ligne(exercice, 1, 0);
  const parNumero = (numero: number) => exerciceQuete(numero);

  // ----- Activation : marche talons / pointes + deux mobilités (section X).
  const marche = parNumero(NUMERO_MARCHE_TALONS);
  if (marche !== undefined) pris.add(marche.numero);
  let mobilites = tirer(debloques.filter(MOBILITE_DYNAMIQUE), 2, `${jour}-activation`, pris);
  if (mobilites.length < 2) {
    mobilites = [...mobilites, ...tirer(dans(["X"]), 2 - mobilites.length, `${jour}-activation-2`, pris)];
  }
  const activation = [...(marche === undefined ? [] : [marche]), ...mobilites].map(doux);

  // ----- Verrou : Copenhague (Nordic le lundi et le jeudi) + équilibre sur une jambe ;
  // si l'agilité est l'axe faible, l'équilibre yeux fermés (n° 63) dès qu'il est débloqué (§04).
  const verrouPrincipal = parNumero(
    JOURS_NORDIC.includes(jourDeSemaine(jour)) ? NUMERO_NORDIC : NUMERO_COPENHAGUE
  );
  const yeuxFermes = parNumero(NUMERO_EQUILIBRE_YEUX_FERMES);
  const equilibre =
    axeFaible === "AGI" && yeuxFermes !== undefined && estDebloque(yeuxFermes, rangJoue)
      ? yeuxFermes
      : parNumero(NUMERO_EQUILIBRE);
  const verrou = [verrouPrincipal, equilibre]
    .filter((exercice): exercice is ExerciceQuete => exercice !== undefined)
    .map((exercice) => {
      pris.add(exercice.numero);
      return ligne(exercice, seriesVerrou, REPOS_PAR_RANG[rangJoue]);
    });

  const quete = (blocs: BlocDeQuete[], duree: readonly [number, number], reposConseille = false): QueteDuJour => ({
    jour,
    dominante: type.cle,
    reposConseille,
    rangJoue,
    palierJoue,
    palierAcquis: entree.palier,
    coefficient,
    semaineAllegee,
    rattrapage,
    dureeMin: duree,
    blocs: blocs.filter((bloc) => bloc.lignes.length > 0),
  });

  // ----- Dimanche : repos déclaré, footing de récupération facultatif.
  if (type.cle === "repos") {
    const recup = parNumero(NUMERO_FOOTING_RECUP);
    return quete([{ bloc: "force", lignes: recup === undefined ? [] : [doux(recup)] }], type.dureeMin, true);
  }

  // ----- Samedi (match) : Activation et Verrou (Copenhague) seulement.
  if (type.cle === "match") {
    const copenhague = parNumero(NUMERO_COPENHAGUE);
    return quete(
      [
        { bloc: "activation", lignes: activation },
        { bloc: "verrou", lignes: copenhague === undefined ? [] : [ligne(copenhague, seriesVerrou, REPOS_PAR_RANG[rangJoue])] },
      ],
      type.dureeMin
    );
  }

  // ----- Rattrapage (2 jours manqués) ou « pas 20 minutes » : version courte.
  if (rattrapage || allegements.presse === true) {
    const sections = type.force.length > 0 ? type.force : (["IV"] as const);
    const force = tirer(dans(sections.filter((section) => section !== "X")), 1, `${jour}-court`, pris);
    return quete(
      [
        { bloc: "activation", lignes: activation },
        { bloc: "force", lignes: force.map(travail) },
        { bloc: "verrou", lignes: verrou },
      ],
      [10, 10]
    );
  }

  const total = EXERCICES_PAR_RANG[rangJoue];
  const anneeSemaine = Math.floor(ecartEnJours("2026-01-05", jour) / 7);

  // ----- Explosif : le vendredi, seul travail du jour (sections VIII et IX, volumes
  // courts, veille de match : jamais plus de trois) ; ou un exercice en début de
  // quête, mercredi et jeudi, si l'explosivité est l'axe faible (§04).
  let explosif: ExerciceQuete[] = [];
  const explosifFaible = axeFaible === "EXP" && (type.cle === "haut" || type.cle === "mobilite");
  if (type.explosif || explosifFaible) {
    const combien = type.explosif ? Math.min(3, Math.max(1, total - 2)) : 1;
    explosif = tirer(dans(["VIII", "IX"]), combien, `${jour}-explosif`, pris);
  }
  // La checklist RETIRE ou REMPLACE l'explosif ; elle n'ajoute jamais rien ailleurs
  // (annexe B : « garder la quête, retirer le bloc explosif »).
  const explosifPrevu = explosif.length;
  if (allegements.malDormi === true) explosif = [];
  else if (allegements.jambesLourdes === true && explosif.length > 0) {
    explosif = tirer(debloques.filter(MOBILITE_DYNAMIQUE), explosif.length, `${jour}-jambes`, pris);
  }

  // ----- Centre : un abdominal dynamique (II) + un gainage tenu (III, hors Copenhague).
  const centre = [
    ...tirer(dans(["II"]), 1, `${jour}-abdos`, pris),
    ...tirer(
      dans(["III"]).filter((exercice) => exercice.numero !== NUMERO_COPENHAGUE),
      1,
      `${jour}-gainage`,
      pris
    ),
  ];

  // ----- Force : selon la dominante du jour.
  let force: ExerciceQuete[] = [];
  if (type.cle === "cardio") {
    // Semaine allégée : pas de sortie intense, un footing facile à la place.
    const choix = semaineAllegee ? [NUMERO_FOOTING] : COURSE_DU_MARDI[rangJoue];
    const course = parNumero(choix[anneeSemaine % choix.length] ?? NUMERO_FOOTING);
    force = course === undefined ? [] : [course];
  } else if (type.cle === "mobilite") {
    const footing = parNumero(NUMERO_FOOTING);
    const combien = Math.max(1, total - centre.length - explosifPrevu - 1);
    force = [
      ...tirer(dans(["X"]), combien, `${jour}-mobilite`, pris),
      ...(footing === undefined ? [] : [footing]),
    ];
  } else if (type.force.length > 0) {
    let combien = Math.max(1, total - centre.length - explosifPrevu);
    // §06 : 14 jours de série → un exercice du rang supérieur entre dans la quête.
    const superieur = rangSuperieur(rangJoue);
    if (serie >= SERIE_DEBLOCAGE && superieur !== null) {
      const bonus = tirer(
        EXERCICES_QUETE.filter(
          (exercice) => exercice.rang === superieur && type.force.includes(exercice.section)
        ),
        1,
        `${jour}-deblocage`,
        pris
      );
      force.push(...bonus);
      combien -= bonus.length;
    }
    force.push(...tirer(dans(type.force), combien, `${jour}-force`, pris));
  }

  // ----- Axe faible (§04) : s'il manque à la quête, un exercice de cet axe le remplace.
  if (axeFaible !== null) {
    const nourrit = (exercice: ExerciceQuete) => (exercice.axes[axeFaible] ?? 0) > 0;
    const travailDuJour = [...explosif, ...force, ...centre];
    if (!travailDuJour.some(nourrit)) {
      const remplacant = tirer(
        dans(SECTIONS_DE_L_AXE[axeFaible]).filter(nourrit),
        1,
        `${jour}-axe-${axeFaible}`,
        pris
      );
      if (remplacant.length > 0) {
        if (force.length > 1 && type.cle !== "cardio") force = [...force.slice(0, -1), ...remplacant];
        else force = [...force, ...remplacant];
      }
    }
  }

  // ----- Retour au calme : deux étirements tenus (trois si la mobilité est l'axe faible).
  const retour = tirer(
    debloques.filter(ETIREMENT_TENU),
    axeFaible === "MOB" ? 3 : 2,
    `${jour}-retour`,
    pris
  ).map(doux);

  const duree: readonly [number, number] =
    type.cle === "bas" || type.cle === "haut" || type.cle === "explosif"
      ? DUREE_PAR_RANG[rangJoue]
      : type.dureeMin;

  return quete(
    [
      { bloc: "activation", lignes: activation },
      { bloc: "explosif", lignes: explosif.map(travail) },
      { bloc: "force", lignes: force.map((exercice) => (exercice.section === "X" ? doux(exercice) : travail(exercice))) },
      { bloc: "centre", lignes: centre.map(travail) },
      { bloc: "verrou", lignes: verrou },
      { bloc: "retour", lignes: retour },
    ],
    duree
  );
}

/** Les numéros de tous les exercices d'une quête, dans l'ordre. */
export function numerosDeLaQuete(quete: QueteDuJour): number[] {
  return quete.blocs.flatMap((bloc) => bloc.lignes.map((ligne) => ligne.numero));
}

