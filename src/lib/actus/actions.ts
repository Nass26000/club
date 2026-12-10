"use server";

/** Les gestes du staff sur les actus du club (D87). La base vérifie le rôle. */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { codeDe } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { lireIdentifiantClub } from "@/lib/supporter/calculs";

import { exigerModuleAction } from "@/lib/modules/acces";
import { changerEtatActu, creerActu, supprimerActu } from "./depot";
import { TEXTE_MAX, TITRE_MAX } from "./types";

function texteDe(donnees: FormData, cle: string): string {
  const brut = donnees.get(cle);
  return typeof brut === "string" ? brut.trim() : "";
}

export async function enregistrerActu(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("actus")) === null) redirect("/club/actus?erreur=MODULE_FERME");
  const { clubId } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  const titre = texteDe(donnees, "titre");
  const texte = texteDe(donnees, "texte");
  if (titre === "" || texte === "" || titre.length > TITRE_MAX || texte.length > TEXTE_MAX) {
    redirect("/club/actus?erreur=ACTU_INVALIDE#nouvelle-actu");
  }
  try {
    await creerActu(clubId, titre, texte, donnees.get("publier") === "1");
  } catch (souci) {
    redirect(`/club/actus?erreur=${codeDe(souci)}#nouvelle-actu`);
  }
  revalidatePath("/club/actus");
  redirect("/club/actus?fait=enregistree");
}

export async function gesteSurActu(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("actus")) === null) redirect("/club/actus?erreur=MODULE_FERME");
  const { clubId } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  const brut = donnees.get("actuId");
  const actuId = lireIdentifiantClub(typeof brut === "string" ? brut : null);
  const geste = donnees.get("geste");
  if (actuId === null || (geste !== "publier" && geste !== "archiver" && geste !== "supprimer")) {
    redirect("/club/actus?erreur=INATTENDUE");
  }
  try {
    if (geste === "supprimer") await supprimerActu(clubId, actuId);
    else await changerEtatActu(clubId, actuId, geste);
  } catch (souci) {
    redirect(`/club/actus?erreur=${codeDe(souci)}`);
  }
  revalidatePath("/club/actus");
  redirect(`/club/actus?fait=${geste === "supprimer" ? "supprimee" : "modifiee"}`);
}
