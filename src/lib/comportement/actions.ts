"use server";

/**
 * Les actions des événements de comportement (D100). Elles revérifient la
 * forme de ce qui arrive, puis laissent la BASE décider du droit : seul le
 * staff du joueur écrit et efface (RLS, migration 0024). Le club est celui de
 * la session, jamais celui qu'enverrait l'écran.
 */

import { revalidatePath } from "next/cache";

import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { estIdentifiant } from "@/lib/forme";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";

import { exigerModuleAction } from "@/lib/modules/acces";
import { effacerEvenementComportement, ecrireEvenementComportement } from "./depot";
import { debutDeLaPeriode } from "./score";
import { estTypeEvenement, LONGUEUR_DESCRIPTION } from "./types";

export type ResultatEvenement = { ok: true } | { ok: false; code: CodeErreurBase };

export async function ajouterEvenementAction(entree: {
  id: unknown;
  joueurId: unknown;
  type: unknown;
  date: unknown;
  description: unknown;
}): Promise<ResultatEvenement> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  const { clubId } = await lireClubActif();
  if (clubId === null) return { ok: false, code: "AUCUN_CLUB_ACTIF" };
  const description = typeof entree.description === "string" ? entree.description.trim() : "";
  if (
    !estIdentifiant(entree.id) ||
    !estIdentifiant(entree.joueurId) ||
    !estTypeEvenement(entree.type) ||
    description.length === 0 ||
    description.length > LONGUEUR_DESCRIPTION
  ) {
    return { ok: false, code: "COMPORTEMENT_INVALIDE" };
  }
  const aujourdhui = aujourdhuiAParis();
  const date = typeof entree.date === "string" ? entree.date : "";
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(date) || date > aujourdhui || date < debutDeLaPeriode(aujourdhui)) {
    return { ok: false, code: "COMPORTEMENT_DATE" };
  }
  try {
    await ecrireEvenementComportement({
      id: entree.id,
      clubId,
      joueurId: entree.joueurId,
      type: entree.type,
      date,
      description,
    });
  } catch (souci) {
    return { ok: false, code: codeDe(souci) };
  }
  revalidatePath("/effectif");
  return { ok: true };
}

export async function effacerEvenementAction(id: unknown): Promise<ResultatEvenement> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  if (!estIdentifiant(id)) return { ok: false, code: "COMPORTEMENT_INVALIDE" };
  try {
    const efface = await effacerEvenementComportement(id);
    if (!efface) return { ok: false, code: "ACCES_REFUSE" };
  } catch (souci) {
    return { ok: false, code: codeDe(souci) };
  }
  revalidatePath("/effectif");
  return { ok: true };
}
