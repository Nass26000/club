/**
 * La fiche joueur de la fenêtre de création et de modification : contrôle de
 * chaque champ, le même dans le navigateur (pour dire tout de suite ce qui ne
 * va pas) et sur le serveur (qui ne fait jamais confiance au navigateur). La
 * base refait ses propres contrôles derrière.
 *
 * Fonction pure, testée sans base.
 */

import { estCodePays } from "@/lib/joueurs/pays";
import { estPiedFort, estPoste, MAJORITE, type PiedFort, type Poste } from "@/lib/joueurs/types";

import {
  ACCELERATIONS,
  DISPONIBILITES,
  OBJECTIFS,
  STATUTS_ADMINISTRATIFS,
  STYLES_JEU,
  type Acceleration,
  type Disponibilite,
  type Objectif,
  type StatutAdministratif,
  type StyleJeu,
} from "./types";

export type SaisieFiche = {
  prenom: string;
  nom: string;
  dateNaissance: string;
  nationalite: string | null;
  tailleCm: number | null;
  poidsKg: number | null;
  numeroLicence: string | null;
  numero: number | null;
  dateArrivee: string | null;
  statutAdministratif: StatutAdministratif | null;
  postes: Poste[];
  piedFort: PiedFort;
  roleSportif: string | null;
  objectifTactique: Objectif | null;
  typeAcceleration: Acceleration | null;
  stylesJeu: StyleJeu[];
  disponibilite: Disponibilite | null;
  reprisePrevue: string | null;
  forme: number | null;
  moral: number | null;
  conditionPct: number | null;
  energiePct: number | null;
  consentementDonnees: boolean;
  representantLegalNom: string | null;
  representantLegalContact: string | null;
  consentementRepresentant: boolean;
};

/** Le nom de chaque champ qui peut être en erreur, pour placer le message sous le bon champ. */
export type ChampFiche = keyof SaisieFiche;

export type ErreurChamp =
  | "OBLIGATOIRE"
  | "TROP_LONG"
  | "DATE_INVALIDE"
  | "DATE_FUTURE"
  | "DATE_TROP_ANCIENNE"
  | "HORS_BORNES"
  | "FORMAT"
  | "EN_DOUBLE"
  | "VALEUR_INCONNUE"
  | "REPRISE_SANS_INDISPONIBILITE"
  | "REPRESENTANT_INCOMPLET";

export type ResultatFiche =
  | { ok: true; fiche: SaisieFiche }
  | { ok: false; erreurs: Partial<Record<ChampFiche, ErreurChamp>> };

const DATE = /^\d{4}-\d{2}-\d{2}$/u;
const LICENCE = /^[0-9A-Za-z-]{4,20}$/u;

function texte(valeur: unknown): string {
  return typeof valeur === "string" ? valeur.trim() : "";
}

function dateValide(valeur: string): boolean {
  if (!DATE.test(valeur)) return false;
  const date = new Date(`${valeur}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === valeur;
}

/** Un entier dans des bornes, ou `null` si le champ est vide ; `undefined` si invalide. */
function entier(valeur: unknown, min: number, max: number): number | null | undefined {
  if (valeur === null || valeur === undefined || valeur === "") return null;
  const nombre = typeof valeur === "number" ? valeur : Number(String(valeur).trim());
  if (!Number.isInteger(nombre) || nombre < min || nombre > max) return undefined;
  return nombre;
}

function dansListe<T extends string>(liste: readonly T[], valeur: unknown): T | null | undefined {
  if (valeur === null || valeur === undefined || valeur === "") return null;
  return typeof valeur === "string" && (liste as readonly string[]).includes(valeur)
    ? (valeur as T)
    : undefined;
}

/**
 * Lit une saisie brute (objet venu du navigateur) et rend la fiche propre, ou
 * la liste des champs en erreur. `aujourdhui` est passé pour que le contrôle
 * de date soit testable, et le même partout.
 */
export function validerFiche(brut: Record<string, unknown>, aujourdhui: string): ResultatFiche {
  const erreurs: Partial<Record<ChampFiche, ErreurChamp>> = {};

  const prenom = texte(brut.prenom);
  const nom = texte(brut.nom);
  if (prenom.length === 0) erreurs.prenom = "OBLIGATOIRE";
  else if (prenom.length > 60) erreurs.prenom = "TROP_LONG";
  if (nom.length === 0) erreurs.nom = "OBLIGATOIRE";
  else if (nom.length > 60) erreurs.nom = "TROP_LONG";

  const dateNaissance = texte(brut.dateNaissance);
  if (dateNaissance.length === 0) erreurs.dateNaissance = "OBLIGATOIRE";
  else if (!dateValide(dateNaissance)) erreurs.dateNaissance = "DATE_INVALIDE";
  else if (dateNaissance >= aujourdhui) erreurs.dateNaissance = "DATE_FUTURE";
  else if (Number(dateNaissance.slice(0, 4)) < Number(aujourdhui.slice(0, 4)) - 100) {
    erreurs.dateNaissance = "DATE_TROP_ANCIENNE";
  }

  const brutPays = texte(brut.nationalite).toUpperCase();
  const nationalite = brutPays.length === 0 ? null : brutPays;
  if (nationalite !== null && !estCodePays(nationalite)) erreurs.nationalite = "VALEUR_INCONNUE";

  const tailleCm = entier(brut.tailleCm, 120, 230);
  if (tailleCm === undefined) erreurs.tailleCm = "HORS_BORNES";
  const poidsKg = entier(brut.poidsKg, 35, 160);
  if (poidsKg === undefined) erreurs.poidsKg = "HORS_BORNES";
  const numero = entier(brut.numero, 1, 99);
  if (numero === undefined) erreurs.numero = "HORS_BORNES";

  const brutLicence = texte(brut.numeroLicence);
  const numeroLicence = brutLicence.length === 0 ? null : brutLicence;
  if (numeroLicence !== null && !LICENCE.test(numeroLicence)) erreurs.numeroLicence = "FORMAT";

  const brutArrivee = texte(brut.dateArrivee);
  const dateArrivee = brutArrivee.length === 0 ? null : brutArrivee;
  if (dateArrivee !== null) {
    if (!dateValide(dateArrivee)) erreurs.dateArrivee = "DATE_INVALIDE";
    else if (dateArrivee > aujourdhui) erreurs.dateArrivee = "DATE_FUTURE";
  }

  const statutAdministratif = dansListe(STATUTS_ADMINISTRATIFS, brut.statutAdministratif);
  if (statutAdministratif === undefined) erreurs.statutAdministratif = "VALEUR_INCONNUE";

  const postesBruts = Array.isArray(brut.postes) ? brut.postes : [];
  const postes = [...new Set(postesBruts.filter(estPoste))];
  if (postes.length === 0) erreurs.postes = "OBLIGATOIRE";
  else if (postes.length !== postesBruts.length || postes.length > 4) erreurs.postes = "VALEUR_INCONNUE";

  const piedFort = estPiedFort(brut.piedFort) ? brut.piedFort : null;
  if (piedFort === null) erreurs.piedFort = "OBLIGATOIRE";

  const brutRole = texte(brut.roleSportif);
  const roleSportif = brutRole.length === 0 ? null : brutRole;
  if (roleSportif !== null && roleSportif.length > 40) erreurs.roleSportif = "TROP_LONG";

  const objectifTactique = dansListe(OBJECTIFS, brut.objectifTactique);
  if (objectifTactique === undefined) erreurs.objectifTactique = "VALEUR_INCONNUE";
  const typeAcceleration = dansListe(ACCELERATIONS, brut.typeAcceleration);
  if (typeAcceleration === undefined) erreurs.typeAcceleration = "VALEUR_INCONNUE";

  const stylesBruts = Array.isArray(brut.stylesJeu) ? brut.stylesJeu : [];
  const stylesJeu = [
    ...new Set(
      stylesBruts.filter(
        (style): style is StyleJeu =>
          typeof style === "string" && (STYLES_JEU as readonly string[]).includes(style)
      )
    ),
  ];
  if (stylesJeu.length !== stylesBruts.length || stylesJeu.length > 10) {
    erreurs.stylesJeu = "VALEUR_INCONNUE";
  }

  const disponibilite = dansListe(DISPONIBILITES, brut.disponibilite);
  if (disponibilite === undefined) erreurs.disponibilite = "VALEUR_INCONNUE";
  const brutReprise = texte(brut.reprisePrevue);
  const reprisePrevue = brutReprise.length === 0 ? null : brutReprise;
  if (reprisePrevue !== null) {
    if (!dateValide(reprisePrevue)) erreurs.reprisePrevue = "DATE_INVALIDE";
    else if (disponibilite === null || disponibilite === undefined || disponibilite === "disponible") {
      erreurs.reprisePrevue = "REPRISE_SANS_INDISPONIBILITE";
    }
  }

  const forme = entier(brut.forme, 1, 5);
  if (forme === undefined) erreurs.forme = "HORS_BORNES";
  const moral = entier(brut.moral, 1, 5);
  if (moral === undefined) erreurs.moral = "HORS_BORNES";
  const conditionPct = entier(brut.conditionPct, 0, 100);
  if (conditionPct === undefined) erreurs.conditionPct = "HORS_BORNES";
  const energiePct = entier(brut.energiePct, 0, 100);
  if (energiePct === undefined) erreurs.energiePct = "HORS_BORNES";

  const representantNom = texte(brut.representantLegalNom);
  const representantContact = texte(brut.representantLegalContact);
  if (representantNom.length > 120) erreurs.representantLegalNom = "TROP_LONG";
  if (representantContact.length > 180) erreurs.representantLegalContact = "TROP_LONG";
  const consentementRepresentant = brut.consentementRepresentant === true;
  if (
    consentementRepresentant &&
    (representantNom.length === 0 || representantContact.length === 0)
  ) {
    erreurs.consentementRepresentant = "REPRESENTANT_INCOMPLET";
  }

  if (Object.keys(erreurs).length > 0) return { ok: false, erreurs };

  return {
    ok: true,
    fiche: {
      prenom,
      nom,
      dateNaissance,
      nationalite,
      tailleCm: tailleCm ?? null,
      poidsKg: poidsKg ?? null,
      numeroLicence,
      numero: numero ?? null,
      dateArrivee,
      statutAdministratif: statutAdministratif ?? null,
      postes,
      piedFort: piedFort as PiedFort,
      roleSportif,
      objectifTactique: objectifTactique ?? null,
      typeAcceleration: typeAcceleration ?? null,
      stylesJeu,
      disponibilite: disponibilite ?? null,
      reprisePrevue,
      forme: forme ?? null,
      moral: moral ?? null,
      conditionPct: conditionPct ?? null,
      energiePct: energiePct ?? null,
      consentementDonnees: brut.consentementDonnees === true,
      representantLegalNom: representantNom.length === 0 ? null : representantNom,
      representantLegalContact: representantContact.length === 0 ? null : representantContact,
      consentementRepresentant,
    },
  };
}

/** Âge en années révolues, calculé : jamais saisi. */
export function ageCalcule(dateNaissance: string, aujourdhui: string): number | null {
  if (!dateValide(dateNaissance) || dateNaissance >= aujourdhui) return null;
  const [a, m, j] = dateNaissance.split("-").map(Number) as [number, number, number];
  const [ra, rm, rj] = aujourdhui.split("-").map(Number) as [number, number, number];
  return ra - a - (rm < m || (rm === m && rj < j) ? 1 : 0);
}

export function estMineurA(dateNaissance: string, aujourdhui: string): boolean {
  const age = ageCalcule(dateNaissance, aujourdhui);
  return age !== null && age < MAJORITE;
}
