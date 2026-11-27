"use server";

/**
 * Actions serveur du centre d'évaluation.
 *
 * Même discipline que partout : on vérifie la FORME de ce qui arrive du
 * formulaire, et on laisse la base décider du DROIT d'écrire. Aucune de ces
 * fonctions ne juge une permission — ce serait la juger deux fois, mal.
 */

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { estErreurBase, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";

import {
  changerStatutJournee,
  corrigerTentative,
  creerAtelier,
  creerJournee,
  creerProtocole,
  creerVersionSuivante,
  enregistrerMesure,
  mesurerErreurType,
  modifierJournee,
  modifierProtocole,
  nommerEvaluateur,
  supprimerAtelier,
  supprimerJournee,
  supprimerProtocole,
  supprimerTentative,
  type SaisieProtocole,
} from "./depot";
import {
  estGroupe,
  estMethode,
  estSens,
  estSource,
  estStatutJournee,
  estTypeJournee,
} from "./types";

const FORME_DATE = /^\d{4}-\d{2}-\d{2}$/u;
/** Un identifiant venu du téléphone : on ne l'écrit pas sans l'avoir reconnu. */
const FORME_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

function texte(donnees: FormData, nom: string, longueurMax: number): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur.trim().slice(0, longueurMax) : "";
}

function entier(donnees: FormData, nom: string, min: number, max: number): number | null {
  const brut = texte(donnees, nom, 10);
  if (brut.length === 0) return null;
  const lu = Number(brut);
  if (!Number.isInteger(lu) || lu < min || lu > max) return null;
  return lu;
}

/**
 * Un nombre décimal saisi à la française OU à l'anglaise.
 *
 * Un éducateur au bord du terrain tape « 4,21 » : le refuser parce que
 * JavaScript veut un point serait une faute de notre part, pas de la sienne.
 */
function decimal(donnees: FormData, nom: string, min: number, max: number): number | null {
  const brut = texte(donnees, nom, 16).replace(",", ".");
  if (brut.length === 0) return null;
  const lu = Number(brut);
  if (!Number.isFinite(lu) || lu < min || lu > max) return null;
  return lu;
}

function ouNull(valeur: string): string | null {
  return valeur.length === 0 ? null : valeur;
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
// E08 — la bibliothèque de tests
// ---------------------------------------------------------------------------

function lireSaisieProtocole(donnees: FormData): SaisieProtocole | null {
  const nom = texte(donnees, "nom", 80);
  const dimension = texte(donnees, "dimension", 60);
  const unite = texte(donnees, "unite", 10);
  const brutSens = donnees.get("sens");
  const brutMethode = donnees.get("methode");
  const nbTentatives = entier(donnees, "nbTentatives", 1, 10);
  const decimales = entier(donnees, "decimales", 0, 3);
  const erreurType = decimal(donnees, "erreurType", 0, 100000);

  if (
    nom.length === 0 ||
    dimension.length === 0 ||
    unite.length === 0 ||
    !estSens(brutSens) ||
    !estMethode(brutMethode) ||
    nbTentatives === null ||
    decimales === null ||
    erreurType === null
  ) {
    return null;
  }

  return {
    nom,
    dimension,
    unite,
    sens: brutSens,
    methode: brutMethode,
    nbTentatives,
    decimales,
    erreurType,
    erreurTypeMesuree: donnees.get("erreurTypeMesuree") !== null,
    materiel: ouNull(texte(donnees, "materiel", 500)),
    consignes: ouNull(texte(donnees, "consignes", 2000)),
  };
}

export async function enregistrerProtocole(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const identifiant = texte(donnees, "protocoleId", 40);
  const saisie = lireSaisieProtocole(donnees);
  const retourVers =
    identifiant.length === 0 ? "/protocoles/nouveau" : `/protocoles/nouveau?id=${identifiant}`;

  if (saisie === null) retour(retourVers, "PROTOCOLE_INVALIDE");

  try {
    if (identifiant.length === 0) {
      await creerProtocole(clubId, saisie);
    } else {
      await modifierProtocole(identifiant, saisie);
    }
  } catch (souci) {
    retour(retourVers, codeDe(souci));
  }
  retour("/protocoles", undefined, "enregistre=1");
}

export async function creerLaVersionSuivante(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const identifiant = texte(donnees, "protocoleId", 40);
  let nouvelle: string;
  try {
    nouvelle = await creerVersionSuivante(identifiant, clubId);
  } catch (souci) {
    retour("/protocoles", codeDe(souci));
  }
  retour(`/protocoles/nouveau?id=${nouvelle}`);
}

/**
 * Noter l'erreur type une fois MESURÉE (D50).
 *
 * C'est la seule chose qu'un test verrouillé accepte encore, parce que l'erreur
 * type se mesure entre l'essai à blanc et la semaine 0 — donc après que des
 * mesures existent. La base refuse de cocher « mesurée » sans changer la
 * valeur : ce serait présenter une estimation comme un étalonnage.
 */
export async function noterErreurTypeMesuree(donnees: FormData): Promise<void> {
  const identifiant = texte(donnees, "protocoleId", 40);
  const valeur = decimal(donnees, "erreurType", 0, 100000);
  if (valeur === null) retour("/protocoles", "PROTOCOLE_INVALIDE");

  try {
    await mesurerErreurType(identifiant, valeur);
  } catch (souci) {
    retour("/protocoles", codeDe(souci));
  }
  retour("/protocoles", undefined, "enregistre=1");
}

export async function retirerProtocole(donnees: FormData): Promise<void> {
  const identifiant = texte(donnees, "protocoleId", 40);
  try {
    await supprimerProtocole(identifiant);
  } catch (souci) {
    retour("/protocoles", codeDe(souci));
  }
  retour("/protocoles");
}

// ---------------------------------------------------------------------------
// E09 — les journées
// ---------------------------------------------------------------------------

export async function enregistrerJournee(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const identifiant = texte(donnees, "journeeId", 40);
  const libelle = texte(donnees, "libelle", 80);
  const date = texte(donnees, "date", 10);
  const brutType = donnees.get("type");
  const retourVers =
    identifiant.length === 0 ? "/evaluations/nouvelle" : `/evaluations/${identifiant}`;

  if (libelle.length === 0 || !FORME_DATE.test(date) || !estTypeJournee(brutType)) {
    retour(retourVers, "JOURNEE_INVALIDE");
  }

  const saisie = {
    libelle,
    date,
    type: brutType,
    lieu: ouNull(texte(donnees, "lieu", 120)),
    conditions: ouNull(texte(donnees, "conditions", 500)),
  };

  let cible = identifiant;
  try {
    if (identifiant.length === 0) {
      cible = await creerJournee(clubId, saisie);
    } else {
      await modifierJournee(identifiant, saisie);
    }
  } catch (souci) {
    retour(retourVers, codeDe(souci));
  }
  retour(`/evaluations/${cible}`);
}

export async function changerLeStatut(donnees: FormData): Promise<void> {
  const identifiant = texte(donnees, "journeeId", 40);
  const brutStatut = donnees.get("statut");
  if (!estStatutJournee(brutStatut)) retour(`/evaluations/${identifiant}`, "JOURNEE_INVALIDE");

  try {
    await changerStatutJournee(identifiant, brutStatut);
  } catch (souci) {
    retour(`/evaluations/${identifiant}`, codeDe(souci));
  }
  retour(`/evaluations/${identifiant}`);
}

export async function retirerJournee(donnees: FormData): Promise<void> {
  const identifiant = texte(donnees, "journeeId", 40);
  try {
    await supprimerJournee(identifiant);
  } catch (souci) {
    retour(`/evaluations/${identifiant}`, codeDe(souci));
  }
  retour("/evaluations");
}

// ---------------------------------------------------------------------------
// Les ateliers
// ---------------------------------------------------------------------------

export async function ajouterAtelier(donnees: FormData): Promise<void> {
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/contexte", "AUCUN_CLUB_ACTIF");

  const journeeId = texte(donnees, "journeeId", 40);
  const protocoleId = texte(donnees, "protocoleId", 40);
  const brutGroupe = donnees.get("groupe");
  const evaluateurId = texte(donnees, "evaluateurId", 40);

  if (protocoleId.length === 0 || !estGroupe(brutGroupe)) {
    retour(`/evaluations/${journeeId}`, "JOURNEE_INVALIDE");
  }

  try {
    const atelierId = await creerAtelier(clubId, journeeId, protocoleId, brutGroupe);
    // L'évaluateur est posé APRÈS, par la fonction de la base : le lien donne
    // le droit de saisir et de lire, donc seul le responsable le pose (D48).
    if (evaluateurId.length > 0) {
      await nommerEvaluateur(atelierId, evaluateurId);
    }
  } catch (souci) {
    retour(`/evaluations/${journeeId}`, codeDe(souci));
  }
  retour(`/evaluations/${journeeId}`);
}

export async function designerEvaluateur(donnees: FormData): Promise<void> {
  const journeeId = texte(donnees, "journeeId", 40);
  const atelierId = texte(donnees, "atelierId", 40);
  const evaluateurId = texte(donnees, "evaluateurId", 40);

  try {
    await nommerEvaluateur(atelierId, ouNull(evaluateurId));
  } catch (souci) {
    retour(`/evaluations/${journeeId}`, codeDe(souci));
  }
  retour(`/evaluations/${journeeId}`);
}

export async function retirerAtelier(donnees: FormData): Promise<void> {
  const journeeId = texte(donnees, "journeeId", 40);
  const atelierId = texte(donnees, "atelierId", 40);
  try {
    await supprimerAtelier(atelierId);
  } catch (souci) {
    retour(`/evaluations/${journeeId}`, codeDe(souci));
  }
  retour(`/evaluations/${journeeId}`);
}

// ---------------------------------------------------------------------------
// E10 et E11 — la saisie terrain, et le duel
// ---------------------------------------------------------------------------

type Video = {
  chemin: string;
  fpsReel: number;
  imageDepart: number;
  imageArrivee: number;
} | null;

function lireVideo(donnees: FormData, suffixe: string): Video {
  const chemin = texte(donnees, `chemin${suffixe}`, 400);
  const fps = decimal(donnees, `fps${suffixe}`, 0, 10000);
  const depart = entier(donnees, `imageDepart${suffixe}`, 0, 1_000_000);
  const arrivee = entier(donnees, `imageArrivee${suffixe}`, 0, 1_000_000);

  if (chemin.length === 0 || fps === null || depart === null || arrivee === null) return null;
  return { chemin, fpsReel: fps, imageDepart: depart, imageArrivee: arrivee };
}

/**
 * Une mesure, et sa jumelle quand c'est un duel (EVAL-F04).
 *
 * Dans un duel, chacun des deux joueurs reçoit SA mesure : deux lignes, chacune
 * visible de son seul titulaire. Il n'y a pas de « ligne du duel » que les deux
 * verraient — ce serait donner à l'un la mesure de l'autre.
 */
export async function enregistrerLaMesure(donnees: FormData): Promise<void> {
  const atelierId = texte(donnees, "atelierId", 40);
  const joueurId = texte(donnees, "joueurId", 40);
  const adversaireId = ouNull(texte(donnees, "adversaireId", 40));
  const valeur = decimal(donnees, "valeur", -100000, 100000);
  const brutSource = donnees.get("source");
  const ecartee = donnees.get("ecartee") !== null;
  const motif = ouNull(texte(donnees, "motif", 200));
  const retourVers = `/ateliers/${atelierId}`;

  // L'identifiant peut venir du téléphone (TRD §5) : s'il arrive, c'est pour
  // que le renvoi de la même mesure n'en crée pas deux. Sinon on le génère ici.
  const brutId = texte(donnees, "mesureId", 40);
  const identifiant = FORME_UUID.test(brutId) ? brutId : randomUUID();

  if (joueurId.length === 0 || valeur === null || !estSource(brutSource)) {
    retour(retourVers, "MESURE_INVALIDE");
  }
  if (ecartee && motif === null) retour(retourVers, "MESURE_INVALIDE");
  if (adversaireId !== null && adversaireId === joueurId) retour(retourVers, "DUEL_CONTRE_SOI");

  try {
    await enregistrerMesure({
      id: identifiant,
      atelierId,
      joueurId,
      adversaireId,
      valeur,
      source: brutSource,
      valide: !ecartee,
      motifInvalide: ecartee ? motif : null,
      video: lireVideo(donnees, ""),
    });

    // Le duel : la mesure de l'adversaire, s'il y en a une. Deux écritures,
    // et c'est voulu — chacune est la mesure d'un joueur, pas la moitié d'une.
    const valeurAdversaire =
      decimal(donnees, "valeurVideoAdversaire", -100000, 100000) ??
      decimal(donnees, "valeurAdversaire", -100000, 100000);
    if (adversaireId !== null && valeurAdversaire !== null) {
      const brutIdAdversaire = texte(donnees, "mesureIdAdversaire", 40);
      await enregistrerMesure({
        id: FORME_UUID.test(brutIdAdversaire) ? brutIdAdversaire : randomUUID(),
        atelierId,
        joueurId: adversaireId,
        adversaireId: joueurId,
        valeur: valeurAdversaire,
        source: brutSource,
        valide: true,
        motifInvalide: null,
        video: lireVideo(donnees, "Adversaire"),
      });
    }
  } catch (souci) {
    retour(retourVers, codeDe(souci));
  }
  retour(retourVers, undefined, "enregistre=1");
}

export async function corrigerLaMesure(donnees: FormData): Promise<void> {
  const atelierId = texte(donnees, "atelierId", 40);
  const tentativeId = texte(donnees, "tentativeId", 40);
  const valeur = decimal(donnees, "valeur", -100000, 100000);
  const ecartee = donnees.get("ecartee") !== null;
  const motif = ouNull(texte(donnees, "motif", 200));
  const retourVers = `/ateliers/${atelierId}`;

  if (valeur === null) retour(retourVers, "MESURE_INVALIDE");
  if (ecartee && motif === null) retour(retourVers, "MESURE_INVALIDE");

  try {
    await corrigerTentative(tentativeId, valeur, !ecartee, motif);
  } catch (souci) {
    retour(retourVers, codeDe(souci));
  }
  retour(retourVers, undefined, "enregistre=1");
}

export async function retirerMesure(donnees: FormData): Promise<void> {
  const atelierId = texte(donnees, "atelierId", 40);
  const tentativeId = texte(donnees, "tentativeId", 40);
  try {
    await supprimerTentative(tentativeId);
  } catch (souci) {
    retour(`/ateliers/${atelierId}`, codeDe(souci));
  }
  retour(`/ateliers/${atelierId}`);
}
