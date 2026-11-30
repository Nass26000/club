"use server";

/**
 * Actions serveur des exercices du coach (D75) : créer, supprimer.
 * On relit la forme ici ; la base décide du droit (RLS) et revérifie les bornes.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { estErreurBase, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";

import { creerExercice, supprimerExercice } from "./depot";
import { lireExerciceSaisi } from "./saisie";
import { estStaff } from "./types";

const LISTE = "/entrainement/exercices";
const FORMULAIRE = "/entrainement/exercices/nouveau";
const FORME_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

function codeDe(souci: unknown): CodeErreurBase {
  return estErreurBase(souci) ? souci.code : "INATTENDUE";
}

export async function creerUnExercice(donnees: FormData): Promise<void> {
  const { clubId, contexte } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  if (!estStaff(contexte.active?.role)) redirect("/entrainement");

  const saisi = lireExerciceSaisi(donnees);
  if (saisi === null) redirect(`${FORMULAIRE}?erreur=EXERCICE_INVALIDE`);

  let erreur: CodeErreurBase | null = null;
  try {
    await creerExercice(clubId, saisi);
  } catch (souci) {
    erreur = codeDe(souci);
  }
  // `redirect` lève une exception : jamais à l'intérieur du `try`.
  if (erreur !== null) redirect(`${FORMULAIRE}?erreur=${erreur}`);

  revalidatePath(LISTE);
  redirect(`${LISTE}?enregistre=1&filtre=mes`);
}

export async function supprimerUnExercice(donnees: FormData): Promise<void> {
  const id = donnees.get("id");
  if (typeof id !== "string" || !FORME_ID.test(id)) redirect(`${LISTE}?erreur=ACCES_REFUSE`);

  let erreur: CodeErreurBase | null = null;
  try {
    await supprimerExercice(id);
  } catch (souci) {
    erreur = codeDe(souci);
  }
  if (erreur !== null) redirect(`${LISTE}?erreur=${erreur}&filtre=mes`);

  revalidatePath(LISTE);
  redirect(`${LISTE}?supprime=1&filtre=mes`);
}
