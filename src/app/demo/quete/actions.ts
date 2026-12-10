"use server";

/**
 * Les actions de la maquette de XI Quête (D79) : les mêmes opérations que la
 * vraie page, sur le joueur fictif gardé en mémoire (D20, D21).
 */

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";

import { accesRapideActif } from "@/lib/comptes/demo";

import {
  activerSanteDemo,
  ajouterRepasDemo,
  ajouterTestQueteDemo,
  changerTailleDemo,
  changerVisibiliteDemo,
  creerProfilQueteDemo,
  effacerQueteDemo,
  effacerSanteDemo,
  enregistrerPasDemo,
  enregistrerPoidsDemo,
  enregistrerJourneeQueteDemo,
  lireQueteDemo,
  lireSanteDemo,
  accesSanteDemo,
  accordPhotoDemo,
  reserverEstimationDemo,
  supprimerJourneeQueteDemo,
  supprimerRepasDemo,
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
  changerAccordPhoto,
  estimerKcal,
  type ResultatEstimation,
} from "@/lib/sante/operations";
import { estimateurAnthropic, estimationDansLaMaquette } from "@/lib/sante/estimation";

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

// ------------------------------------------------------------------ Santé (D83)

const MAGASIN_SANTE: MagasinSante = {
  lire: lireSanteDemo,
  acces: accesSanteDemo,
  accordPhoto: accordPhotoDemo,
  reserverEstimation: reserverEstimationDemo,
  activer: activerSanteDemo,
  changerTaille: changerTailleDemo,
  ajouterRepas: ajouterRepasDemo,
  supprimerRepas: supprimerRepasDemo,
  enregistrerPoids: enregistrerPoidsDemo,
  enregistrerPas: enregistrerPasDemo,
  effacerTout: effacerSanteDemo,
};

async function executerSante(operation: (magasin: MagasinSante) => Promise<IssueSante>): Promise<void> {
  if (!accesRapideActif()) notFound();
  const issue = await operation(MAGASIN_SANTE);
  revalidatePath(PAGE);
  redirect(`${PAGE}?onglet=sante&issue=${issue}`);
}

export async function activerMaSanteDemo(formulaire: FormData): Promise<void> {
  await executerSante((m) => activerSante(m, formulaire));
}

export async function changerMaTailleDemo(formulaire: FormData): Promise<void> {
  await executerSante((m) => changerTaille(m, formulaire));
}

export async function ajouterUnRepasDemo(formulaire: FormData): Promise<void> {
  await executerSante((m) => ajouterRepas(m, formulaire, aujourdhuiAParis()));
}

export async function supprimerUnRepasDemo(formulaire: FormData): Promise<void> {
  await executerSante((m) => supprimerRepas(m, formulaire));
}

export async function enregistrerMonPoidsDemo(formulaire: FormData): Promise<void> {
  await executerSante((m) => enregistrerPoids(m, formulaire, aujourdhuiAParis()));
}

export async function enregistrerMesPasDemo(formulaire: FormData): Promise<void> {
  await executerSante((m) => enregistrerPas(m, formulaire, aujourdhuiAParis()));
}

export async function effacerMaSanteDemo(formulaire: FormData): Promise<void> {
  await executerSante((m) => effacerSante(m, formulaire));
}

export async function changerMonAccordPhotoDemo(formulaire: FormData): Promise<void> {
  await executerSante((m) => changerAccordPhoto(m, formulaire));
}

/**
 * Dans la maquette, la photo peut être estimée EN LOCAL seulement (clé posée,
 * hors production) : c'est le moyen d'essayer avant la migration 0015. Même
 * accord, plafond de 8 par jour pour toute la maquette, rien de gardé. En
 * production, l'action refuse aussi un appel direct.
 */
export async function estimerMesKcalDemo(image: string): Promise<ResultatEstimation> {
  if (!accesRapideActif()) return { etat: "indisponible" };
  try {
    return await estimerKcal(MAGASIN_SANTE, image, estimationDansLaMaquette() ? estimateurAnthropic : null);
  } catch {
    return { etat: "indisponible" };
  }
}
