"use server";

/**
 * Actions serveur du Palier 3 (fiches joueurs).
 *
 * Même discipline qu'au palier 2 : on vérifie la FORME de ce qui arrive du
 * formulaire, et on laisse la BASE décider du droit d'écrire. Aucune de ces
 * fonctions ne dit « tu es responsable, donc je t'autorise ».
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { lireClubActif } from "@/lib/club/session";
import { estErreurBase, type CodeErreurBase } from "@/lib/club/erreurs";

import {
  creerJoueur,
  detacherEquipe,
  lireJoueur,
  modifierJoueur,
  rattacherCompte,
  rattacherEquipe,
  supprimerJoueur,
  type ChampsJoueur,
} from "./depot";
import { remplirEffectifFictif } from "./demonstration";
import { estPiedFort, estPoste, type PiedFort, type Poste } from "./types";

const FORME_DATE = /^\d{4}-\d{2}-\d{2}$/u;

function texte(donnees: FormData, nom: string, longueurMax: number): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur.trim().slice(0, longueurMax) : "";
}

function retour(chemin: string, erreur?: CodeErreurBase, extra?: string): never {
  const parties: string[] = [];
  if (erreur !== undefined) parties.push(`erreur=${erreur}`);
  if (extra !== undefined) parties.push(extra);
  revalidatePath(chemin);
  redirect(parties.length === 0 ? chemin : `${chemin}?${parties.join("&")}`);
}

/** Traduit une erreur attrapée en code, sans laisser passer une erreur muette. */
function codeDe(souci: unknown): CodeErreurBase {
  return estErreurBase(souci) ? souci.code : "INATTENDUE";
}

/**
 * Lit les champs d'une fiche depuis le formulaire, ou `null` si quelque chose
 * ne va pas. Les mêmes bornes que la base : si l'une des deux changeait, la
 * personne verrait un message clair plutôt qu'une erreur de PostgreSQL.
 */
function lireChamps(donnees: FormData): ChampsJoueur | null {
  const prenom = texte(donnees, "prenom", 60);
  const nom = texte(donnees, "nom", 60);
  const dateNaissance = texte(donnees, "dateNaissance", 10);

  if (prenom.length === 0 || nom.length === 0) return null;
  if (!FORME_DATE.test(dateNaissance)) return null;
  // Une date de naissance future est refusée ici ET par la base.
  if (dateNaissance >= new Date().toISOString().slice(0, 10)) return null;

  const postes = donnees.getAll("postes").filter((valeur): valeur is Poste => estPoste(valeur));
  if (postes.length === 0 || postes.length > 4) return null;

  const brutPied = donnees.get("piedFort");
  const piedFort: PiedFort = estPiedFort(brutPied) ? brutPied : "droit";

  const brutNumero = texte(donnees, "numero", 3);
  let numero: number | null = null;
  if (brutNumero.length > 0) {
    const lu = Number(brutNumero);
    if (!Number.isInteger(lu) || lu < 1 || lu > 99) return null;
    numero = lu;
  }

  const representantNom = texte(donnees, "representantLegalNom", 120);
  const representantContact = texte(donnees, "representantLegalContact", 180);

  return {
    prenom,
    nom,
    dateNaissance,
    postes,
    piedFort,
    numero,
    consentementDonnees: donnees.get("consentementDonnees") !== null,
    representantLegalNom: representantNom.length > 0 ? representantNom : null,
    representantLegalContact: representantContact.length > 0 ? representantContact : null,
    consentementRepresentant: donnees.get("consentementRepresentant") !== null,
  };
}

// ---------------------------------------------------------------------------

export async function creerFiche(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const champs = lireChamps(donnees);
  if (champs === null) retour("/joueurs/nouveau", "FICHE_JOUEUR_INVALIDE");

  const equipeId = texte(donnees, "equipeId", 40);

  let identifiant: string;
  try {
    identifiant = await creerJoueur(clubId, champs, equipeId.length > 0 ? equipeId : null);
  } catch (souci) {
    retour("/joueurs/nouveau", codeDe(souci));
  }

  retour(`/joueurs/${identifiant}`, undefined, "enregistre=1");
}

export async function enregistrerFiche(donnees: FormData): Promise<void> {
  const joueurId = texte(donnees, "joueurId", 40);
  const champs = lireChamps(donnees);
  if (champs === null) retour(`/joueurs/${joueurId}`, "FICHE_JOUEUR_INVALIDE", "modifier=1");

  const fiche = await lireJoueur(joueurId);
  if (fiche === null) retour("/effectif", "ACCES_REFUSE");

  try {
    await modifierJoueur(joueurId, champs, fiche.joueur);
  } catch (souci) {
    retour(`/joueurs/${joueurId}`, codeDe(souci), "modifier=1");
  }

  retour(`/joueurs/${joueurId}`, undefined, "enregistre=1");
}

export async function supprimerFiche(donnees: FormData): Promise<void> {
  const joueurId = texte(donnees, "joueurId", 40);
  try {
    await supprimerJoueur(joueurId);
  } catch (souci) {
    retour(`/joueurs/${joueurId}`, codeDe(souci));
  }
  retour("/effectif");
}

export async function rattacher(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const joueurId = texte(donnees, "joueurId", 40);
  const equipeId = texte(donnees, "equipeId", 40);
  if (equipeId.length === 0) retour(`/joueurs/${joueurId}`);

  try {
    await rattacherEquipe(clubId, joueurId, equipeId);
  } catch (souci) {
    retour(`/joueurs/${joueurId}`, codeDe(souci));
  }
  retour(`/joueurs/${joueurId}`);
}

export async function detacher(donnees: FormData): Promise<void> {
  const joueurId = texte(donnees, "joueurId", 40);
  const rattachementId = texte(donnees, "rattachementId", 40);
  try {
    await detacherEquipe(rattachementId);
  } catch (souci) {
    retour(`/joueurs/${joueurId}`, codeDe(souci));
  }
  retour(`/joueurs/${joueurId}`);
}

/**
 * Lie la fiche au compte d'un membre du club, ou l'en détache (champ vide).
 * Toute la vérification est faite par la base (D34) : on ne décide rien ici.
 */
export async function lierCompte(donnees: FormData): Promise<void> {
  const joueurId = texte(donnees, "joueurId", 40);
  const compteId = texte(donnees, "compteId", 40);

  try {
    await rattacherCompte(joueurId, compteId.length > 0 ? compteId : null);
  } catch (souci) {
    retour(`/joueurs/${joueurId}`, codeDe(souci));
  }
  retour(`/joueurs/${joueurId}`, undefined, "enregistre=1");
}

/** Aide au développement : remplir un club vide avec des joueurs inventés. */
export async function remplirDemonstration(): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  try {
    await remplirEffectifFictif(clubId);
  } catch (souci) {
    retour("/effectif", codeDe(souci));
  }
  retour("/effectif");
}
