/**
 * Formes du Palier 2 : club, saison, équipe, adhésion, invitation, journal.
 * Elles collent aux tables de `supabase/migrations/0002_club_et_roles.sql`.
 */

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

export type EtatInvitation =
  | "en_attente"
  | "utilisee"
  | "revoquee"
  | "perimee";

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
export type EtatLienInvitation =
  | "valide"
  | "inconnue"
  | "perimee"
  | "utilisee"
  | "revoquee";

export type LienInvitation = {
  etat: EtatLienInvitation;
  clubNom: string | null;
  role: Role | null;
  perimetre: Perimetre | null;
  equipeNom: string | null;
};

/** Ce que `rejoindre_club()` rend. */
export type ResultatAdhesion =
  | "rejoint"
  | "deja_membre"
  | "inconnue"
  | "perimee"
  | "utilisee"
  | "revoquee";

export function estRole(valeur: unknown): valeur is Role {
  return typeof valeur === "string" && (ROLES as readonly string[]).includes(valeur);
}

export function estPerimetre(valeur: unknown): valeur is Perimetre {
  return typeof valeur === "string" && (PERIMETRES as readonly string[]).includes(valeur);
}

export function estCategorie(valeur: unknown): valeur is Categorie {
  return typeof valeur === "string" && (CATEGORIES as readonly string[]).includes(valeur);
}
