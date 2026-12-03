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

import { accesSante } from "./calculs";
import * as depot from "./depot";
import { estimateurAnthropic, estimationBranchee } from "./estimation";
import {
  activerSante,
  ajouterRepas,
  changerAccordPhoto,
  changerTaille,
  effacerSante,
  enregistrerPas,
  enregistrerPoids,
  estimerKcal,
  type IssueSante,
  type MagasinSante,
  type ResultatEstimation,
  supprimerRepas,
} from "./operations";

const PAGE = "/quete";

function magasin(clubId: string): MagasinSante {
  return {
    async lire() {
      const lecture = await depot.lireSante(clubId);
      return lecture.etat === "pret" ? lecture.donnees : null;
    },
    acces: async () => accesSante(await depot.maFiche(clubId), aujourdhuiAParis()),
    accordPhoto: (accepte) => depot.changerAccordPhoto(clubId, accepte),
    reserverEstimation: () => depot.reserverEstimation(clubId),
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

export async function changerMonAccordPhoto(formulaire: FormData): Promise<void> {
  await executer((m) => changerAccordPhoto(m, formulaire));
}

/**
 * Estimer les kcal d'une photo (D84). Appelée par le téléphone, elle rend un
 * résultat au lieu de rediriger : le joueur reste sur son formulaire. La
 * photo n'est ni enregistrée ni journalisée ; seule l'IA la voit.
 */
export async function estimerMesKcal(image: string): Promise<ResultatEstimation> {
  const { clubId, contexte } = await lireClubActif();
  if (clubId === null || contexte.active?.role !== "joueur") return { etat: "ferme" };
  try {
    return await estimerKcal(magasin(clubId), image, estimationBranchee() ? estimateurAnthropic : null);
  } catch {
    return { etat: "indisponible" };
  }
}
