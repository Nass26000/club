/**
 * Les opérations de l'onglet Santé (D83), les mêmes pour la vraie base et pour
 * la maquette : seul le « magasin » change. Pures à magasin donné, donc testables.
 *
 * Le serveur ne croit pas le téléphone : le jour est celui de Paris côté
 * serveur, chaque valeur est relue dans ses bornes, l'identifiant est créé ici.
 */

import { randomUUID } from "node:crypto";

import { estIdentifiant } from "@/lib/forme";

import { jourDansLaFenetre, lireNombre } from "./calculs";
import {
  BORNES_SANTE,
  type DonneesSante,
  FENETRE_SANTE,
  LIBELLE_MAX,
  type PasSante,
  type PoidsSante,
  type RepasSante,
} from "./types";

export type MagasinSante = {
  /** `null` : la base n'est pas à jour (migration 0015 non jouée). */
  lire(): Promise<DonneesSante | null>;
  activer(tailleCm: number | null): Promise<void>;
  changerTaille(tailleCm: number | null): Promise<void>;
  ajouterRepas(repas: Omit<RepasSante, "creeLe">): Promise<void>;
  supprimerRepas(id: string): Promise<void>;
  /** Un poids par jour : le second du même jour remplace le premier. */
  enregistrerPoids(poids: PoidsSante): Promise<void>;
  /** Un total de pas par jour : le second remplace le premier. */
  enregistrerPas(pas: PasSante): Promise<void>;
  /** Tout effacer : profil, repas, poids, pas (RGPD). */
  effacerTout(): Promise<void>;
};

export type IssueSante =
  | "sante-active"
  | "sante-repas"
  | "sante-repas-supprime"
  | "sante-poids"
  | "sante-pas"
  | "sante-taille"
  | "sante-efface"
  | "sante-annule"
  | "sante-accord-manquant"
  | "sante-pas-active"
  | "sante-valeur-invalide"
  | "sante-hors-fenetre"
  | "base-pas-a-jour";

/** La taille, facultative : vide → `null` ; hors bornes → `undefined` (refus). */
function lireTaille(formulaire: FormData): number | null | undefined {
  const brut = formulaire.get("taille");
  if (brut === null || (typeof brut === "string" && brut.trim() === "")) return null;
  const [min, max] = BORNES_SANTE.taille;
  return lireNombre(brut, min, max) ?? undefined;
}

/** Les lectures communes : la base est-elle prête, le suivi est-il activé ? */
async function suiviActive(magasin: MagasinSante): Promise<IssueSante | null> {
  const donnees = await magasin.lire();
  if (donnees === null) return "base-pas-a-jour";
  return donnees.profil === null ? "sante-pas-active" : null;
}

/** Activer son suivi : il faut cocher l'accord (données de santé, RGPD art. 9). */
export async function activerSante(magasin: MagasinSante, formulaire: FormData): Promise<IssueSante> {
  if (formulaire.get("accord") !== "oui") return "sante-accord-manquant";
  const taille = lireTaille(formulaire);
  if (taille === undefined) return "sante-valeur-invalide";
  const donnees = await magasin.lire();
  if (donnees === null) return "base-pas-a-jour";
  if (donnees.profil !== null) return "sante-active";
  await magasin.activer(taille);
  return "sante-active";
}

export async function changerTaille(magasin: MagasinSante, formulaire: FormData): Promise<IssueSante> {
  const taille = lireTaille(formulaire);
  if (taille === undefined) return "sante-valeur-invalide";
  const refus = await suiviActive(magasin);
  if (refus !== null) return refus;
  await magasin.changerTaille(taille);
  return "sante-taille";
}

/** Un repas : ses kcal (obligatoires), un court libellé, aujourd'hui ou hier. */
export async function ajouterRepas(
  magasin: MagasinSante,
  formulaire: FormData,
  aujourdhui: string
): Promise<IssueSante> {
  const [min, max] = BORNES_SANTE.kcal;
  const kcal = lireNombre(formulaire.get("kcal"), min, max);
  if (kcal === null) return "sante-valeur-invalide";
  const jour = jourDansLaFenetre(formulaire.get("jour"), aujourdhui, FENETRE_SANTE.repas);
  if (jour === null) return "sante-hors-fenetre";
  const brut = formulaire.get("libelle");
  const libelle = (typeof brut === "string" ? brut : "").trim().replace(/\s+/g, " ").slice(0, LIBELLE_MAX);
  const source = formulaire.get("source") === "photo" ? "photo" : "saisie";
  const refus = await suiviActive(magasin);
  if (refus !== null) return refus;
  // L'identifiant vient du formulaire (créé à son affichage) : un second envoi du même
  // repas retombe sur la même ligne au lieu d'en créer une autre (TRD §5).
  const id = formulaire.get("id");
  await magasin.ajouterRepas({ id: estIdentifiant(id) ? id : randomUUID(), jour, libelle, kcal, source });
  return "sante-repas";
}

export async function supprimerRepas(magasin: MagasinSante, formulaire: FormData): Promise<IssueSante> {
  const id = formulaire.get("id");
  if (!estIdentifiant(id)) return "sante-annule";
  await magasin.supprimerRepas(id);
  return "sante-repas-supprime";
}

export async function enregistrerPoids(
  magasin: MagasinSante,
  formulaire: FormData,
  aujourdhui: string
): Promise<IssueSante> {
  const [min, max] = BORNES_SANTE.poids;
  const poidsKg = lireNombre(formulaire.get("poids"), min, max, 1);
  if (poidsKg === null) return "sante-valeur-invalide";
  const jour = jourDansLaFenetre(formulaire.get("jour"), aujourdhui, FENETRE_SANTE.poids);
  if (jour === null) return "sante-hors-fenetre";
  const refus = await suiviActive(magasin);
  if (refus !== null) return refus;
  await magasin.enregistrerPoids({ id: randomUUID(), jour, poidsKg });
  return "sante-poids";
}

export async function enregistrerPas(
  magasin: MagasinSante,
  formulaire: FormData,
  aujourdhui: string
): Promise<IssueSante> {
  const [min, max] = BORNES_SANTE.pas;
  const pas = lireNombre(formulaire.get("pas"), min, max);
  if (pas === null) return "sante-valeur-invalide";
  const jour = jourDansLaFenetre(formulaire.get("jour"), aujourdhui, FENETRE_SANTE.pas);
  if (jour === null) return "sante-hors-fenetre";
  const refus = await suiviActive(magasin);
  if (refus !== null) return refus;
  await magasin.enregistrerPas({ id: randomUUID(), jour, pas });
  return "sante-pas";
}

export async function effacerSante(magasin: MagasinSante, formulaire: FormData): Promise<IssueSante> {
  if (formulaire.get("confirmation") !== "oui") return "sante-annule";
  await magasin.effacerTout();
  return "sante-efface";
}
