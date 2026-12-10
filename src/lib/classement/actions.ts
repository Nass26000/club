"use server";

/**
 * L'action « Mettre à jour le classement » (D85). Elle lit et borne le
 * formulaire, puis laisse la BASE décider du droit d'écrire : un joueur ou un
 * entraîneur qui enverrait ce formulaire serait refusé par la RLS.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";

import { exigerModuleAction } from "@/lib/modules/acces";
import { lireSaisieClassement } from "./calculs";
import { enregistrerClassement } from "./depot";

const FORME_ID = /^[0-9a-f-]{36}$/iu;

function retour(chemin: string, erreur?: CodeErreurBase): never {
  revalidatePath("/classement");
  redirect(erreur === undefined ? chemin : `${chemin}${chemin.includes("?") ? "&" : "?"}erreur=${erreur}`);
}

export async function mettreAJourClassement(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("classement")) === null) retour("/classement", "MODULE_FERME");
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/accueil");

  const brutEquipe = donnees.get("equipeId");
  const equipeId = typeof brutEquipe === "string" && FORME_ID.test(brutEquipe) ? brutEquipe : null;
  if (equipeId === null) retour("/classement", "INATTENDUE");

  const formulaire = `/classement/modifier?equipe=${equipeId}`;
  const nombre = Number(donnees.get("rangees"));
  const saisie = lireSaisieClassement(donnees, Number.isFinite(nombre) ? nombre : 0);
  if (saisie === null) retour(formulaire, "CLASSEMENT_INVALIDE");

  try {
    await enregistrerClassement(equipeId, saisie);
  } catch (souci) {
    retour(formulaire, codeDe(souci));
  }
  retour(`/classement?equipe=${equipeId}&enregistre=1`);
}
