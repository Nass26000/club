"use server";

/**
 * Actions serveur des événements : créer, bilan, annulation, feuille de match.
 *
 * Même discipline que partout : on vérifie la forme de ce qui arrive du
 * formulaire, et on laisse la base décider du droit d'écrire.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";

import { exigerModuleAction } from "@/lib/modules/acces";
import { annulerEvenement, creerEvenement, enregistrerBilan } from "./depot";
import { enregistrerFeuille, statsSansEntree } from "./feuille";
import { estTypeEvenement } from "./types";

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

// ---------------------------------------------------------------------------

export async function creerUnEvenement(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("calendrier")) === null) retour("/calendrier", "MODULE_FERME");
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/accueil");

  const brutType = donnees.get("type");
  const equipeId = texte(donnees, "equipeId", 40);
  const date = texte(donnees, "date", 10);
  const heure = texte(donnees, "heure", 5);

  if (
    !estTypeEvenement(brutType) ||
    equipeId.length === 0 ||
    !FORME_DATE.test(date) ||
    (heure.length > 0 && !FORME_HEURE.test(heure))
  ) {
    retour("/evenements/nouveau", "EVENEMENT_INVALIDE");
  }

  const lieu = texte(donnees, "lieu", 120);
  const objectif = texte(donnees, "objectif", 500);
  const adversaire = texte(donnees, "adversaire", 80);
  const competition = texte(donnees, "competition", 80).replace(/\s+/gu, " ");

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
      competition: competition.length > 0 ? competition : null,
      domicile,
    });
  } catch (souci) {
    retour("/evenements/nouveau", codeDe(souci));
  }

  retour(`/evenements/${identifiant}`);
}

export async function enregistrerLeBilan(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("calendrier")) === null) retour("/calendrier", "MODULE_FERME");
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
  retour(`/evenements/${evenementId}`, undefined, "enregistre=1");
}

export async function basculerAnnulation(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("calendrier")) === null) retour("/calendrier", "MODULE_FERME");
  const evenementId = texte(donnees, "evenementId", 40);
  const annule = donnees.get("annule") === "1";
  try {
    await annulerEvenement(evenementId, annule);
  } catch (souci) {
    retour(`/evenements/${evenementId}`, codeDe(souci));
  }
  retour(`/evenements/${evenementId}`);
}

/** La feuille de match entière, d'un seul enregistrement (XI-08). */
export async function enregistrerLaFeuille(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("calendrier")) === null) retour("/calendrier", "MODULE_FERME");
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/accueil");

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
  // Le reste est enregistré ; l'écran nomme ceux dont les buts ou cartons manquent.
  const sansEntree = saisies.filter(statsSansEntree).map((saisie) => saisie.joueurId);
  retour(
    `/evenements/${evenementId}/feuille`,
    undefined,
    sansEntree.length === 0 ? "enregistre=1" : `enregistre=1&sansEntree=${sansEntree.join(",")}`
  );
}
