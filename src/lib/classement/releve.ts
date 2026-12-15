/**
 * Le relevé automatique du classement depuis le site de la FFF (D125) : la
 * lecture de ce que l'IA rend, et ses contrôles. Pur, sans base ni réseau,
 * pour être testé. La réponse de l'IA n'est JAMAIS crue sur parole : au
 * moindre doute, rien n'est enregistré et le responsable met à jour à la main.
 */

import type { SaisieClassement } from "./calculs";
import { BORNES_CLASSEMENT, type Classement, type LigneClassement } from "./types";

/**
 * La seule forme d'adresse acceptée : une page de classement de
 * epreuves.fff.fr. La base a la même règle (contrainte de la 0030).
 */
export const FORME_ADRESSE_FFF =
  /^https:\/\/epreuves\.fff\.fr\/competition\/engagement\/[0-9A-Za-z_-]+\/phase\/[0-9]+\/[0-9]+\/classement$/u;

export const ADRESSE_FFF_MAX = 300;

/** Le seul domaine que l'IA a le droit d'ouvrir. */
export const DOMAINE_FFF = "epreuves.fff.fr";

/**
 * L'adresse saisie par le responsable : `null` si le champ est vide (aucune
 * adresse), `"invalide"` si elle n'est pas une page de classement de la FFF.
 */
export function lireAdresseFff(brut: unknown): string | null | "invalide" {
  if (typeof brut !== "string") return null;
  const valeur = brut.trim();
  if (valeur === "") return null;
  if (valeur.length > ADRESSE_FFF_MAX || !FORME_ADRESSE_FFF.test(valeur)) return "invalide";
  return valeur;
}

/**
 * Le nom d'une équipe, ramené à l'essentiel pour comparer : sans accents, en
 * minuscules, sans points ni apostrophes, ponctuation remplacée par des
 * espaces. « F.C. Montélimar » et « FC MONTELIMAR » se valent.
 */
export function nomCompare(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[.'’]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Une ligne telle que l'IA la rend, avant contrôle. */
type LigneBrute = Omit<LigneClassement, "estNous">;

/** Ce que l'IA rend, mis en forme. `lisible: false` : page refusée, vide ou illisible. */
export type ReleveFff = { lisible: false } | { lisible: true; journee: number; lignes: LigneBrute[] };

const CHIFFRES = ["place", "points", "joues", "gagnes", "nuls", "perdus", "butsPour", "butsContre"] as const;
/** Caractères de contrôle et d'inversion d'écriture : refusés dans un nom lu sur une page. */
const CONTROLE = /[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;

/** Le schéma imposé à la réponse de l'IA (sortie JSON structurée). */
export const SCHEMA_RELEVE = {
  type: "object",
  properties: {
    lisible: { type: "boolean" },
    journee: { type: "integer" },
    lignes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          place: { type: "integer" },
          equipe: { type: "string" },
          points: { type: "integer" },
          joues: { type: "integer" },
          gagnes: { type: "integer" },
          nuls: { type: "integer" },
          perdus: { type: "integer" },
          butsPour: { type: "integer" },
          butsContre: { type: "integer" },
        },
        required: [...CHIFFRES, "equipe"],
        additionalProperties: false,
      },
    },
  },
  required: ["lisible", "journee", "lignes"],
  additionalProperties: false,
} as const;

/**
 * Le texte rendu par l'IA, lu. `null` s'il est mal formé (JSON cassé, champ
 * manquant, chiffre qui n'est pas un entier, nom vide ou trop long).
 */
export function lireReleveFff(texte: string): ReleveFff | null {
  let valeur: unknown;
  try {
    valeur = JSON.parse(texte);
  } catch {
    return null;
  }
  if (typeof valeur !== "object" || valeur === null) return null;
  const { lisible, journee, lignes } = valeur as Record<string, unknown>;
  if (lisible === false) return { lisible: false };
  if (lisible !== true || !Number.isInteger(journee) || !Array.isArray(lignes)) return null;

  const lues: LigneBrute[] = [];
  for (const brute of lignes) {
    if (typeof brute !== "object" || brute === null) return null;
    const ligne = brute as Record<string, unknown>;
    const equipe = typeof ligne.equipe === "string" ? ligne.equipe.trim().replace(/\s+/gu, " ") : "";
    if (equipe === "" || equipe.length > BORNES_CLASSEMENT.texte || CONTROLE.test(equipe)) return null;
    const chiffres: Record<string, number> = {};
    for (const cle of CHIFFRES) {
      const chiffre = ligne[cle];
      if (typeof chiffre !== "number" || !Number.isInteger(chiffre)) return null;
      chiffres[cle] = chiffre;
    }
    lues.push({
      place: chiffres.place ?? 0,
      equipe,
      points: chiffres.points ?? 0,
      joues: chiffres.joues ?? 0,
      gagnes: chiffres.gagnes ?? 0,
      nuls: chiffres.nuls ?? 0,
      perdus: chiffres.perdus ?? 0,
      butsPour: chiffres.butsPour ?? 0,
      butsContre: chiffres.butsContre ?? 0,
    });
  }
  return { lisible: true, journee: journee as number, lignes: lues };
}

/** Pourquoi un relevé est refusé : chaque raison a son message à l'écran. */
export type RaisonRefus =
  /** Page refusée, vide, ou tableau illisible. */
  | "illisible"
  /** Chiffres hors bornes, incohérents entre eux ou d'une équipe à l'autre. */
  | "incoherent"
  /** Pas le même nombre d'équipes que le classement actuel. */
  | "equipes"
  /** Le classement de la FFF est plus ancien que celui de l'application. */
  | "recule"
  /** Le club n'est pas retrouvé, ou il l'est deux fois. */
  | "club";

export type ResultatControle = { ok: true; saisie: SaisieClassement } | { ok: false; raison: RaisonRefus };

function dans(valeur: number, [min, max]: readonly [number, number]): boolean {
  return valeur >= min && valeur <= max;
}

function somme(lignes: readonly LigneBrute[], cle: keyof Omit<LigneBrute, "equipe">): number {
  return lignes.reduce((total, ligne) => total + ligne[cle], 0);
}

/**
 * Contrôle un relevé avant de l'enregistrer, à partir du classement actuel
 * (saisi une première fois à la main, avec la ligne du club) :
 *   · chaque chiffre dans les bornes de la saisie à la main ;
 *   · places 1 à n, chacune une fois ; G + N + P ≤ J ; points ≤ 3 × G + N
 *     (une pénalité peut en retirer, jamais en ajouter) ;
 *   · sur toute la poule : autant de victoires que de défaites, un nombre
 *     pair de nuls, autant de buts marqués qu'encaissés (un chiffre mal lu
 *     se voit ici) ;
 *   · le même nombre d'équipes qu'aujourd'hui, une journée qui ne recule pas ;
 *   · EXACTEMENT une ligne au nom de notre club (nom de la ligne « nous »
 *     actuelle, ou nom du club), à quelques accents et points près.
 * Les noms déjà saisis sont gardés tels quels quand ils correspondent.
 */
export function controlerReleve(
  releve: ReleveFff,
  actuel: Classement,
  nomDuClub: string,
  aujourdhui: string
): ResultatControle {
  if (!releve.lisible || releve.lignes.length === 0) return { ok: false, raison: "illisible" };
  const lignes = releve.lignes;

  if (!dans(lignes.length, BORNES_CLASSEMENT.lignes)) return { ok: false, raison: "incoherent" };
  for (const ligne of lignes) {
    if (
      !dans(ligne.points, BORNES_CLASSEMENT.points) ||
      !dans(ligne.joues, BORNES_CLASSEMENT.matchs) ||
      !dans(ligne.gagnes, BORNES_CLASSEMENT.matchs) ||
      !dans(ligne.nuls, BORNES_CLASSEMENT.matchs) ||
      !dans(ligne.perdus, BORNES_CLASSEMENT.matchs) ||
      !dans(ligne.butsPour, BORNES_CLASSEMENT.buts) ||
      !dans(ligne.butsContre, BORNES_CLASSEMENT.buts) ||
      ligne.gagnes + ligne.nuls + ligne.perdus > ligne.joues ||
      ligne.points > 3 * ligne.gagnes + ligne.nuls
    ) {
      return { ok: false, raison: "incoherent" };
    }
  }
  const places = [...lignes.map((ligne) => ligne.place)].sort((a, b) => a - b);
  if (places.some((place, index) => place !== index + 1)) return { ok: false, raison: "incoherent" };
  if (
    somme(lignes, "gagnes") !== somme(lignes, "perdus") ||
    somme(lignes, "nuls") % 2 !== 0 ||
    somme(lignes, "butsPour") !== somme(lignes, "butsContre")
  ) {
    return { ok: false, raison: "incoherent" };
  }

  if (lignes.length !== actuel.lignes.length) return { ok: false, raison: "equipes" };

  const plusDeMatchs = Math.max(...lignes.map((ligne) => ligne.joues));
  const journee = releve.journee > 0 ? releve.journee : plusDeMatchs;
  if (!dans(journee, BORNES_CLASSEMENT.journee) || journee < actuel.journee) {
    return { ok: false, raison: "recule" };
  }

  // Notre club : d'après le nom de la ligne « nous » actuelle, sinon le nom du club.
  const noms = new Set(
    [actuel.lignes.find((ligne) => ligne.estNous)?.equipe, nomDuClub]
      .filter((nom): nom is string => typeof nom === "string")
      .map(nomCompare)
      .filter((nom) => nom !== "")
  );
  const nous = lignes.filter((ligne) => noms.has(nomCompare(ligne.equipe)));
  if (nous.length !== 1) return { ok: false, raison: "club" };

  // Les noms déjà saisis restent écrits comme le club les a écrits.
  const dejaEcrits = new Map(actuel.lignes.map((ligne) => [nomCompare(ligne.equipe), ligne.equipe]));

  return {
    ok: true,
    saisie: {
      competition: actuel.competition,
      journee,
      arreteLe: aujourdhui,
      lignes: [...lignes]
        .sort((a, b) => a.place - b.place)
        .map((ligne) => ({
          ...ligne,
          equipe: dejaEcrits.get(nomCompare(ligne.equipe)) ?? ligne.equipe,
          estNous: ligne === nous[0],
        })),
    },
  };
}
