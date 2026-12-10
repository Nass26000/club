"use server";

/**
 * Les actions des Shorts du club (D89) :
 *   · le responsable prépare un Short, le met en ligne une fois le fichier
 *     déposé depuis son téléphone, ou le retire ;
 *   · quiconque voit le Short (membre du club, supporter, membre d'un autre
 *     club si le club est publié : D92) aime ou n'aime plus.
 * La base vérifie chaque fois le rôle (migration 0020) ; le club du
 * responsable est celui de sa session, jamais celui qu'enverrait l'écran.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { codeDe } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { lireIdentifiantClub } from "@/lib/supporter/calculs";

import { exigerModuleAction } from "@/lib/modules/acces";
import { aimerShort, deplacerShort, preparerShort, publierShort, retirerShort } from "./depot";
import { typeDeLaVideo, verifierVideo } from "./regles";
import { estDestinationShort, type ResultatShort } from "./types";

export async function preparerShortAction(entree: {
  id: string;
  type: string;
  nom: string;
  poids: number;
  duree: number;
  accord: boolean;
}): Promise<ResultatShort> {
  if ((await exigerModuleAction("shorts-club")) === null) return { ok: false, code: "MODULE_FERME" };
  const id = lireIdentifiantClub(entree.id);
  const { clubId, estResponsable } = await lireClubActif();
  if (id === null || clubId === null || !estResponsable) return { ok: false, code: "ACCES_REFUSE" };
  if (!entree.accord) return { ok: false, code: "SHORT_ACCORD_IMAGE" };
  const type = typeDeLaVideo(entree.type, entree.nom);
  const refus = verifierVideo({ type, poids: entree.poids, duree: entree.duree });
  if (refus !== null || type === null) return { ok: false, code: refus ?? "SHORT_FORMAT" };
  try {
    const chemin = await preparerShort({
      clubId,
      id,
      type,
      poids: entree.poids,
      duree: entree.duree,
      accord: true,
    });
    return { ok: true, chemin };
  } catch (souci) {
    return { ok: false, code: codeDe(souci) };
  }
}

/** Met en ligne dans l'onglet choisi : « club » ou « tous » (D99), jamais les deux. */
export async function mettreEnLigneShortAction(
  brut: string,
  destination: string
): Promise<ResultatShort> {
  if ((await exigerModuleAction("shorts-club")) === null) return { ok: false, code: "MODULE_FERME" };
  const id = lireIdentifiantClub(brut);
  if (id === null) return { ok: false, code: "ACCES_REFUSE" };
  if (!estDestinationShort(destination)) return { ok: false, code: "SHORT_DESTINATION" };
  try {
    await publierShort(id, destination);
  } catch (souci) {
    return { ok: false, code: codeDe(souci) };
  }
  revalidatePath("/club/shorts");
  revalidatePath("/shorts");
  return { ok: true };
}

export async function retirerShortAction(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("shorts-club")) === null) redirect("/club/shorts?erreur=MODULE_FERME");
  const brut = donnees.get("id");
  const id = lireIdentifiantClub(typeof brut === "string" ? brut : null);
  if (id === null) redirect("/club/shorts");
  try {
    await retirerShort(id);
  } catch (souci) {
    redirect(`/club/shorts?erreur=${codeDe(souci)}`);
  }
  revalidatePath("/club/shorts");
  revalidatePath("/shorts");
  redirect("/club/shorts?message=retire");
}

/** Le responsable change un Short d'onglet (D99). */
export async function deplacerShortAction(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("shorts-club")) === null) redirect("/club/shorts?erreur=MODULE_FERME");
  const brut = donnees.get("id");
  const id = lireIdentifiantClub(typeof brut === "string" ? brut : null);
  const destination = donnees.get("destination");
  if (id === null || !estDestinationShort(destination)) redirect("/club/shorts");
  try {
    await deplacerShort(id, destination);
  } catch (souci) {
    redirect(`/club/shorts?erreur=${codeDe(souci)}`);
  }
  revalidatePath("/club/shorts");
  revalidatePath("/shorts");
  redirect("/club/shorts?message=deplace");
}

export async function aimerShortAction(brut: string, aime: boolean): Promise<ResultatShort> {
  if ((await exigerModuleAction("shorts")) === null) return { ok: false, code: "MODULE_FERME" };
  const id = lireIdentifiantClub(brut);
  if (id === null) return { ok: false, code: "ACCES_REFUSE" };
  try {
    await aimerShort(id, aime);
  } catch (souci) {
    return { ok: false, code: codeDe(souci) };
  }
  return { ok: true };
}
