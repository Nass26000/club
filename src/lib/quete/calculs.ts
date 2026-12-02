/**
 * Les calculs du module XI Quête (D79). Fonctions pures, testées
 * (`tests/unit/quete.test.ts`).
 *
 * RIEN n'est stocké de ce qui se calcule : palier, rang, jetons, série, XP,
 * titres et axes sont recalculés à chaque affichage à partir des journées
 * enregistrées (règle des rangs, CLAUDE.md). La base ne garde que les faits :
 * tel jour, quête validée (ou repos), tels exercices faits.
 */

import { EXERCICES_QUETE } from "@/textes/quete-exercices";

import {
  ECART_AXE_FAIBLE,
  JOURS_GEL,
  PALIER_MAX,
  PALIER_MIN,
  PALIERS_DU_RANG,
  PLACEMENT,
  QUETES_POUR_MONTER,
  REPOS_PAR_SEMAINE,
  SEMAINES_PAR_CYCLE,
  SERIE_PALIER_OFFERT,
  TITRES,
  type TitreQuete,
} from "./regles";
import {
  AXES_QUETE,
  type AxeQuete,
  type DefiBonus,
  type DonneesQuete,
  type ExerciceQuete,
  type JourneeQuete,
  type PenaliteQuete,
  RANGS_QUETE,
  type RangQuete,
  type ResultatsTests,
  TESTS_ENTREE,
} from "./types";
import { calculerXp } from "./xp";

// ------------------------------------------------------------------ Dates

const JOUR_MS = 86_400_000;

function enMs(iso: string): number {
  const [annee, mois, jour] = iso.split("-").map(Number);
  return Date.UTC(annee ?? 1970, (mois ?? 1) - 1, jour ?? 1);
}

/** « 2026-12-02 » + 3 → « 2026-12-05 ». Des jours de calendrier, sans fuseau. */
export function ajouterJours(iso: string, jours: number): string {
  return new Date(enMs(iso) + jours * JOUR_MS).toISOString().slice(0, 10);
}

/** Nombre de jours de `debut` à `fin` (positif si `fin` est après). */
export function ecartEnJours(debut: string, fin: string): number {
  return Math.round((enMs(fin) - enMs(debut)) / JOUR_MS);
}

/** 1 = lundi … 7 = dimanche. */
export function jourDeSemaine(iso: string): number {
  return ((new Date(enMs(iso)).getUTCDay() + 6) % 7) + 1;
}

/** Le lundi de la semaine de `iso` : la clé de la semaine. */
export function lundiDe(iso: string): string {
  return ajouterJours(iso, 1 - jourDeSemaine(iso));
}

// ------------------------------------------------------------------ Catalogue

const PAR_NUMERO = new Map(EXERCICES_QUETE.map((exercice) => [exercice.numero, exercice]));

export function exerciceQuete(numero: number): ExerciceQuete | undefined {
  return PAR_NUMERO.get(numero);
}

// ------------------------------------------------------------------ Rangs

export function bornerPalier(palier: number): number {
  return Math.min(PALIER_MAX, Math.max(PALIER_MIN, Math.round(palier)));
}

export function rangDuPalier(palier: number): RangQuete {
  const borne = bornerPalier(palier);
  return RANGS_QUETE.find((rang) => PALIERS_DU_RANG[rang].includes(borne)) ?? "E";
}

export function indexRang(rang: RangQuete): number {
  return RANGS_QUETE.indexOf(rang);
}

export function rangInferieur(rang: RangQuete): RangQuete {
  return RANGS_QUETE[Math.max(0, indexRang(rang) - 1)] ?? "E";
}

export function rangSuperieur(rang: RangQuete): RangQuete | null {
  return RANGS_QUETE[indexRang(rang) + 1] ?? null;
}

/** Les quêtes à valider pour quitter ce palier (`null` au palier 10). */
export function quetesPourMonter(palier: number): number | null {
  return QUETES_POUR_MONTER[bornerPalier(palier) - 1] ?? null;
}

// ------------------------------------------------------------------ XP

export { bonusDeSerie } from "./xp";

/**
 * §06 : XP = (somme des XP d'exercices) × (1 + palier × 0,1) × bonus de série,
 * arrondie à l'unité. Les quêtes bonus s'y ajoutent telles quelles.
 * (L'exemple du document annonce 176 XP ; sa propre formule donne 171.)
 */
export function xpDeLaQuete(
  numeros: readonly number[],
  palier: number,
  serie: number,
  defis: readonly DefiBonus[] = []
): number {
  return calculerXp(sommeXpExercices(numeros), palier, serie, defis);
}

// ------------------------------------------------------------------ Placement

/** §08 : le palier qu'indique UN résultat (1, 3, 5, 7 ou 9 : le bas de la tranche). */
export function palierDuResultat(test: keyof typeof PLACEMENT, valeur: number): number {
  const franchies = PLACEMENT[test].filter((borne) => valeur >= borne).length;
  return 1 + franchies * 2;
}

/**
 * §08 : « prends le palier médian de tes six résultats, puis retire un cran ».
 * Avec six résultats, le médian retenu est le plus bas des deux du milieu :
 * le document préfère démarrer trop bas que trop haut.
 */
export function palierDepuisTests(resultats: ResultatsTests): number {
  const paliers = TESTS_ENTREE.map((test) => palierDuResultat(test, resultats[test])).sort(
    (a, b) => a - b
  );
  const median = paliers[2] ?? PALIER_MIN;
  return bornerPalier(median - 1);
}

// ------------------------------------------------------------------ Axes

export type Axes = Record<AxeQuete, number>;

export function axesVides(): Axes {
  return { FOR: 0, EXP: 0, END: 0, VIT: 0, AGI: 0, MOB: 0 };
}

/**
 * Annexe C : l'axe faible est le plus bas en part du total ; il n'est imposé
 * que s'il est plus de 20 % sous la moyenne. `null` sans travail ou à l'équilibre.
 */
export function axeFaible(axes: Axes): AxeQuete | null {
  const total = AXES_QUETE.reduce((somme, axe) => somme + axes[axe], 0);
  if (total === 0) return null;
  const moyenne = total / AXES_QUETE.length;
  let plusBas: AxeQuete = "FOR";
  for (const axe of AXES_QUETE) if (axes[axe] < axes[plusBas]) plusBas = axe;
  return (moyenne - axes[plusBas]) / moyenne > ECART_AXE_FAIBLE ? plusBas : null;
}

// ------------------------------------------------------------------ État du joueur

export type EtatQuete = {
  palier: number;
  rang: RangQuete;
  /** Quêtes validées depuis le dernier palier. */
  jetons: number;
  /** Quêtes à valider pour monter (`null` au palier 10). */
  jetonsRequis: number | null;
  serie: number;
  meilleureSerie: number;
  xpTotal: number;
  xpParJour: readonly { jour: string; xp: number }[];
  titres: readonly TitreQuete[];
  axes: Axes;
  axeFaible: AxeQuete | null;
  penalite: PenaliteQuete;
  joursManques: number;
  validees: number;
  /** La journée d'aujourd'hui, si elle est déjà enregistrée. */
  aujourdhui: JourneeQuete | null;
  /** Les jours de repos posés à l'avance. */
  reposPrevus: readonly string[];
  /** Annexe A : la quatrième semaine de chaque cycle, comptée depuis le début. */
  semaineAllegee: boolean;
};

/**
 * Une journée réduite à ce qu'il faut pour compter les points : la somme d'XP
 * de ses exercices suffit. C'est tout ce que le classement reçoit des autres
 * joueurs (D80) : jamais la liste des exercices faits.
 */
export type JourResume = {
  jour: string;
  statut: JourneeQuete["statut"];
  /** Somme des XP des exercices faits ce jour-là (0 pour un repos). */
  sommeXp: number;
  defis: readonly DefiBonus[];
};

export type Rejeu = {
  palier: number;
  jetons: number;
  serie: number;
  meilleureSerie: number;
  xpTotal: number;
  xpParJour: readonly { jour: string; xp: number }[];
  validees: number;
  /** Le dernier jour qui a compté pour la série (aujourd'hui compris). */
  dernierCompte: string | null;
  /** L'écart (jours sans rien) juste avant la série en cours. */
  trouAvantSerie: number;
  debut: string;
};

/**
 * Le cœur du calcul (D79, D80), le même pour l'espace du joueur et pour le
 * classement. Rejoue l'historique jour par jour, du début jusqu'à aujourd'hui :
 * - une quête validée compte pour la série, rapporte un jeton et de l'XP ;
 * - un jour de repos déclaré garde la série, un seul par semaine (§06) ;
 * - un jour passé sans rien casse la série, mais JAMAIS le palier (loi 4) ;
 * - aujourd'hui, tant que rien n'est fait, ne casse rien.
 */
export function rejouer(
  profil: DonneesQuete["profil"],
  jours: readonly JourResume[],
  aujourdhui: string
): Rejeu {
  const palierDepart = bornerPalier(profil?.palierDepart ?? PALIER_MIN);
  const parJour = new Map(jours.map((resume) => [resume.jour, resume]));
  const passes = [...parJour.keys()].filter((jour) => jour <= aujourdhui).sort();
  const debut = profil?.commenceLe ?? passes[0] ?? aujourdhui;
  const premier = passes[0] !== undefined && passes[0] < debut ? passes[0] : debut;

  let palier = palierDepart;
  let jetons = 0;
  let serie = 0;
  let meilleureSerie = 0;
  let xpTotal = 0;
  let validees = 0;
  const xpParJour: { jour: string; xp: number }[] = [];
  const reposParSemaine = new Map<string, number>();
  let dernierCompte: string | null = null;
  let trouAvantSerie = 0;
  let joursSansRien = 0;

  for (let jour = premier; jour <= aujourdhui; jour = ajouterJours(jour, 1)) {
    const resume = parJour.get(jour);
    let compte = false;
    if (resume?.statut === "validee") {
      compte = true;
    } else if (resume?.statut === "repos") {
      const semaine = lundiDe(jour);
      const pris = reposParSemaine.get(semaine) ?? 0;
      if (pris < REPOS_PAR_SEMAINE) {
        reposParSemaine.set(semaine, pris + 1);
        compte = true;
      }
    }

    if (!compte) {
      if (jour < aujourdhui) {
        serie = 0;
        joursSansRien += 1;
      }
      continue;
    }

    if (serie === 0) trouAvantSerie = joursSansRien;
    joursSansRien = 0;
    serie += 1;
    meilleureSerie = Math.max(meilleureSerie, serie);
    dernierCompte = jour;

    if (resume?.statut === "validee") {
      validees += 1;
      const xp = calculerXp(resume.sommeXp, palier, serie, resume.defis);
      xpTotal += xp;
      xpParJour.push({ jour, xp });
      jetons += 1;
      const requis = quetesPourMonter(palier);
      if (palier < PALIER_MAX && requis !== null && jetons >= requis) {
        palier += 1;
        jetons = 0;
      }
    }

    // §06 : à 30 jours de série, palier offert si la barre est à moitié remplie.
    const requis = quetesPourMonter(palier);
    if (
      serie === SERIE_PALIER_OFFERT &&
      palier < PALIER_MAX &&
      requis !== null &&
      jetons * 2 >= requis
    ) {
      palier += 1;
      jetons = 0;
    }
  }

  return { palier, jetons, serie, meilleureSerie, xpTotal, xpParJour, validees, dernierCompte, trouAvantSerie, debut };
}

/** La somme d'XP des exercices d'une journée, lue dans le catalogue. */
export function sommeXpExercices(numeros: readonly number[]): number {
  return numeros.reduce((total, numero) => total + (exerciceQuete(numero)?.xp ?? 0), 0);
}

export function resumer(journee: JourneeQuete): JourResume {
  return {
    jour: journee.jour,
    statut: journee.statut,
    sommeXp: journee.statut === "validee" ? sommeXpExercices(journee.exercices) : 0,
    defis: journee.defis,
  };
}

/** L'état complet du joueur, pour son propre espace : le rejeu, plus ses axes et sa pénalité. */
export function etatQuete(donnees: DonneesQuete, aujourdhui: string): EtatQuete {
  const rejeu = rejouer(donnees.profil, donnees.journees.map(resumer), aujourdhui);
  const parJour = new Map(donnees.journees.map((journee) => [journee.jour, journee]));

  const axes = axesVides();
  for (const journee of parJour.values()) {
    if (journee.statut !== "validee" || journee.jour > aujourdhui) continue;
    for (const numero of journee.exercices) {
      const exercice = exerciceQuete(numero);
      if (exercice === undefined) continue;
      for (const axe of AXES_QUETE) axes[axe] += exercice.axes[axe] ?? 0;
    }
  }

  const journeeDuJour = parJour.get(aujourdhui) ?? null;
  const faitAujourdhui = journeeDuJour !== null && rejeu.dernierCompte === aujourdhui;
  // Jours manqués : de la veille jusqu'au dernier jour qui a compté (ou la veille du début).
  const repere = rejeu.dernierCompte ?? ajouterJours(rejeu.debut, -1);
  const joursManques = faitAujourdhui ? 0 : Math.max(0, ecartEnJours(repere, aujourdhui) - 1);

  return {
    palier: rejeu.palier,
    rang: rangDuPalier(rejeu.palier),
    jetons: rejeu.jetons,
    jetonsRequis: quetesPourMonter(rejeu.palier),
    serie: rejeu.serie,
    meilleureSerie: rejeu.meilleureSerie,
    xpTotal: rejeu.xpTotal,
    xpParJour: rejeu.xpParJour,
    titres: TITRES.filter((titre) => rejeu.meilleureSerie >= titre.jours).map((titre) => titre.cle),
    axes,
    axeFaible: axeFaible(axes),
    penalite: penaliteDe(joursManques, rejeu.serie, rejeu.trouAvantSerie),
    joursManques,
    validees: rejeu.validees,
    aujourdhui: journeeDuJour,
    reposPrevus: [...parJour.values()]
      .filter((journee) => journee.statut === "repos" && journee.jour > aujourdhui)
      .map((journee) => journee.jour)
      .sort(),
    semaineAllegee: estSemaineAllegee(rejeu.debut, aujourdhui),
  };
}

/** Annexe A : trois semaines de montée, puis une semaine allégée, depuis le début. */
export function estSemaineAllegee(debut: string, jour: string): boolean {
  const semaines = Math.floor(ecartEnJours(lundiDe(debut), lundiDe(jour)) / 7);
  return semaines >= 0 && semaines % SEMAINES_PAR_CYCLE === SEMAINES_PAR_CYCLE - 1;
}

/**
 * §06, zone de pénalité :
 * - 1 jour manqué : quête allégée de 20 % ;
 * - 2 jours : quête de rattrapage (50 %, 10 minutes) ;
 * - 3 à 6 jours : palier gelé, quête du rang inférieur pendant trois jours ;
 * - 7 jours et plus : un palier de reprise est proposé (le joueur peut refuser).
 */
export function penaliteDe(
  joursManques: number,
  serie: number,
  trouAvantSerie: number
): PenaliteQuete {
  if (joursManques >= 7) return "reprise";
  if (joursManques >= 3) return "gel";
  if (joursManques === 2) return "manque_2";
  if (joursManques === 1) return "manque_1";
  // De retour après 3 à 6 jours : encore trois jours au rang inférieur.
  if (serie > 0 && serie < JOURS_GEL && trouAvantSerie >= 3 && trouAvantSerie <= 6) return "gel";
  return null;
}

/** Un jour de repos est-il déjà posé dans la semaine de `jour` (hors `jour` lui-même) ? */
export function reposDejaPris(journees: readonly JourneeQuete[], jour: string): boolean {
  const semaine = lundiDe(jour);
  return journees.some(
    (journee) => journee.statut === "repos" && journee.jour !== jour && lundiDe(journee.jour) === semaine
  );
}
