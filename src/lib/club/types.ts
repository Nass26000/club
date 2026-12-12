/**
 * Formes du Palier 2 : club, saison, équipe, adhésion, invitation, journal.
 * Elles collent aux tables de `supabase/migrations/0002_club_et_roles.sql`.
 */

import { dansLaListe } from "@/lib/forme";

export const ROLES = ["responsable", "entraineur", "joueur"] as const;
export type Role = (typeof ROLES)[number];

export const PERIMETRES = ["club", "equipe"] as const;
export type Perimetre = (typeof PERIMETRES)[number];

export const CATEGORIES = ["seniors_r3", "reserve"] as const;
export type Categorie = (typeof CATEGORIES)[number];

export type Club = {
  id: string;
  nom: string;
  ville: string;
  pays: string;
};

/** Un stade du club (D85). */
export type Stade = { id: string; nom: string; adresse: string };

/** Un dirigeant du bureau : son nom et son rôle, JAMAIS ses coordonnées (D85). */
export type MembreBureau = { id: string; nom: string; role: string };

/** La fiche du club, au-delà du nom, de la ville et du pays (D85, migration 0016). */
export type FicheClub = {
  numeroAffiliation: string | null;
  ligue: string | null;
  district: string | null;
  /** Le siège, sur plusieurs lignes. */
  siege: string | null;
  couleurs: string | null;
  /** L'adresse OFFICIELLE du club, jamais celle d'un dirigeant. */
  emailOfficiel: string | null;
  nombreEquipes: number | null;
  stades: Stade[];
  bureau: MembreBureau[];
};

export type Saison = {
  id: string;
  clubId: string;
  libelle: string;
  debut: string;
  fin: string;
  active: boolean;
};

export type Equipe = {
  id: string;
  clubId: string;
  saisonId: string | null;
  nom: string;
  categorie: Categorie;
};

export type Adhesion = {
  id: string;
  clubId: string;
  clubNom: string;
  /** La ville du club, pour la météo de l'accueil (D109). `null` si elle n'est pas connue. */
  clubVille?: string | null;
  userId: string;
  role: Role;
  perimetre: Perimetre;
  equipeId: string | null;
  equipeNom: string | null;
  debut: string;
  fin: string | null;
  /** Horodatage de création : départage deux adhésions du même jour (D74). */
  creeLe: string;
};

export type Membre = {
  adhesionId: string;
  userId: string;
  nom: string | null;
  role: Role;
  perimetre: Perimetre;
  equipeId: string | null;
  equipeNom: string | null;
  debut: string;
  fin: string | null;
};

export type EtatInvitation = "en_attente" | "utilisee" | "revoquee" | "perimee";

export type Invitation = {
  id: string;
  jeton: string;
  role: Role;
  perimetre: Perimetre;
  equipeId: string | null;
  equipeNom: string | null;
  email: string | null;
  expireLe: string;
  utiliseeLe: string | null;
  revoqueeLe: string | null;
  etat: EtatInvitation;
};

export type LigneAudit = {
  id: string;
  action: "creation" | "modification" | "suppression" | "acces";
  tableCible: string;
  horodatage: string;
  auteurNom: string | null;
};

/** Ce que `lire_invitation()` rend à une personne qui détient un jeton. */
export type EtatLienInvitation = "valide" | "inconnue" | "perimee" | "utilisee" | "revoquee";

export type LienInvitation = {
  etat: EtatLienInvitation;
  clubNom: string | null;
  role: Role | null;
  perimetre: Perimetre | null;
  equipeNom: string | null;
};

/** Ce que `rejoindre_club()` rend : le résultat de l'adhésion, ou pourquoi le lien échoue. */
export type ResultatAdhesion =
  | "rejoint"
  | "deja_membre"
  | Exclude<EtatLienInvitation, "valide">;

export const estRole = dansLaListe(ROLES);
export const estCategorie = dansLaListe(CATEGORIES);
