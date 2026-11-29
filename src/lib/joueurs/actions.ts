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
  deposerPhotoJoueur,
  detacherEquipe,
  enregistrerConsentementPartage,
  lireJoueur,
  modifierJoueur,
  rattacherCompte,
  rattacherEquipe,
  retirerPhotoJoueur,
  supprimerJoueur,
} from "./depot";
import { remplirEffectifFictif } from "./demonstration";
import { lireChamps } from "./saisie";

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

/** La date du jour, pour borner la saisie exactement comme la base. */
function aujourdhui(): string {
  return new Date().toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------

export async function creerFiche(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const champs = lireChamps(donnees, aujourdhui());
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
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const champs = lireChamps(donnees, aujourdhui());
  if (champs === null) retour(`/joueurs/${joueurId}`, "FICHE_JOUEUR_INVALIDE", "modifier=1");

  const fiche = await lireJoueur(joueurId, clubId);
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

/**
 * Le joueur donne — ou retire — son accord pour partager sa carte de résultats.
 * Seul le titulaire de la fiche y arrive : la base refuse tout le monde d'autre
 * (D36), et l'écran n'affiche le bouton qu'à lui.
 */
export async function consentirAuPartage(donnees: FormData): Promise<void> {
  const joueurId = texte(donnees, "joueurId", 40);
  const accepte = donnees.get("accepte") === "1";

  try {
    await enregistrerConsentementPartage(joueurId, accepte);
  } catch (souci) {
    retour(`/joueurs/${joueurId}`, codeDe(souci));
  }
  retour(`/joueurs/${joueurId}`, undefined, "enregistre=1");
}

/** Aide au développement : remplir un club vide avec des joueurs inventés. */
export async function remplirDemonstration(): Promise<void> {
  // Jamais de joueurs inventés en production : le bouton n'y est pas, et
  // l'action refuse aussi un appel direct.
  if (process.env.NODE_ENV === "production") retour("/effectif", "ACCES_REFUSE", "onglet=liste");
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  try {
    await remplirEffectifFictif(clubId);
  } catch (souci) {
    retour("/effectif", codeDe(souci), "onglet=liste");
  }
  retour("/effectif", undefined, "onglet=liste");
}

// ---------------------------------------------------------------------------
// Photo (D65)
// ---------------------------------------------------------------------------

/** 1 Mo : la limite du compartiment. L'écran réduit l'image bien en dessous. */
const TAILLE_MAX_PHOTO = 1024 * 1024;

const IDENTIFIANT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/**
 * Dépose la photo réduite par le navigateur. On n'accepte que du WebP (ou du JPEG) de taille
 * raisonnable : la photo du téléphone (plusieurs Mo) n'arrive jamais telle quelle.
 * Le droit d'écrire est vérifié par la base (politiques du stockage et de la fiche).
 */
export async function changerPhoto(donnees: FormData): Promise<void> {
  const joueurId = texte(donnees, "joueurId", 40);
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const image = donnees.get("photo");
  if (
    !IDENTIFIANT.test(joueurId) ||
    !(image instanceof Blob) ||
    image.size === 0 ||
    image.size > TAILLE_MAX_PHOTO ||
    (image.type !== "image/webp" && image.type !== "image/jpeg")
  ) {
    retour(`/joueurs/${joueurId}`, "FICHE_JOUEUR_INVALIDE");
  }

  try {
    await deposerPhotoJoueur(clubId, joueurId, image);
  } catch (souci) {
    retour(`/joueurs/${joueurId}`, codeDe(souci));
  }
  revalidatePath("/effectif");
  retour(`/joueurs/${joueurId}`, undefined, "photo=1");
}

export async function retirerPhoto(donnees: FormData): Promise<void> {
  const joueurId = texte(donnees, "joueurId", 40);
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");
  if (!IDENTIFIANT.test(joueurId)) retour("/effectif", "ACCES_REFUSE");

  try {
    await retirerPhotoJoueur(clubId, joueurId);
  } catch (souci) {
    retour(`/joueurs/${joueurId}`, codeDe(souci));
  }
  revalidatePath("/effectif");
  retour(`/joueurs/${joueurId}`, undefined, "photo=0");
}
