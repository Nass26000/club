/**
 * Lecture d'un formulaire de fiche joueur, et pose des dates de consentement.
 *
 * Ce fichier ne dépend ni de la base, ni du serveur : il est testable seul.
 * Il vivait dans l'action serveur (`"use server"`), où aucun test ne pouvait
 * l'atteindre — alors que c'est lui qui décide ce qui part en base.
 *
 * Les bornes sont CELLES DE LA BASE. Si l'une des deux changeait, la personne
 * verrait un message clair plutôt qu'une erreur de PostgreSQL.
 */

import { estPiedFort, estPoste, type ChampsJoueur, type PiedFort, type Poste } from "./types";
import { estCodePays } from "./pays";

const FORME_DATE = /^\d{4}-\d{2}-\d{2}$/u;

/** Cent ans en arrière, comme le déclencheur `verifier_fiche_joueur`. */
export const AGE_MAXIMAL = 100;

function texteDe(donnees: FormData, nom: string, longueurMax: number): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur.trim().slice(0, longueurMax) : "";
}

/**
 * Un consentement se GARDE avec sa date. Cocher la case pose la date du jour ;
 * la décocher efface la date. On ne réécrit pas une date déjà posée : la
 * preuve, c'est le moment où la personne a dit oui, pas le dernier
 * enregistrement de la fiche.
 */
export function dateDeConsentement(
  coche: boolean,
  dejaPosee: string | null,
  maintenant: string = new Date().toISOString()
): string | null {
  if (!coche) return null;
  return dejaPosee ?? maintenant;
}

/** La date la plus ancienne acceptée, à la date du jour donnée. */
export function dateDeNaissanceLaPlusAncienne(aujourdhuiIso: string): string {
  const annee = Number(aujourdhuiIso.slice(0, 4)) - AGE_MAXIMAL;
  return `${annee}${aujourdhuiIso.slice(4)}`;
}

/**
 * Les champs d'une fiche, ou `null` si la saisie ne va pas. Rendre `null`
 * plutôt que de corriger en douce : une valeur qu'on « arrange » à la place de
 * la personne finit par surprendre tout le monde.
 */
export function lireChamps(donnees: FormData, aujourdhuiIso: string): ChampsJoueur | null {
  const prenom = texteDe(donnees, "prenom", 60);
  const nom = texteDe(donnees, "nom", 60);
  const dateNaissance = texteDe(donnees, "dateNaissance", 10);

  if (prenom.length === 0 || nom.length === 0) return null;
  if (!FORME_DATE.test(dateNaissance)) return null;
  if (dateNaissance >= aujourdhuiIso) return null;
  if (dateNaissance < dateDeNaissanceLaPlusAncienne(aujourdhuiIso)) return null;

  const postes = donnees.getAll("postes").filter((valeur): valeur is Poste => estPoste(valeur));
  if (postes.length === 0 || postes.length > 4) return null;

  const brutPied = donnees.get("piedFort");
  const piedFort: PiedFort = estPiedFort(brutPied) ? brutPied : "droit";

  const brutNumero = texteDe(donnees, "numero", 3);
  let numero: number | null = null;
  if (brutNumero.length > 0) {
    const lu = Number(brutNumero);
    if (!Number.isInteger(lu) || lu < 1 || lu > 99) return null;
    numero = lu;
  }

  // La taille : facultative, et bornée comme en base. Hors bornes, on refuse la
  // saisie entière plutôt que d'enregistrer une faute de frappe en silence.
  const brutTaille = texteDe(donnees, "tailleCm", 3);
  let tailleCm: number | null = null;
  if (brutTaille.length > 0) {
    const lue = Number(brutTaille);
    if (!Number.isInteger(lue) || lue < 120 || lue > 230) return null;
    tailleCm = lue;
  }

  // La nationalité : seulement si le formulaire porte le champ. Vide = non
  // renseignée ; un code inconnu fait refuser la saisie, comme la taille.
  let nationalite: string | null | undefined;
  if (donnees.has("nationalite")) {
    const brutPays = texteDe(donnees, "nationalite", 2).toUpperCase();
    if (brutPays.length === 0) nationalite = null;
    else if (estCodePays(brutPays)) nationalite = brutPays;
    else return null;
  }

  const representantNom = texteDe(donnees, "representantLegalNom", 120);
  const representantContact = texteDe(donnees, "representantLegalContact", 180);

  return {
    prenom,
    nom,
    dateNaissance,
    postes,
    piedFort,
    numero,
    tailleCm,
    ...(nationalite === undefined ? {} : { nationalite }),
    consentementDonnees: donnees.get("consentementDonnees") !== null,
    representantLegalNom: representantNom.length > 0 ? representantNom : null,
    representantLegalContact: representantContact.length > 0 ? representantContact : null,
    consentementRepresentant: donnees.get("consentementRepresentant") !== null,
  };
}
