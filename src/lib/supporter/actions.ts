"use server";

/**
 * Les actions de l'espace supporter (D86) :
 *   · choisir son club (un cookie, sans compte) ;
 *   · publier ou retirer l'espace (le responsable : la base vérifie) ;
 *   · l'accord du joueur pour que son nom paraisse (la base vérifie l'âge).
 */

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { codeDe } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";

import { COOKIE_CLUB_FAVORI, lireIdentifiantClub } from "./calculs";
import { accepterNomPublic, publierEspaceSupporter } from "./depot";

/** Un an : le supporter n'a pas à rechoisir son club à chaque visite. */
const UN_AN = 60 * 60 * 24 * 365;

export async function choisirClub(donnees: FormData): Promise<void> {
  const brut = donnees.get("clubId");
  const clubId = lireIdentifiantClub(typeof brut === "string" ? brut : null);
  if (clubId === null) redirect("/supporter");
  const reserve = await cookies();
  reserve.set(COOKIE_CLUB_FAVORI, clubId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UN_AN,
  });
  redirect(`/supporter/${clubId}`);
}

export async function changerDeClub(): Promise<void> {
  const reserve = await cookies();
  reserve.delete(COOKIE_CLUB_FAVORI);
  redirect("/supporter?choisir=1");
}

export async function basculerEspaceSupporter(donnees: FormData): Promise<void> {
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

export async function enregistrerAccordNomPublic(donnees: FormData): Promise<void> {
  const accord = donnees.get("accord") === "1";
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
