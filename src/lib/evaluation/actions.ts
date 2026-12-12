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

import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { estIdentifiant } from "@/lib/forme";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

import {
  changerStatutJournee,
  corrigerTentative,
  creerAtelier,
  creerJournee,
  creerProtocole,
  creerVersionSuivante,
  enregistrerMesure,
  lireProtocole,
  listerMesuresEnCours,
  mesurerErreurType,
  modifierJournee,
  modifierProtocole,
  nommerEvaluateur,
  protocolesUtilises,
  supprimerAtelier,
  supprimerJournee,
  supprimerProtocole,
  supprimerTentative,
  type SaisieProtocole,
  lireAtelier,
} from "./depot";
import {
  estGroupe,
  estMethode,
  estSens,
  estSource,
  estStatutJournee,
  estTypeJournee,
} from "./types";
import { mesureDepuisMarques, uniteMesurableEnVideo } from "@/lib/metier";
import { exigerModuleAction } from "@/lib/modules/acces";
import { decimal, entier, lireValeurMesure, texte } from "./formulaire";
import { mesureDejaLancee, typeDeLaMesure } from "./mesurer";

const FORME_DATE = /^\d{4}-\d{2}-\d{2}$/u;

function ouNull(valeur: string): string | null {
  return valeur.length === 0 ? null : valeur;
}

function retour(chemin: string, erreur?: CodeErreurBase, extra?: string): never {
  const parties: string[] = [];
  if (erreur !== undefined) parties.push(`erreur=${erreur}`);
  if (extra !== undefined) parties.push(extra);
  revalidatePath(chemin.split("?")[0] ?? chemin);
  // L'adresse porte parfois déjà ses paramètres (`…/nouveau?id=…`).
  const liaison = chemin.includes("?") ? "&" : "?";
  redirect(parties.length === 0 ? chemin : `${chemin}${liaison}${parties.join("&")}`);
}

/** Lance l'écriture ; si la base la refuse, revient sur `cheminSiEchec` avec le code. */
async function tenter<T>(action: () => Promise<T>, cheminSiEchec: string): Promise<T> {
  try {
    return await action();
  } catch (souci) {
    retour(cheminSiEchec, codeDe(souci));
  }
}

// ---------------------------------------------------------------------------
// Évaluations, onglet « Tests » (D74)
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
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/accueil");

  const identifiant = texte(donnees, "protocoleId", 40);
  const saisie = lireSaisieProtocole(donnees);
  const retourVers =
    identifiant.length === 0 ? "/evaluations/tests/nouveau" : `/evaluations/tests/nouveau?id=${identifiant}`;

  if (saisie === null) retour(retourVers, "PROTOCOLE_INVALIDE");
  // Deux marques sur une vidéo donnent un temps, ou la hauteur d'une détente :
  // rien d'autre. Mieux vaut le dire ici qu'après avoir filmé vingt joueurs.
  if (saisie.methode === "video" && !uniteMesurableEnVideo(saisie.unite)) {
    retour(retourVers, "UNITE_SANS_VIDEO");
  }

  await tenter(async () => {
    if (identifiant.length === 0) await creerProtocole(clubId, saisie);
    else await modifierProtocole(identifiant, saisie);
  }, retourVers);
  retour("/evaluations/tests", undefined, "enregistre=1");
}

export async function creerLaVersionSuivante(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/accueil");

  const identifiant = texte(donnees, "protocoleId", 40);
  const nouvelle = await tenter(
    () => creerVersionSuivante(identifiant, clubId),
    "/evaluations/tests"
  );
  retour(`/evaluations/tests/nouveau?id=${nouvelle}`);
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
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const identifiant = texte(donnees, "protocoleId", 40);
  const valeur = decimal(donnees, "erreurType", 0, 100000);
  if (valeur === null) retour("/evaluations/tests", "PROTOCOLE_INVALIDE");

  await tenter(() => mesurerErreurType(identifiant, valeur), "/evaluations/tests");
  retour("/evaluations/tests", undefined, "enregistre=1");
}

export async function retirerProtocole(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const identifiant = texte(donnees, "protocoleId", 40);
  await tenter(() => supprimerProtocole(identifiant), "/evaluations/tests");
  retour("/evaluations/tests");
}

// ---------------------------------------------------------------------------
// « Mesurer » un test (D101) : la journée et l'atelier se créent sans se montrer
// ---------------------------------------------------------------------------

const RETOUR_TESTS = "/evaluations/tests";

/**
 * Le responsable lance la mesure d'un test, et choisit l'entraîneur qui mesure.
 * S'il se choisit lui-même, il arrive sur la saisie ; sinon il revient aux Tests,
 * où l'entraîneur retrouve la mesure (« Mesures en cours », bouton « Saisir »).
 * Seul le responsable lance (il nomme l'évaluateur, D48) : on refuse tout de suite
 * un autre, sinon il laisserait une journée vide qu'il n'a pas le droit d'effacer.
 * La base reste la vraie garde.
 */
export async function lancerUneMesure(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const { clubId, estResponsable } = await lireClubActif();
  if (clubId === null) retour("/accueil");
  if (!estResponsable) retour(RETOUR_TESTS, "ACCES_REFUSE");

  const protocoleId = texte(donnees, "protocoleId", 40);
  const evaluateurId = texte(donnees, "evaluateurId", 40);
  if (!estIdentifiant(protocoleId) || !estIdentifiant(evaluateurId)) {
    retour(RETOUR_TESTS, "JOURNEE_INVALIDE");
  }

  const protocole = await tenter(() => lireProtocole(protocoleId, clubId), RETOUR_TESTS);
  // Un test remplacé par sa version suivante ne se mesure plus : on mesure la nouvelle.
  if (protocole === null || protocole.remplacePar !== null) retour(RETOUR_TESTS, "JOURNEE_INVALIDE");

  const date = aujourdhuiAParis();
  const enCours = await tenter(() => listerMesuresEnCours(clubId), RETOUR_TESTS);
  let atelierId = mesureDejaLancee(enCours, protocoleId, evaluateurId, date)?.atelierId ?? null;

  if (atelierId === null) {
    const dejaMesures = await tenter(() => protocolesUtilises(clubId), RETOUR_TESTS);
    const journeeId = await tenter(
      () =>
        creerJournee(clubId, {
          libelle: textes.protocoles.mesureLibelle(protocole.nom).slice(0, 80),
          date,
          type: typeDeLaMesure(protocoleId, dejaMesures),
          lieu: null,
          conditions: null,
        }),
      RETOUR_TESTS
    );
    try {
      await changerStatutJournee(journeeId, "en_cours");
      const cree = await creerAtelier(clubId, journeeId, protocoleId, "tous");
      // Posé par la fonction de la base : seul le responsable nomme (D48).
      await nommerEvaluateur(cree, evaluateurId);
      atelierId = cree;
    } catch (souci) {
      // Pas de demi-mesure : la journée vide repart (ses ateliers d'abord).
      await supprimerJournee(journeeId).catch(() => undefined);
      retour(RETOUR_TESTS, codeDe(souci));
    }
  }

  const personne = await personneConnectee();
  if (personne?.id === evaluateurId) retour(`/ateliers/${atelierId}`);
  retour(RETOUR_TESTS, undefined, "mesure=lancee");
}

/** Publier les résultats : chaque joueur voit alors sa mesure (comme une journée publiée). */
export async function publierUneMesure(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const journeeId = texte(donnees, "journeeId", 40);
  if (!estIdentifiant(journeeId)) retour(RETOUR_TESTS, "JOURNEE_INVALIDE");
  await tenter(() => changerStatutJournee(journeeId, "publiee"), RETOUR_TESTS);
  retour(RETOUR_TESTS, undefined, "mesure=publiee");
}

/** Annuler une mesure où personne n'a encore été mesuré (la base refuse sinon). */
export async function annulerUneMesure(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  // Le responsable seul efface une journée : un autre n'emporterait que l'atelier.
  const { estResponsable } = await lireClubActif();
  if (!estResponsable) retour(RETOUR_TESTS, "ACCES_REFUSE");
  const journeeId = texte(donnees, "journeeId", 40);
  if (!estIdentifiant(journeeId)) retour(RETOUR_TESTS, "JOURNEE_INVALIDE");
  await tenter(() => supprimerJournee(journeeId), RETOUR_TESTS);
  retour(RETOUR_TESTS, undefined, "mesure=annulee");
}

// ---------------------------------------------------------------------------
// E09 — les journées
// ---------------------------------------------------------------------------

export async function enregistrerJournee(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/accueil");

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

  const cible = await tenter(async () => {
    if (identifiant.length === 0) return creerJournee(clubId, saisie);
    await modifierJournee(identifiant, saisie);
    return identifiant;
  }, retourVers);
  retour(`/evaluations/${cible}`);
}

export async function changerLeStatut(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const identifiant = texte(donnees, "journeeId", 40);
  const brutStatut = donnees.get("statut");
  const retourVers = `/evaluations/${identifiant}`;
  if (!estStatutJournee(brutStatut)) retour(retourVers, "JOURNEE_INVALIDE");

  await tenter(() => changerStatutJournee(identifiant, brutStatut), retourVers);
  retour(retourVers);
}

export async function retirerJournee(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const identifiant = texte(donnees, "journeeId", 40);
  await tenter(() => supprimerJournee(identifiant), `/evaluations/${identifiant}`);
  retour("/evaluations");
}

// ---------------------------------------------------------------------------
// Les ateliers
// ---------------------------------------------------------------------------

export async function ajouterAtelier(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const { clubId } = await lireClubActif();
  if (clubId === null) retour("/accueil");

  const journeeId = texte(donnees, "journeeId", 40);
  const protocoleId = texte(donnees, "protocoleId", 40);
  const brutGroupe = donnees.get("groupe");
  const evaluateurId = texte(donnees, "evaluateurId", 40);

  if (protocoleId.length === 0 || !estGroupe(brutGroupe)) {
    retour(`/evaluations/${journeeId}`, "JOURNEE_INVALIDE");
  }

  await tenter(async () => {
    const atelierId = await creerAtelier(clubId, journeeId, protocoleId, brutGroupe);
    // L'évaluateur est posé APRÈS, par la fonction de la base : le lien donne
    // le droit de saisir et de lire, donc seul le responsable le pose (D48).
    if (evaluateurId.length > 0) await nommerEvaluateur(atelierId, evaluateurId);
  }, `/evaluations/${journeeId}`);
  retour(`/evaluations/${journeeId}`);
}

export async function designerEvaluateur(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const journeeId = texte(donnees, "journeeId", 40);
  const atelierId = texte(donnees, "atelierId", 40);
  const evaluateurId = texte(donnees, "evaluateurId", 40);
  const retourVers = `/evaluations/${journeeId}`;

  await tenter(() => nommerEvaluateur(atelierId, ouNull(evaluateurId)), retourVers);
  retour(retourVers);
}

export async function retirerAtelier(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const journeeId = texte(donnees, "journeeId", 40);
  const atelierId = texte(donnees, "atelierId", 40);
  await tenter(() => supprimerAtelier(atelierId), `/evaluations/${journeeId}`);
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

/** La mesure tirée des marques, ou `null` si elles ne tiennent pas (ordre, cadence). */
function valeurDeLaVideo(video: NonNullable<Video>, unite: string): number | null {
  try {
    return mesureDepuisMarques(video.imageDepart, video.imageArrivee, video.fpsReel, unite).valeur;
  } catch {
    return null;
  }
}

/**
 * Une mesure, et sa jumelle quand c'est un duel (EVAL-F04).
 *
 * Dans un duel, chacun des deux joueurs reçoit SA mesure : deux lignes, chacune
 * visible de son seul titulaire. Il n'y a pas de « ligne du duel » que les deux
 * verraient — ce serait donner à l'un la mesure de l'autre.
 */
export async function enregistrerLaMesure(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const atelierId = texte(donnees, "atelierId", 40);
  const joueurId = texte(donnees, "joueurId", 40);
  const adversaireId = ouNull(texte(donnees, "adversaireId", 40));
  const brutSource = donnees.get("source");
  const ecartee = donnees.get("ecartee") !== null;
  const motif = ouNull(texte(donnees, "motif", 200));
  const retourVers = `/ateliers/${atelierId}`;

  // L'identifiant peut venir du téléphone (TRD §5) : s'il arrive, c'est pour
  // que le renvoi de la même mesure n'en crée pas deux. Sinon on le génère ici.
  const brutId = texte(donnees, "mesureId", 40);
  const identifiant = estIdentifiant(brutId) ? brutId : randomUUID();

  // En vidéo, la valeur se calcule ICI depuis les deux images marquées et la
  // cadence envoyées par le téléphone (D111) : le chiffre affiché là-bas n'est pas repris.
  const video = lireVideo(donnees, "");
  const videoAdversaire = lireVideo(donnees, "Adversaire");
  const unite =
    video === null && videoAdversaire === null
      ? ""
      : ((await tenter(() => lireAtelier(atelierId), retourVers))?.unite ?? "");
  if ((video !== null || videoAdversaire !== null) && !uniteMesurableEnVideo(unite)) {
    retour(retourVers, "UNITE_SANS_VIDEO");
  }
  const valeur = video === null ? lireValeurMesure(donnees) : valeurDeLaVideo(video, unite);

  if (joueurId.length === 0 || valeur === null || !estSource(brutSource)) {
    retour(retourVers, "MESURE_INVALIDE");
  }
  if (ecartee && motif === null) retour(retourVers, "MESURE_INVALIDE");
  if (adversaireId !== null && adversaireId === joueurId) retour(retourVers, "DUEL_CONTRE_SOI");

  await tenter(async () => {
    await enregistrerMesure({
      id: identifiant,
      atelierId,
      joueurId,
      adversaireId,
      valeur,
      source: brutSource,
      valide: !ecartee,
      motifInvalide: ecartee ? motif : null,
      video,
    });

    // Le duel : la mesure de l'adversaire, s'il y en a une. Deux écritures,
    // et c'est voulu — chacune est la mesure d'un joueur, pas la moitié d'une.
    const valeurAdversaire =
      videoAdversaire === null
        ? lireValeurMesure(donnees, "Adversaire")
        : valeurDeLaVideo(videoAdversaire, unite);
    if (adversaireId !== null && valeurAdversaire !== null) {
      const brutIdAdversaire = texte(donnees, "mesureIdAdversaire", 40);
      await enregistrerMesure({
        id: estIdentifiant(brutIdAdversaire) ? brutIdAdversaire : randomUUID(),
        atelierId,
        joueurId: adversaireId,
        adversaireId: joueurId,
        valeur: valeurAdversaire,
        source: brutSource,
        valide: true,
        motifInvalide: null,
        video: videoAdversaire,
      });
    }
  }, retourVers);
  retour(retourVers, undefined, "enregistre=1");
}

export async function corrigerLaMesure(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const atelierId = texte(donnees, "atelierId", 40);
  const tentativeId = texte(donnees, "tentativeId", 40);
  const valeur = decimal(donnees, "valeur", -100000, 100000);
  const ecartee = donnees.get("ecartee") !== null;
  const motif = ouNull(texte(donnees, "motif", 200));
  const retourVers = `/ateliers/${atelierId}`;

  if (valeur === null) retour(retourVers, "MESURE_INVALIDE");
  if (ecartee && motif === null) retour(retourVers, "MESURE_INVALIDE");

  await tenter(() => corrigerTentative(tentativeId, valeur, !ecartee, motif), retourVers);
  retour(retourVers, undefined, "enregistre=1");
}

export async function retirerMesure(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("evaluations")) === null) retour("/evaluations/tests", "MODULE_FERME");
  const atelierId = texte(donnees, "atelierId", 40);
  const tentativeId = texte(donnees, "tentativeId", 40);
  await tenter(() => supprimerTentative(tentativeId), `/ateliers/${atelierId}`);
  retour(`/ateliers/${atelierId}`);
}
