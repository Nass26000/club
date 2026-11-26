/**
 * Formes des données de CLUB XI, reprises du modèle de `docs/TRD.md` §3.
 *
 * Ces types décrivent la MAQUETTE du 26 novembre (décision D19) : les données
 * sont fictives et vivent en mémoire. Les vraies tables, avec `club_id` et RLS,
 * arrivent avec la spec de chaque palier.
 */

// Les listes fermées du métier vivent dans `src/lib/joueurs/types.ts` depuis le
// palier 3 : la maquette les réexporte pour qu'il n'y ait jamais deux listes
// qui divergent.
import type { PiedFort, Poste } from "@/lib/joueurs/types";

export { PIEDS, POSTES } from "@/lib/joueurs/types";
export type { PiedFort, Poste } from "@/lib/joueurs/types";

export const CATEGORIES_EQUIPE = ["seniors_r3", "reserve"] as const;
export type CategorieEquipe = (typeof CATEGORIES_EQUIPE)[number];

/** Liste fermée imposée par le PRD : pas de texte libre, pas de détail médical. */
export const MOTIFS_ABSENCE = [
  "travail_horaires",
  "blesse",
  "transport",
  "personnel",
  "autre",
] as const;
export type MotifAbsence = (typeof MOTIFS_ABSENCE)[number];

export type TypeEvenement = "seance" | "match";
export type ReponseConvocation = "oui" | "non" | null;
export type SensProtocole = "plus_haut" | "plus_bas";

export type Club = {
  id: string;
  nom: string;
  ville: string;
  pays: string;
};

export type Equipe = {
  id: string;
  clubId: string;
  nom: string;
  categorie: CategorieEquipe;
};

export type Joueur = {
  id: string;
  clubId: string;
  equipeId: string;
  prenom: string;
  nom: string;
  /** Date ISO (AAAA-MM-JJ). Toujours un adulte dans la maquette. */
  dateNaissance: string;
  postes: Poste[];
  piedFort: PiedFort;
  numero: number;
};

export type Protocole = {
  id: string;
  nom: string;
  version: number;
  dimension: string;
  unite: string;
  sens: SensProtocole;
  /** Erreur type du protocole : décide des ex aequo et du seuil de progrès. */
  erreurType: number;
  decimales: number;
  /** Un protocole utilisé est verrouillé : on en crée une version (EVAL-F02). */
  verrouille: boolean;
};

export type JourneeEval = {
  id: string;
  clubId: string;
  date: string;
  libelle: string;
  type: "reference" | "retest";
  statut: "brouillon" | "en_cours" | "publiee";
};

export type Tentative = {
  id: string;
  journeeId: string;
  protocoleId: string;
  joueurId: string;
  valeur: number;
  valide: boolean;
};

export type Evenement = {
  id: string;
  equipeId: string;
  type: TypeEvenement;
  date: string;
  lieu: string;
  objectif: string;
  adversaire: string | null;
  scorePour: number | null;
  scoreContre: number | null;
};

export type Convocation = {
  evenementId: string;
  joueurId: string;
  reponse: ReponseConvocation;
  motif: MotifAbsence | null;
  present: boolean;
  retardMin: number;
};

export type LigneFeuilleMatch = {
  evenementId: string;
  joueurId: string;
  titulaire: boolean;
  minuteEntree: number | null;
  minuteSortie: number | null;
  buts: number;
  passesD: number;
  cartonsJaunes: number;
  cartonRouge: boolean;
};

export type DonneesDemo = {
  club: Club;
  equipes: Equipe[];
  joueurs: Joueur[];
  protocoles: Protocole[];
  journees: JourneeEval[];
  tentatives: Tentative[];
  evenements: Evenement[];
  convocations: Convocation[];
  feuilles: LigneFeuilleMatch[];
};
