/**
 * Le module Effectif refondu (D67 à D71) : les listes fermées et les formes.
 *
 * Chaque liste ici a son double exact dans `supabase/migrations/0010_effectif_refonte.sql`
 * (contraintes `check`). `tests/unit/effectif.test.ts` vérifie qu'elles ne divergent pas.
 */

import type { Poste } from "@/lib/joueurs/types";

// ---------------------------------------------------------------------------
// Formations et cases du terrain
// ---------------------------------------------------------------------------

export const FORMATIONS = [
  "4-3-3",
  "4-4-2",
  "4-2-3-1",
  "4-1-4-1",
  "4-5-1",
  "3-5-2",
  "3-4-3",
  "5-3-2",
  "5-4-1",
] as const;
export type Formation = (typeof FORMATIONS)[number];

export function estFormation(valeur: unknown): valeur is Formation {
  return typeof valeur === "string" && (FORMATIONS as readonly string[]).includes(valeur);
}

/** Le libellé d'un poste sur le terrain : GB, DC, MC, AG… (abréviations du football français). */
export const POSTES_TERRAIN = [
  "GB",
  "DG",
  "DC",
  "DD",
  "DLG",
  "DLD",
  "MDC",
  "MG",
  "MC",
  "MD",
  "MOC",
  "AG",
  "AD",
  "BU",
] as const;
export type PosteTerrain = (typeof POSTES_TERRAIN)[number];

/** Le poste de la fiche auquel correspond une case : sert à proposer, à signaler un joueur hors poste. */
export const FAMILLE: Record<PosteTerrain, Poste> = {
  GB: "gardien",
  DG: "defenseur",
  DC: "defenseur",
  DD: "defenseur",
  DLG: "defenseur",
  DLD: "defenseur",
  MDC: "milieu",
  MG: "milieu",
  MC: "milieu",
  MD: "milieu",
  MOC: "milieu",
  AG: "attaquant",
  AD: "attaquant",
  BU: "attaquant",
};

export type Case = {
  poste: PosteTerrain;
  /** Position sur le terrain, en pour cent : x de gauche à droite, y du haut (attaque) au bas (but). */
  x: number;
  y: number;
};

/**
 * Les onze cases de chaque formation. Case 0 = gardien, toujours. Les lignes
 * sont posées de bas en haut ; le haut du terrain est l'attaque, comme sur la
 * capture.
 */
export const CASES: Record<Formation, readonly Case[]> = {
  "4-3-3": [
    { poste: "GB", x: 50, y: 90 },
    { poste: "DG", x: 14, y: 70 },
    { poste: "DC", x: 37, y: 73 },
    { poste: "DC", x: 63, y: 73 },
    { poste: "DD", x: 86, y: 70 },
    { poste: "MC", x: 25, y: 47 },
    { poste: "MOC", x: 50, y: 42 },
    { poste: "MC", x: 75, y: 47 },
    { poste: "AG", x: 17, y: 17 },
    { poste: "BU", x: 50, y: 11 },
    { poste: "AD", x: 83, y: 17 },
  ],
  "4-4-2": [
    { poste: "GB", x: 50, y: 90 },
    { poste: "DG", x: 14, y: 70 },
    { poste: "DC", x: 37, y: 73 },
    { poste: "DC", x: 63, y: 73 },
    { poste: "DD", x: 86, y: 70 },
    { poste: "MG", x: 14, y: 43 },
    { poste: "MC", x: 37, y: 47 },
    { poste: "MC", x: 63, y: 47 },
    { poste: "MD", x: 86, y: 43 },
    { poste: "BU", x: 35, y: 14 },
    { poste: "BU", x: 65, y: 14 },
  ],
  "4-2-3-1": [
    { poste: "GB", x: 50, y: 90 },
    { poste: "DG", x: 14, y: 72 },
    { poste: "DC", x: 37, y: 75 },
    { poste: "DC", x: 63, y: 75 },
    { poste: "DD", x: 86, y: 72 },
    { poste: "MDC", x: 35, y: 55 },
    { poste: "MDC", x: 65, y: 55 },
    { poste: "MG", x: 17, y: 33 },
    { poste: "MOC", x: 50, y: 35 },
    { poste: "MD", x: 83, y: 33 },
    { poste: "BU", x: 50, y: 11 },
  ],
  "4-1-4-1": [
    { poste: "GB", x: 50, y: 90 },
    { poste: "DG", x: 14, y: 72 },
    { poste: "DC", x: 37, y: 75 },
    { poste: "DC", x: 63, y: 75 },
    { poste: "DD", x: 86, y: 72 },
    { poste: "MDC", x: 50, y: 57 },
    { poste: "MG", x: 14, y: 37 },
    { poste: "MC", x: 37, y: 40 },
    { poste: "MC", x: 63, y: 40 },
    { poste: "MD", x: 86, y: 37 },
    { poste: "BU", x: 50, y: 11 },
  ],
  "4-5-1": [
    { poste: "GB", x: 50, y: 90 },
    { poste: "DG", x: 14, y: 72 },
    { poste: "DC", x: 37, y: 75 },
    { poste: "DC", x: 63, y: 75 },
    { poste: "DD", x: 86, y: 72 },
    { poste: "MG", x: 12, y: 40 },
    { poste: "MC", x: 31, y: 48 },
    { poste: "MOC", x: 50, y: 37 },
    { poste: "MC", x: 69, y: 48 },
    { poste: "MD", x: 88, y: 40 },
    { poste: "BU", x: 50, y: 11 },
  ],
  "3-5-2": [
    { poste: "GB", x: 50, y: 90 },
    { poste: "DC", x: 25, y: 73 },
    { poste: "DC", x: 50, y: 76 },
    { poste: "DC", x: 75, y: 73 },
    { poste: "MG", x: 12, y: 45 },
    { poste: "MC", x: 33, y: 50 },
    { poste: "MOC", x: 50, y: 38 },
    { poste: "MC", x: 67, y: 50 },
    { poste: "MD", x: 88, y: 45 },
    { poste: "BU", x: 35, y: 14 },
    { poste: "BU", x: 65, y: 14 },
  ],
  "3-4-3": [
    { poste: "GB", x: 50, y: 90 },
    { poste: "DC", x: 25, y: 73 },
    { poste: "DC", x: 50, y: 76 },
    { poste: "DC", x: 75, y: 73 },
    { poste: "MG", x: 14, y: 46 },
    { poste: "MC", x: 38, y: 49 },
    { poste: "MC", x: 62, y: 49 },
    { poste: "MD", x: 86, y: 46 },
    { poste: "AG", x: 18, y: 17 },
    { poste: "BU", x: 50, y: 11 },
    { poste: "AD", x: 82, y: 17 },
  ],
  "5-3-2": [
    { poste: "GB", x: 50, y: 90 },
    { poste: "DLG", x: 10, y: 63 },
    { poste: "DC", x: 30, y: 74 },
    { poste: "DC", x: 50, y: 77 },
    { poste: "DC", x: 70, y: 74 },
    { poste: "DLD", x: 90, y: 63 },
    { poste: "MC", x: 27, y: 44 },
    { poste: "MOC", x: 50, y: 38 },
    { poste: "MC", x: 73, y: 44 },
    { poste: "BU", x: 35, y: 14 },
    { poste: "BU", x: 65, y: 14 },
  ],
  "5-4-1": [
    { poste: "GB", x: 50, y: 90 },
    { poste: "DLG", x: 10, y: 63 },
    { poste: "DC", x: 30, y: 74 },
    { poste: "DC", x: 50, y: 77 },
    { poste: "DC", x: 70, y: 74 },
    { poste: "DLD", x: 90, y: 63 },
    { poste: "MG", x: 15, y: 39 },
    { poste: "MC", x: 38, y: 44 },
    { poste: "MC", x: 62, y: 44 },
    { poste: "MD", x: 85, y: 39 },
    { poste: "BU", x: 50, y: 12 },
  ],
};

// ---------------------------------------------------------------------------
// État du joueur (D69, D70)
// ---------------------------------------------------------------------------

export const DISPONIBILITES = [
  "disponible",
  "blesse",
  "malade",
  "suspendu",
  "absent",
  "reprise",
] as const;
export type Disponibilite = (typeof DISPONIBILITES)[number];

export const OBJECTIFS = ["defensif", "equilibre", "offensif", "soutien", "liberte"] as const;
export type Objectif = (typeof OBJECTIFS)[number];

export const ACCELERATIONS = ["explosive", "controlee", "longue"] as const;
export type Acceleration = (typeof ACCELERATIONS)[number];

export const STATUTS_ADMINISTRATIFS = [
  "licence_validee",
  "licence_en_attente",
  "sans_licence",
] as const;
export type StatutAdministratif = (typeof STATUTS_ADMINISTRATIFS)[number];

export const STYLES_JEU = [
  "frappe_puissante",
  "frappe_de_loin",
  "tir_enroule",
  "jeu_de_tete",
  "passe_longue",
  "passe_en_profondeur",
  "centre",
  "premier_controle",
  "dribble_court",
  "conduite_rapide",
  "pressing",
  "tacle",
  "interception",
  "duel_aerien",
  "endurance",
  "puissance",
  "vitesse",
  "relance",
  "sortie_aerienne",
  "arret_reflexe",
] as const;
export type StyleJeu = (typeof STYLES_JEU)[number];

// ---------------------------------------------------------------------------
// Notes sur 99 (D67)
// ---------------------------------------------------------------------------

/** Les six qualités de la carte, dans l'ordre de la capture. */
export const QUALITES_CARTE = [
  "rapidite",
  "tirs",
  "passes",
  "dribbles",
  "defense",
  "physique",
] as const;

/** Les qualités complémentaires, sur la fiche. */
export const QUALITES_COMPLEMENTAIRES = [
  "technique",
  "intelligence_tactique",
  "cognitif",
  "jeu_collectif",
] as const;

export const QUALITES_GARDIEN = [
  "gb_plongeon",
  "gb_jeu_main",
  "gb_jeu_pied",
  "gb_reflexes",
  "gb_placement",
  "gb_vitesse",
] as const;

export const ATTRIBUTS = [
  "generale",
  ...QUALITES_CARTE,
  ...QUALITES_COMPLEMENTAIRES,
  "gestes_techniques",
  ...QUALITES_GARDIEN,
] as const;
export type Attribut = (typeof ATTRIBUTS)[number];

export function estAttribut(valeur: unknown): valeur is Attribut {
  return typeof valeur === "string" && (ATTRIBUTS as readonly string[]).includes(valeur);
}

/** Les gestes techniques se comptent en étoiles ; tout le reste sur 99. */
export function bornesNote(attribut: Attribut): { min: number; max: number } {
  return attribut === "gestes_techniques" ? { min: 1, max: 5 } : { min: 1, max: 99 };
}

export type NoteActuelle = {
  attribut: Attribut;
  note: number;
  /** La note d'avant, pour afficher « +1 » ou « −2 ». `null` à la première. */
  precedente: number | null;
  evalueLe: string;
};

// ---------------------------------------------------------------------------
// Composition (D68)
// ---------------------------------------------------------------------------

export type StatutComposition = "titulaire" | "remplacant" | "reserviste";

export type LigneComposition = {
  joueur: string;
  statut: StatutComposition;
  /** La case (0 à 10) pour un titulaire, `null` sinon. */
  emplacement: number | null;
};

export type Composition = {
  formation: Formation;
  capitaine: string | null;
  lignes: LigneComposition[];
  /** D'où vient la composition affichée. */
  origine: "enregistree" | "feuille" | "proposition";
  /** La lecture de la composition enregistrée a échoué : on n'enregistre pas par-dessus. */
  illisible?: boolean;
  modifieLe: string | null;
};
