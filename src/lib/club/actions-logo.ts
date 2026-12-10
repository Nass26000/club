"use server";

/**
 * Déposer ou retirer le logo du club (D110), depuis la fiche du club
 * (Réglages). Le droit est décidé par la base (responsable du club) ; ici, la
 * forme de l'image et l'ouverture du module seulement.
 */

import { revalidatePath } from "next/cache";

import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { exigerModuleAction } from "@/lib/modules/acces";
import { estIdentifiant } from "@/lib/forme";

import { deposerLogoClub, imageDeLogoValide, retirerLogoClub } from "./logo";

export type ResultatLogo = { ok: true } | { ok: false; code: CodeErreurBase };

async function executer(travail: Promise<void>): Promise<ResultatLogo> {
  try {
    await travail;
  } catch (souci) {
    return { ok: false, code: codeDe(souci) };
  }
  // Le nom du club et son logo sont sur presque tous les écrans.
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function envoyerLogo(donnees: FormData): Promise<ResultatLogo> {
  if ((await exigerModuleAction("reglages")) === null) return { ok: false, code: "MODULE_FERME" };
  const { clubId } = await lireClubActif();
  const demande = donnees.get("clubId");
  const image = donnees.get("logo");
  if (clubId === null || !estIdentifiant(demande) || demande !== clubId) {
    return { ok: false, code: "ACCES_REFUSE" };
  }
  if (!imageDeLogoValide(image)) return { ok: false, code: "FICHE_CLUB_INVALIDE" };
  return executer(deposerLogoClub(clubId, image));
}

export async function enleverLogo(clubIdDemande: unknown): Promise<ResultatLogo> {
  if ((await exigerModuleAction("reglages")) === null) return { ok: false, code: "MODULE_FERME" };
  const { clubId } = await lireClubActif();
  if (clubId === null || !estIdentifiant(clubIdDemande) || clubIdDemande !== clubId) {
    return { ok: false, code: "ACCES_REFUSE" };
  }
  return executer(retirerLogoClub(clubId));
}
