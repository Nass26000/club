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
import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { texte } from "@/lib/evaluation/formulaire";

import {
  choisirMaFiche,
  detacherEquipe,
  enregistrerConsentementPartage,
  lireJoueur,
  modifierJoueur,
  rattacherCompte,
  rattacherEquipe,
} from "./depot";
import { exigerModuleAction, moduleDeLaFiche } from "@/lib/modules/acces";
import { remplirEffectifFictif } from "./demonstration";
import { lireChamps } from "./saisie";

function retour(chemin: string, erreur?: CodeErreurBase, extra?: string): never {
  const parties: string[] = [];
  if (erreur !== undefined) parties.push(`erreur=${erreur}`);
  if (extra !== undefined) parties.push(extra);
  revalidatePath(chemin);
  redirect(parties.length === 0 ? chemin : `${chemin}?${parties.join("&")}`);
}

/** La date du jour, pour borner la saisie exactement comme la base. */
function aujourdhui(): string {
  return new Date().toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------

export async function enregistrerFiche(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction(await moduleDeLaFiche())) === null) retour("/accueil", "MODULE_FERME");
  const joueurId = texte(donnees, "joueurId", 40);
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/accueil");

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

export async function rattacher(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction(await moduleDeLaFiche())) === null) retour("/accueil", "MODULE_FERME");
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/accueil");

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
  if ((await exigerModuleAction(await moduleDeLaFiche())) === null) retour("/accueil", "MODULE_FERME");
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
  if ((await exigerModuleAction(await moduleDeLaFiche())) === null) retour("/accueil", "MODULE_FERME");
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
  const accepte = donnees.get("accepte") === "1";
  // Donner : module ouvert seulement. Retirer : toujours permis (RGPD, D104).
  if (accepte && (await exigerModuleAction(await moduleDeLaFiche())) === null) retour("/accueil", "MODULE_FERME");
  const joueurId = texte(donnees, "joueurId", 40);
  // Le formulaire du profil d'Évolution (module fermé) y revient : la fiche, elle, est fermée.
  const versProfil = !accepte && donnees.get("retour") === "profil";

  try {
    await enregistrerConsentementPartage(joueurId, accepte);
  } catch (souci) {
    if (versProfil) retour("/evolution", codeDe(souci), "onglet=profil");
    retour(`/joueurs/${joueurId}`, codeDe(souci));
  }
  if (versProfil) retour("/evolution", undefined, "onglet=profil&accord=1");
  retour(`/joueurs/${joueurId}`, undefined, "enregistre=1");
}

/**
 * « Qui es-tu ? » (D135) : le joueur relie son compte à la fiche qu'il choisit.
 * Pas de garde de module : ce n'est pas un module, c'est l'entrée dans le club
 * (comme l'invitation). La base décide seule et journalise (0033).
 */
export async function choisirMaFicheAction(donnees: FormData): Promise<void> {
  const joueurId = texte(donnees, "joueurId", 40);
  try {
    await choisirMaFiche(joueurId);
  } catch (souci) {
    retour("/qui-es-tu", codeDe(souci));
  }
  revalidatePath("/", "layout");
  retour("/accueil");
}

/** Aide au développement : remplir un club vide avec des joueurs inventés. */
export async function remplirDemonstration(): Promise<void> {
  if ((await exigerModuleAction("effectif")) === null) retour("/effectif", "MODULE_FERME", "onglet=liste");
  // Jamais de joueurs inventés en production : le bouton n'y est pas, et
  // l'action refuse aussi un appel direct.
  if (process.env.NODE_ENV === "production") retour("/effectif", "ACCES_REFUSE", "onglet=liste");
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/accueil");

  try {
    await remplirEffectifFictif(clubId);
  } catch (souci) {
    retour("/effectif", codeDe(souci), "onglet=liste");
  }
  retour("/effectif", undefined, "onglet=liste");
}
