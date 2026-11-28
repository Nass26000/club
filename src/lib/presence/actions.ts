"use server";

/**
 * Actions serveur du module Présence.
 *
 * Même discipline que partout : on vérifie la forme de ce qui arrive du
 * formulaire, et on laisse la base décider du droit d'écrire.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { estErreurBase, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";

import {
  annulerEvenement,
  convoquerEquipe,
  creerEvenement,
  enregistrerBilan,
  pointer,
  reglerSeuil,
  repondre,
  saisirReponsePour,
} from "./depot";
import { enregistrerFeuille } from "./feuille";
import { estMotif, estReponse, estTypeEvenement, type Motif, type Reponse } from "./types";

const FORME_DATE = /^\d{4}-\d{2}-\d{2}$/u;
const FORME_HEURE = /^\d{2}:\d{2}$/u;

function texte(donnees: FormData, nom: string, longueurMax: number): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur.trim().slice(0, longueurMax) : "";
}

function nombre(donnees: FormData, nom: string, min: number, max: number): number | null {
  const brut = texte(donnees, nom, 6);
  if (brut.length === 0) return null;
  const lu = Number(brut);
  if (!Number.isInteger(lu) || lu < min || lu > max) return null;
  return lu;
}

function retour(chemin: string, erreur?: CodeErreurBase, extra?: string): never {
  const parties: string[] = [];
  if (erreur !== undefined) parties.push(`erreur=${erreur}`);
  if (extra !== undefined) parties.push(extra);
  revalidatePath(chemin);
  redirect(parties.length === 0 ? chemin : `${chemin}?${parties.join("&")}`);
}

function codeDe(souci: unknown): CodeErreurBase {
  return estErreurBase(souci) ? souci.code : "INATTENDUE";
}

// ---------------------------------------------------------------------------

export async function creerEvenementEtConvoquer(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const brutType = donnees.get("type");
  const equipeId = texte(donnees, "equipeId", 40);
  const date = texte(donnees, "date", 10);
  const heure = texte(donnees, "heure", 5);

  if (!estTypeEvenement(brutType) || equipeId.length === 0 || !FORME_DATE.test(date)) {
    retour("/evenements/nouveau", "EVENEMENT_INVALIDE");
  }
  if (heure.length > 0 && !FORME_HEURE.test(heure)) {
    retour("/evenements/nouveau", "EVENEMENT_INVALIDE");
  }

  const lieu = texte(donnees, "lieu", 120);
  const objectif = texte(donnees, "objectif", 500);
  const adversaire = texte(donnees, "adversaire", 80);

  // « domicile » / « exterieur » / rien. Pas de valeur par défaut : un match
  // dont on n'a pas dit où il se joue n'est pas « à domicile », il est non
  // précisé, et l'écran le dira.
  const brutLieuMatch = donnees.get("domicile");
  const domicile =
    brutLieuMatch === "domicile" ? true : brutLieuMatch === "exterieur" ? false : null;

  let identifiant: string;
  try {
    identifiant = await creerEvenement(clubId, {
      equipeId,
      type: brutType,
      date,
      heure: heure.length > 0 ? heure : null,
      lieu: lieu.length > 0 ? lieu : null,
      objectif: objectif.length > 0 ? objectif : null,
      adversaire: adversaire.length > 0 ? adversaire : null,
      domicile,
    });

    // Convoquer tout de suite : c'est le geste normal, et l'oublier serait
    // laisser une séance sans personne.
    if (donnees.get("convoquerToute") !== null) {
      await convoquerEquipe(clubId, identifiant, equipeId);
    }
  } catch (souci) {
    retour("/evenements/nouveau", codeDe(souci));
  }

  retour(`/evenements/${identifiant}`);
}

export async function convoquer(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const evenementId = texte(donnees, "evenementId", 40);
  const equipeId = texte(donnees, "equipeId", 40);

  try {
    await convoquerEquipe(clubId, evenementId, equipeId);
  } catch (souci) {
    retour(`/evenements/${evenementId}`, codeDe(souci));
  }
  retour(`/evenements/${evenementId}`);
}

/** Le pointage de tout l'événement, d'un seul enregistrement. */
export async function enregistrerPointage(donnees: FormData): Promise<void> {
  const evenementId = texte(donnees, "evenementId", 40);
  const identifiants = donnees
    .getAll("convocationId")
    .filter((valeur): valeur is string => typeof valeur === "string");

  try {
    for (const identifiant of identifiants) {
      const etat = donnees.get(`etat-${identifiant}`);
      const present = etat === "present" ? true : etat === "absent" ? false : null;
      const retardMin = present === true ? nombre(donnees, `retard-${identifiant}`, 0, 120) : null;
      await pointer(identifiant, present, retardMin);
    }
  } catch (souci) {
    retour(`/evenements/${evenementId}`, codeDe(souci));
  }
  retour(`/evenements/${evenementId}`, undefined, "pointe=1");
}

export async function enregistrerLeBilan(donnees: FormData): Promise<void> {
  const evenementId = texte(donnees, "evenementId", 40);
  const bilan = texte(donnees, "bilan", 2000);

  try {
    await enregistrerBilan(
      evenementId,
      bilan.length > 0 ? bilan : null,
      nombre(donnees, "scorePour", 0, 99),
      nombre(donnees, "scoreContre", 0, 99)
    );
  } catch (souci) {
    retour(`/evenements/${evenementId}`, codeDe(souci));
  }
  retour(`/evenements/${evenementId}`, undefined, "pointe=1");
}

export async function basculerAnnulation(donnees: FormData): Promise<void> {
  const evenementId = texte(donnees, "evenementId", 40);
  const annule = donnees.get("annule") === "1";
  try {
    await annulerEvenement(evenementId, annule);
  } catch (souci) {
    retour(`/evenements/${evenementId}`, codeDe(souci));
  }
  retour(`/evenements/${evenementId}`);
}

/** Le joueur répond à SA convocation. La base vérifie que c'est bien la sienne. */
export async function repondreAMaConvocation(donnees: FormData): Promise<void> {
  const convocationId = texte(donnees, "convocationId", 40);
  const brutReponse = donnees.get("reponse");
  const brutMotif = donnees.get("motif");

  const reponse: Reponse | null = estReponse(brutReponse) ? brutReponse : null;
  const motif: Motif | null = estMotif(brutMotif) ? brutMotif : null;

  try {
    await repondre(convocationId, reponse, reponse === "non" ? motif : null);
  } catch (souci) {
    retour("/calendrier", codeDe(souci));
  }
  retour("/calendrier", undefined, "repondu=1");
}

/** Le staff répond pour un joueur sans compte. */
export async function saisirReponse(donnees: FormData): Promise<void> {
  const evenementId = texte(donnees, "evenementId", 40);
  const convocationId = texte(donnees, "convocationId", 40);
  const brutReponse = donnees.get("reponse");
  const brutMotif = donnees.get("motif");

  const reponse: Reponse | null = estReponse(brutReponse) ? brutReponse : null;
  const motif: Motif | null = estMotif(brutMotif) ? brutMotif : null;

  try {
    await saisirReponsePour(convocationId, reponse, reponse === "non" ? motif : null);
  } catch (souci) {
    retour(`/evenements/${evenementId}`, codeDe(souci));
  }
  retour(`/evenements/${evenementId}`, undefined, "pointe=1");
}

/** La feuille de match entière, d'un seul enregistrement (XI-08). */
export async function enregistrerLaFeuille(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const evenementId = texte(donnees, "evenementId", 40);
  const joueurs = donnees
    .getAll("joueurId")
    .filter((valeur): valeur is string => typeof valeur === "string");

  const saisies = joueurs.map((joueurId) => {
    const entree = nombre(donnees, `entree-${joueurId}`, 0, 120);
    return {
      joueurId,
      titulaire: donnees.get(`titulaire-${joueurId}`) !== null,
      minuteEntree: entree,
      minuteSortie: nombre(donnees, `sortie-${joueurId}`, 0, 120),
      buts: nombre(donnees, `buts-${joueurId}`, 0, 20) ?? 0,
      passesD: nombre(donnees, `passes-${joueurId}`, 0, 20) ?? 0,
      cartonsJaunes: nombre(donnees, `jaunes-${joueurId}`, 0, 2) ?? 0,
      cartonRouge: donnees.get(`rouge-${joueurId}`) !== null,
    };
  });

  try {
    await enregistrerFeuille(clubId, evenementId, saisies);
  } catch (souci) {
    retour(`/evenements/${evenementId}/feuille`, codeDe(souci));
  }
  retour(`/evenements/${evenementId}/feuille`, undefined, "enregistre=1");
}

export async function enregistrerSeuil(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const equipeId = texte(donnees, "equipeId", 40);
  const seuil = nombre(donnees, "seuilPct", 0, 100);
  const periode = nombre(donnees, "periodeSemaines", 1, 52);
  const retourVers = `/presence?equipe=${equipeId}`;

  if (seuil === null || periode === null) retour(retourVers, "SEUIL_INVALIDE");

  try {
    await reglerSeuil(clubId, equipeId, seuil, periode);
  } catch (souci) {
    retour(retourVers, codeDe(souci));
  }
  retour(retourVers);
}
