/**
 * Formes du Palier 3 : la fiche joueur sur la vraie base.
 * Elles collent aux tables de `supabase/migrations/0003_joueurs.sql`.
 *
 * Les listes fermées (postes, pieds) sont définies ICI : c'est le métier. La
 * maquette (`src/lib/donnees/types.ts`) les réexporte, pour qu'il n'y ait
 * jamais deux listes qui divergent.
 */

export const POSTES = ["gardien", "defenseur", "milieu", "attaquant"] as const;
export type Poste = (typeof POSTES)[number];

export const PIEDS = ["droit", "gauche", "les_deux"] as const;
export type PiedFort = (typeof PIEDS)[number];

/** Âge légal de la majorité en France : décide du consentement parental. */
export const MAJORITE = 18;

export type Joueur = {
  id: string;
  clubId: string;
  /** Compte rattaché, ou `null` : une fiche existe avant le compte. */
  userId: string | null;
  prenom: string;
  nom: string;
  /** Date ISO (AAAA-MM-JJ). */
  dateNaissance: string;
  postes: Poste[];
  piedFort: PiedFort;
  numero: number | null;
  /** Taille en centimètres. `null` = non renseignée, jamais devinée. */
  tailleCm: number | null;
  /** Code pays ISO à deux lettres (« FR »). `null` = non renseignée. */
  nationalite: string | null;
  /** Date du dépôt de la photo ; `null` = pas de photo (D65). */
  photoLe: string | null;
  /** Consentements RGPD, gardés AVEC leur date (TRD §9). */
  consentementDonneesLe: string | null;
  consentementPartageLe: string | null;
  representantLegalNom: string | null;
  representantLegalContact: string | null;
  consentementRepresentantLe: string | null;
};

export type Rattachement = {
  id: string;
  equipeId: string;
  equipeNom: string;
  depuis: string;
  jusqu: string | null;
};

export type ResumeJoueur = {
  joueur: Joueur;
  equipes: { id: string; nom: string }[];
  /**
   * Faux tant qu'aucun test n'est validé : la fiche dit « non évalué » (T07).
   * À ce palier, c'est faux pour tout le monde — les protocoles et les mesures
   * arrivent au Palier 5. Le champ existe déjà pour que l'écran soit juste
   * le jour où ils arriveront.
   */
  evalue: boolean;
  /** Un autre joueur de la même équipe porte le même numéro. */
  numeroEnDoublon: boolean;
};

export type FicheJoueur = {
  joueur: Joueur;
  rattachements: Rattachement[];
  evalue: boolean;
  numeroEnDoublon: boolean;
  /** La personne connectée a-t-elle le droit de modifier cette fiche ? */
  peutModifier: boolean;
};

/** Ce qu'un formulaire de fiche peut écrire. Pas `consentement_partage_le` :
 *  il appartient au joueur (D36). */
export type ChampsJoueur = {
  prenom: string;
  nom: string;
  dateNaissance: string;
  postes: Poste[];
  piedFort: PiedFort;
  numero: number | null;
  tailleCm: number | null;
  /** `undefined` : le formulaire n'a pas ce champ, on n'y touche pas. */
  nationalite?: string | null;
  consentementDonnees: boolean;
  representantLegalNom: string | null;
  representantLegalContact: string | null;
  consentementRepresentant: boolean;
};

export function estPoste(valeur: unknown): valeur is Poste {
  return typeof valeur === "string" && (POSTES as readonly string[]).includes(valeur);
}

export function estPiedFort(valeur: unknown): valeur is PiedFort {
  return typeof valeur === "string" && (PIEDS as readonly string[]).includes(valeur);
}

/**
 * Âge en années révolues. Le jour exact de l'anniversaire compte comme l'âge
 * atteint : quelqu'un né le 26 novembre 2008 a 18 ans le 26 novembre 2026.
 */
export function ageALaDate(dateNaissanceIso: string, aujourdhuiIso: string): number {
  const [an, mois, jour] = dateNaissanceIso.split("-").map(Number);
  const [anJour, moisJour, jourJour] = aujourdhuiIso.split("-").map(Number);
  if (an === undefined || mois === undefined || jour === undefined) return 0;
  if (anJour === undefined || moisJour === undefined || jourJour === undefined) return 0;

  let age = anJour - an;
  if (moisJour < mois || (moisJour === mois && jourJour < jour)) age--;
  return age;
}

export function estMineur(dateNaissanceIso: string, aujourdhuiIso: string): boolean {
  return ageALaDate(dateNaissanceIso, aujourdhuiIso) < MAJORITE;
}

/**
 * Le consentement du représentant légal est-il à réclamer ?
 * Seulement pour un mineur, et seulement s'il manque le nom, le contact ou la date.
 */
export function consentementParentalManquant(
  joueur: Joueur,
  aujourdhuiIso: string
): boolean {
  if (!estMineur(joueur.dateNaissance, aujourdhuiIso)) return false;
  return (
    joueur.representantLegalNom === null ||
    joueur.representantLegalContact === null ||
    joueur.consentementRepresentantLe === null
  );
}

/**
 * Les numéros portés par deux joueurs de la MÊME équipe.
 * Deux équipes peuvent chacune avoir leur n° 10 : ce n'est pas un doublon.
 */
export function numerosEnDoublon(
  joueurs: readonly { id: string; numero: number | null; equipes: readonly { id: string }[] }[]
): Set<string> {
  const parEquipeEtNumero = new Map<string, string[]>();

  for (const joueur of joueurs) {
    if (joueur.numero === null) continue;
    for (const equipe of joueur.equipes) {
      const cle = `${equipe.id}#${joueur.numero}`;
      const liste = parEquipeEtNumero.get(cle) ?? [];
      liste.push(joueur.id);
      parEquipeEtNumero.set(cle, liste);
    }
  }

  const enDoublon = new Set<string>();
  for (const liste of parEquipeEtNumero.values()) {
    if (liste.length > 1) for (const id of liste) enDoublon.add(id);
  }
  return enDoublon;
}
