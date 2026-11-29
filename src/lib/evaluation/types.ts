/**
 * Formes du centre d'évaluation. Elles collent aux tables de
 * `supabase/migrations/0007_evaluation.sql`.
 *
 * Aucune note, aucun score : une mesure est une valeur brute, une unité et une
 * marge d'erreur. C'est la colonne vertébrale du produit (CLAUDE.md).
 */

import type { Poste } from "@/lib/joueurs/types";

export const SENS = ["plus_haut", "plus_bas"] as const;
export type Sens = (typeof SENS)[number];

export const METHODES = ["video", "saisie"] as const;
export type Methode = (typeof METHODES)[number];

export const TYPES_JOURNEE = ["essai_blanc", "reference", "retest"] as const;
export type TypeJournee = (typeof TYPES_JOURNEE)[number];

export const STATUTS_JOURNEE = ["brouillon", "en_cours", "publiee"] as const;
export type StatutJournee = (typeof STATUTS_JOURNEE)[number];

export const GROUPES = ["gardiens_defenseurs", "milieux", "attaquants", "tous"] as const;
export type Groupe = (typeof GROUPES)[number];

export const SOURCES = ["video_telephone", "saisie", "capteur"] as const;
export type Source = (typeof SOURCES)[number];

/**
 * Ce qu'on PROPOSE à l'écran. `capteur` n'y est pas : le PRD §5 met les caméras
 * et les capteurs hors périmètre V1. La valeur reste acceptée par la base, pour
 * qu'une mesure venue d'ailleurs puisse être reprise un jour sans migration —
 * mais une option cliquable dans l'écran de saisie, ce serait coder une
 * fonction hors périmètre, pas préparer le terrain.
 */
export const SOURCES_PROPOSEES = ["video_telephone", "saisie"] as const;

export type Protocole = {
  id: string;
  clubId: string;
  nom: string;
  version: number;
  dimension: string;
  materiel: string | null;
  consignes: string | null;
  nbTentatives: number;
  unite: string;
  sens: Sens;
  methode: Methode;
  decimales: number;
  erreurType: number;
  /** Faux tant que l'erreur type n'est qu'une estimation (EVAL-F06). */
  erreurTypeMesuree: boolean;
  verrouille: boolean;
  remplacePar: string | null;
  catalogueCode: string | null;
};

export type Journee = {
  id: string;
  clubId: string;
  libelle: string;
  date: string;
  lieu: string | null;
  conditions: string | null;
  type: TypeJournee;
  statut: StatutJournee;
  publieeLe: string | null;
};

export type Atelier = {
  id: string;
  clubId: string;
  journeeId: string;
  protocoleId: string;
  protocoleNom: string;
  protocoleVersion: number;
  /** Ce que le test mesure : vitesse, puissance, endurance… */
  dimension: string;
  unite: string;
  sens: Sens;
  methode: Methode;
  decimales: number;
  erreurType: number;
  erreurTypeMesuree: boolean;
  nbTentatives: number;
  evaluateurId: string | null;
  evaluateurNom: string | null;
  groupe: Groupe;
  /** Vrai quand c'est moi qui tiens cet atelier : moi seul y saisis. */
  aMoi: boolean;
};

export type Tentative = {
  id: string;
  atelierId: string;
  joueurId: string;
  adversaireId: string | null;
  valeurBrute: number;
  horodatage: string;
  valide: boolean;
  motifInvalide: string | null;
  source: Source;
};

export type VideoMesure = {
  id: string;
  tentativeId: string;
  cheminFichier: string;
  fpsReel: number;
  imageDepart: number;
  imageArrivee: number;
};

/** Le rang d'un joueur tel que la base le rend (XI-01), sans les autres mesures. */
export type RangJoueur = {
  rang: number;
  effectif: number;
  exAequo: boolean;
};

export function estSens(valeur: unknown): valeur is Sens {
  return typeof valeur === "string" && (SENS as readonly string[]).includes(valeur);
}

export function estMethode(valeur: unknown): valeur is Methode {
  return typeof valeur === "string" && (METHODES as readonly string[]).includes(valeur);
}

export function estTypeJournee(valeur: unknown): valeur is TypeJournee {
  return typeof valeur === "string" && (TYPES_JOURNEE as readonly string[]).includes(valeur);
}

export function estStatutJournee(valeur: unknown): valeur is StatutJournee {
  return typeof valeur === "string" && (STATUTS_JOURNEE as readonly string[]).includes(valeur);
}

export function estGroupe(valeur: unknown): valeur is Groupe {
  return typeof valeur === "string" && (GROUPES as readonly string[]).includes(valeur);
}

export function estSource(valeur: unknown): valeur is Source {
  return typeof valeur === "string" && (SOURCES as readonly string[]).includes(valeur);
}

/**
 * Quels postes composent un atelier (EVAL-F01).
 *
 * Les trois groupes découpent l'effectif ENTIER du club, pas une équipe :
 * l'éducateur des milieux mesure les milieux des seniors et de la réserve.
 * C'est la décision D51, et elle ne tient que parce que l'évaluateur est nommé
 * par le responsable (D48) — sans cela, ce serait un libre-service.
 */
const POSTES_DU_GROUPE: Record<Groupe, readonly Poste[]> = {
  gardiens_defenseurs: ["gardien", "defenseur"],
  milieux: ["milieu"],
  attaquants: ["attaquant"],
  tous: ["gardien", "defenseur", "milieu", "attaquant"],
};

export function postesDuGroupe(groupe: Groupe): readonly Poste[] {
  return POSTES_DU_GROUPE[groupe];
}

/**
 * Ce joueur fait-il partie de l'atelier ?
 *
 * Un joueur sans poste renseigné entre dans l'atelier « tous » et dans aucun
 * autre : on ne le devine pas milieu parce qu'il n'a rien coché.
 */
export function joueurDansLeGroupe(postes: readonly string[], groupe: Groupe): boolean {
  if (groupe === "tous") return true;
  const attendus = POSTES_DU_GROUPE[groupe] as readonly string[];
  return postes.some((poste) => attendus.includes(poste));
}

/**
 * Un atelier « tous » et un atelier par poste sur le MÊME protocole et la même
 * journée se chevauchent : le même joueur serait mesuré deux fois, et son rang
 * ne voudrait plus rien dire. La base refuse déjà deux fois le même groupe ;
 * ce chevauchement-là, elle le refuse aussi (déclencheur), et l'écran le dit
 * avant d'essayer.
 */
export function groupesSeChevauchent(existants: readonly Groupe[], nouveau: Groupe): boolean {
  if (existants.includes(nouveau)) return true;
  if (nouveau === "tous") return existants.length > 0;
  return existants.includes("tous");
}
