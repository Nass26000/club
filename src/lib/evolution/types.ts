/**
 * L'espace joueur « XI Évolution » (D78) : ce qu'affichent ses onglets.
 *
 * Un seul objet pour deux sources : la vraie page le construit depuis la base,
 * avec les droits du joueur ; la maquette `/demo/evolution` depuis des données
 * fictives (D19). Les composants ne savent pas d'où il vient.
 */

import type { Sens } from "@/lib/evaluation/types";
import type { TypeEvenement } from "@/lib/evenements/types";
import type { PiedFort, Poste } from "@/lib/joueurs/types";
import type { LectureProgression } from "@/lib/metier";

export type MesureDatee = {
  date: string;
  /** Le nom de la journée : « Retest 6 semaines ». */
  libelle: string;
  valeur: number;
};

/**
 * Un test suivi dans le temps. Une clé = UNE version d'un protocole : la courbe
 * ne traverse jamais deux versions (EVAL-F02, CLAUDE.md).
 */
export type TestSuivi = {
  cle: string;
  nom: string;
  dimension: string;
  version: number;
  unite: string;
  sens: Sens;
  erreurType: number;
  /** Faux tant que l'erreur type est estimée : pas de lecture de progression. */
  erreurTypeMesuree: boolean;
  decimales: number;
  /** De la plus ancienne à la plus récente. */
  mesures: MesureDatee[];
  /** Le rang à la dernière mesure, dans son équipe (XI-01). */
  rang: { rang: number; effectif: number; exAequo: boolean } | null;
  /** Dernière mesure comparée à la précédente ; `null` à la première. */
  progression: LectureProgression | null;
  ecart: number | null;
};

export type RendezVousJoueur = {
  id: string;
  type: TypeEvenement;
  date: string;
  heure: string | null;
  lieu: string | null;
  objectif: string | null;
  adversaire: string | null;
  domicile: boolean | null;
  equipeNom: string;
};

export type StatsJoueur = {
  matchsJoues: number;
  matchsTitulaire: number;
  minutes: number;
  buts: number;
  passesD: number;
  cartonsJaunes: number;
  cartonsRouges: number;
};

export type IdentiteJoueur = {
  prenom: string;
  nom: string;
  numero: number | null;
  postes: Poste[];
  piedFort: PiedFort;
  nationalite: string | null;
  /** Adresse de la photo, ou `null` : les initiales la remplacent. */
  photo: string | null;
  equipes: string[];
};

export type EspaceJoueur = {
  identite: IdentiteJoueur;
  tests: TestSuivi[];
  aVenir: RendezVousJoueur[];
  stats: StatsJoueur | null;
  /** La fiche complète (détail des tentatives, carte à partager). */
  ficheHref: string | null;
};
