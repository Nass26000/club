"use server";

/**
 * Les actions de la maquette de XI Quête (D79) : les mêmes opérations que la
 * vraie page, sur le joueur fictif gardé en mémoire (D20, D21).
 */

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";

import { accesRapideActif } from "@/lib/comptes/demo";

import {
  ajouterTestQueteDemo,
  changerVisibiliteDemo,
  creerProfilQueteDemo,
  effacerQueteDemo,
  enregistrerJourneeQueteDemo,
  lireQueteDemo,
  supprimerJourneeQueteDemo,
} from "@/lib/donnees/depot";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import {
  annulerJournee,
  changerVisibilite,
  commencer,
  effacerTout,
  type IssueQuete,
  type MagasinQuete,
  poserRepos,
  refaireTest,
  validerQuete,
} from "@/lib/quete/operations";

const PAGE = "/demo/quete";

const MAGASIN: MagasinQuete = {
  lire: lireQueteDemo,
  creerProfil: creerProfilQueteDemo,
  ajouterTest: ajouterTestQueteDemo,
  enregistrerJournee: enregistrerJourneeQueteDemo,
  supprimerJournee: supprimerJourneeQueteDemo,
  effacerTout: effacerQueteDemo,
  changerVisibilite: changerVisibiliteDemo,
};

async function executer(
  operation: (magasin: MagasinQuete) => Promise<IssueQuete>,
  onglet: string
): Promise<void> {
  // La démonstration est fermée sans l'interrupteur (D105) : ses actions aussi.
  if (!accesRapideActif()) notFound();
  const issue = await operation(MAGASIN);
  revalidatePath(PAGE);
  redirect(`${PAGE}?onglet=${onglet}&issue=${issue}`);
}

export async function validerLaQueteDemo(formulaire: FormData): Promise<void> {
  await executer((m) => validerQuete(m, formulaire, aujourdhuiAParis()), "aujourdhui");
}

export async function poserUnReposDemo(formulaire: FormData): Promise<void> {
  await executer((m) => poserRepos(m, formulaire, aujourdhuiAParis()), "aujourdhui");
}

export async function annulerUneJourneeDemo(formulaire: FormData): Promise<void> {
  await executer((m) => annulerJournee(m, formulaire), "aujourdhui");
}

export async function commencerLaQueteDemo(formulaire: FormData): Promise<void> {
  await executer((m) => commencer(m, formulaire), "aujourdhui");
}

export async function refaireLeTestDemo(formulaire: FormData): Promise<void> {
  await executer((m) => refaireTest(m, formulaire), "progression");
}

export async function effacerLaQueteDemo(formulaire: FormData): Promise<void> {
  await executer((m) => effacerTout(m, formulaire), "aujourdhui");
}

export async function changerMaVisibiliteDemo(formulaire: FormData): Promise<void> {
  await executer((m) => changerVisibilite(m, formulaire), "progression");
}
