"use server";

/**
 * Les actions de l'espace supporter (D86, D87) :
 *   · rejoindre l'espace (case 15 ans), suivre un club, en changer ;
 *   · supprimer son compte de supporter ;
 *   · publier ou retirer l'espace (le responsable : la base vérifie) ;
 *   · demander la validation du club, et la donner (un validateur) (D112) ;
 *   · l'accord du joueur pour que son nom paraisse (la base vérifie l'âge).
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { destinationDuSupporter } from "@/lib/club/destination";
import { codeDe } from "@/lib/club/erreurs";
import { deciderValidation, demanderValidation } from "@/lib/club/validation";
import { lireClubActif } from "@/lib/club/session";
import { clientServeur } from "@/lib/supabase/serveur";

import { exigerModuleAction } from "@/lib/modules/acces";
import { lireIdentifiantClub } from "./calculs";
import {
  accepterNomPublic,
  devenirSupporter,
  publierEspaceSupporter,
  suivreClub,
  supprimerMonCompteSupporter,
} from "./depot";

export async function rejoindreEspaceSupporter(donnees: FormData): Promise<void> {
  try {
    await devenirSupporter(donnees.get("quinzeAns") === "1");
  } catch (souci) {
    redirect(`/supporter?erreur=${codeDe(souci)}`);
  }
  revalidatePath("/", "layout");
  // Venu par un lien (un Short partagé, D89) : on y retourne, s'il mène dans l'espace supporter.
  const suite = donnees.get("suite");
  redirect(destinationDuSupporter(typeof suite === "string" ? suite : null, "/supporter/choisir"));
}

export async function suivreClubAction(donnees: FormData): Promise<void> {
  const brut = donnees.get("clubId");
  const clubId = lireIdentifiantClub(typeof brut === "string" ? brut : null);
  if (clubId === null) redirect("/supporter/choisir");
  try {
    await suivreClub(clubId);
  } catch (souci) {
    redirect(`/supporter/choisir?erreur=${codeDe(souci)}`);
  }
  revalidatePath("/", "layout");
  redirect(`/supporter/${clubId}`);
}

export async function changerDeClub(): Promise<void> {
  try {
    await suivreClub(null);
  } catch (souci) {
    redirect(`/supporter/choisir?erreur=${codeDe(souci)}`);
  }
  revalidatePath("/", "layout");
  redirect("/supporter/choisir");
}

export async function supprimerMonCompte(donnees: FormData): Promise<void> {
  if (donnees.get("confirmer") !== "1") redirect("/supporter/compte?erreur=INATTENDUE#supprimer");
  try {
    await supprimerMonCompteSupporter();
  } catch (souci) {
    redirect(`/supporter/compte?erreur=${codeDe(souci)}#supprimer`);
  }
  // Le compte n'existe plus : on efface aussi la session de ce navigateur.
  const supabase = await clientServeur();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/connexion?supprime=1");
}

export async function basculerEspaceSupporter(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) redirect("/club/parametres?erreur=MODULE_FERME#espace-supporter");
  const { clubId } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  const publie = donnees.get("publie") === "1";
  try {
    await publierEspaceSupporter(clubId, publie);
  } catch (souci) {
    revalidatePath("/club/parametres");
    redirect(`/club/parametres?erreur=${codeDe(souci)}#espace-supporter`);
  }
  revalidatePath("/club/parametres");
  redirect(`/club/parametres?supporter=${publie ? "publie" : "retire"}#espace-supporter`);
}

/** Le responsable demande la validation de son club, avant sa première publication (D112). */
export async function demanderValidationClub(): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) redirect("/club/parametres?erreur=MODULE_FERME#espace-supporter");
  const { clubId } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  try {
    await demanderValidation(clubId);
  } catch (souci) {
    revalidatePath("/club/parametres");
    redirect(`/club/parametres?erreur=${codeDe(souci)}#espace-supporter`);
  }
  revalidatePath("/club/parametres");
  redirect("/club/parametres?supporter=demande#espace-supporter");
}

/** Un validateur de CLUB XI valide ou refuse un club. La base vérifie qu'il l'est. */
export async function deciderClub(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) redirect("/club/parametres?erreur=MODULE_FERME");
  const brut = donnees.get("clubId");
  const clubId = lireIdentifiantClub(typeof brut === "string" ? brut : null);
  const choix = donnees.get("valide");
  if (clubId === null || (choix !== "1" && choix !== "0")) redirect("/club/parametres?erreur=INATTENDUE");
  const valide = choix === "1";
  try {
    await deciderValidation(clubId, valide, {
      nom: String(donnees.get("nom") ?? ""),
      numero: String(donnees.get("numero") ?? ""),
    });
  } catch (souci) {
    revalidatePath("/club/parametres");
    redirect(`/club/parametres?erreur=${codeDe(souci)}`);
  }
  revalidatePath("/club/parametres");
  redirect(`/club/parametres?validation=${valide ? "valide" : "refuse"}#clubs-a-valider`);
}

export async function enregistrerAccordNomPublic(donnees: FormData): Promise<void> {
  const accord = donnees.get("accord") === "1";
  // Donner : module ouvert seulement. Retirer : toujours permis (RGPD, D104) ;
  // la base vérifie que c'est bien le titulaire de la fiche.
  if (accord && (await exigerModuleAction("evolution")) === null) redirect("/evolution?onglet=profil&erreur=MODULE_FERME#accord-supporter");
  const brut = donnees.get("joueurId");
  const joueurId = lireIdentifiantClub(typeof brut === "string" ? brut : null);
  if (joueurId === null) redirect("/evolution?onglet=profil&erreur=INATTENDUE#accord-supporter");
  try {
    await accepterNomPublic(joueurId, accord);
  } catch (souci) {
    revalidatePath("/evolution");
    redirect(`/evolution?onglet=profil&erreur=${codeDe(souci)}#accord-supporter`);
  }
  revalidatePath("/evolution");
  redirect("/evolution?onglet=profil&accord=1#accord-supporter");
}
