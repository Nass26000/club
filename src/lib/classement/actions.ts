"use server";

/**
 * L'action « Mettre à jour le classement » (D85). Elle lit et borne le
 * formulaire, puis laisse la BASE décider du droit d'écrire : un joueur ou un
 * entraîneur qui enverrait ce formulaire serait refusé par la RLS.
 *
 * Et le bouton « Actualiser depuis la FFF » (D125) : la logique est dans
 * `actualiser.ts`, l'appel à l'IA dans `fff.ts`.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";

import { exigerModuleAction } from "@/lib/modules/acces";
import { estimationBranchee } from "@/lib/sante/estimation";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { actualiserDepuisFff, type ResultatActualisation } from "./actualiser";
import { lireSaisieClassement } from "./calculs";
import {
  enregistrerClassement,
  lireClassement,
  lireReglagesFff,
  noterOrigineClassement,
  reserverActualisation,
} from "./depot";
import { lecteurAnthropic } from "./fff";
import { lireAdresseFff } from "./releve";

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
  // Le champ d'adresse n'est montré qu'une fois la 0030 jouée (D125).
  const avecSource = donnees.has("sourceFff");
  const source = lireAdresseFff(donnees.get("sourceFff"));
  if (source === "invalide") retour(formulaire, "ADRESSE_FFF_INVALIDE");

  try {
    await enregistrerClassement(equipeId, saisie);
    if (avecSource) await noterOrigineClassement(equipeId, { releveAuto: false, source });
  } catch (souci) {
    retour(formulaire, codeDe(souci));
  }
  retour(`/classement?equipe=${equipeId}&enregistre=1`);
}

/**
 * Le bouton « Actualiser depuis la FFF » (D125). Responsable seul ; la base
 * le vérifie aussi (réservation de l'essai, RLS de chaque écriture).
 */
export async function actualiserClassement(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("classement")) === null) retour("/classement", "MODULE_FERME");
  const { clubId, estResponsable, contexte } = await lireClubActif();
  if (clubId === null) retour("/accueil");

  const brutEquipe = donnees.get("equipeId");
  const equipeId = typeof brutEquipe === "string" && FORME_ID.test(brutEquipe) ? brutEquipe : null;
  if (equipeId === null) retour("/classement", "INATTENDUE");

  const page = `/classement?equipe=${equipeId}`;
  let resultat: ResultatActualisation;
  try {
    resultat = await actualiserDepuisFff(
      { clubId, equipeId, nomDuClub: contexte.active?.clubNom ?? "", estResponsable },
      {
        cleBranchee: estimationBranchee,
        lireReglages: lireReglagesFff,
        reserver: reserverActualisation,
        lireClassement,
        lecteur: lecteurAnthropic,
        enregistrer: enregistrerClassement,
        noterReleveAuto: (equipe) => noterOrigineClassement(equipe, { releveAuto: true }),
        aujourdhui: aujourdhuiAParis,
      }
    );
  } catch (souci) {
    retour(page, codeDe(souci));
  }
  const journee = resultat.journee === undefined ? "" : `&journee=${resultat.journee}`;
  retour(`${page}&actualise=${resultat.code}${journee}`);
}
