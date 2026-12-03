"use server";

/**
 * Actions serveur de l'onglet Santé (D83) sur la vraie base. Réservées au
 * joueur : l'écran ne propose rien d'autre au staff, et la base refuse de toute
 * façon (RLS de la migration 0015 : chaque ligne est à son joueur, et à lui seul).
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";

import * as depot from "./depot";
import {
  activerSante,
  ajouterRepas,
  changerTaille,
  effacerSante,
  enregistrerPas,
  enregistrerPoids,
  type IssueSante,
  type MagasinSante,
  supprimerRepas,
} from "./operations";

const PAGE = "/quete";

function magasin(clubId: string): MagasinSante {
  return {
    async lire() {
      const lecture = await depot.lireSante(clubId);
      return lecture.etat === "pret" ? lecture.donnees : null;
    },
    activer: (taille) => depot.activerSante(clubId, taille),
    changerTaille: (taille) => depot.changerTaille(clubId, taille),
    ajouterRepas: (repas) => depot.ajouterRepas(clubId, repas),
    supprimerRepas: (id) => depot.supprimerRepas(clubId, id),
    enregistrerPoids: (poids) => depot.enregistrerPoids(clubId, poids),
    enregistrerPas: (pas) => depot.enregistrerPas(clubId, pas),
    effacerTout: () => depot.effacerMaSante(clubId),
  };
}

async function executer(operation: (magasin: MagasinSante) => Promise<IssueSante>): Promise<void> {
  const { clubId, contexte } = await lireClubActif();
  if (clubId === null) redirect("/accueil");
  if (contexte.active?.role !== "joueur") redirect(`${PAGE}?erreur=reserve-joueur`);

  let issue: IssueSante | null = null;
  let erreur: CodeErreurBase | null = null;
  try {
    issue = await operation(magasin(clubId));
  } catch (souci) {
    erreur = codeDe(souci);
  }
  // `redirect` lève une exception : jamais à l'intérieur du `try`.
  if (erreur !== null) redirect(`${PAGE}?onglet=sante&erreur=${erreur}`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?onglet=sante&issue=${issue ?? "sante-annule"}`);
}

export async function activerMaSante(formulaire: FormData): Promise<void> {
  await executer((m) => activerSante(m, formulaire));
}

export async function changerMaTaille(formulaire: FormData): Promise<void> {
  await executer((m) => changerTaille(m, formulaire));
}

export async function ajouterUnRepas(formulaire: FormData): Promise<void> {
  await executer((m) => ajouterRepas(m, formulaire, aujourdhuiAParis()));
}

export async function supprimerUnRepas(formulaire: FormData): Promise<void> {
  await executer((m) => supprimerRepas(m, formulaire));
}

export async function enregistrerMonPoids(formulaire: FormData): Promise<void> {
  await executer((m) => enregistrerPoids(m, formulaire, aujourdhuiAParis()));
}

export async function enregistrerMesPas(formulaire: FormData): Promise<void> {
  await executer((m) => enregistrerPas(m, formulaire, aujourdhuiAParis()));
}

export async function effacerMaSanteAction(formulaire: FormData): Promise<void> {
  await executer((m) => effacerSante(m, formulaire));
}
