"use server";

/**
 * La grille Autorisations (D104) : fermer ou rouvrir un module pour une
 * colonne. Le responsable seul ; la grille ne peut que fermer sous le plafond
 * du registre (`peutBasculer`). La base revérifie (RLS de la 0025).
 */

import { revalidatePath } from "next/cache";

import { estErreurBase } from "@/lib/club/erreurs";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { textes } from "@/textes/fr";

import { lireAcces } from "./acces";
import { fermerModule, ouvrirModule } from "./depot";
import { estColonne, peutBasculer } from "./registre";

export async function basculerModule(
  module: string,
  colonne: string,
  ouvert: boolean
): Promise<{ ok: true } | { ok: false; message: string }> {
  const acces = await lireAcces();
  if (acces === null || acces.qui !== "admin" || acces.clubId === null) {
    return { ok: false, message: textes.acces.bascule.refusee };
  }
  if (typeof module !== "string" || typeof colonne !== "string" || typeof ouvert !== "boolean") {
    return { ok: false, message: textes.acces.bascule.refusee };
  }
  if (!peutBasculer(module, colonne) || !estColonne(colonne)) {
    return { ok: false, message: textes.acces.bascule.verrouillee };
  }
  try {
    if (ouvert) await ouvrirModule(acces.clubId, module, colonne);
    else await fermerModule(acces.clubId, module, colonne);
  } catch (souci) {
    return {
      ok: false,
      message: estErreurBase(souci) ? messageErreurBase(souci.code) : messageErreur(souci),
    };
  }
  revalidatePath("/club/autorisations");
  // Le menu de chacun se recalcule à la navigation suivante.
  revalidatePath("/", "layout");
  return { ok: true };
}
