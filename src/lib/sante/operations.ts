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
import { type EstimationBrute, type Estimateur, lireImageJpeg } from "./estimation";
import {
  type AccesSante,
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
  /** L'onglet est-il ouvert à cette personne (15 ans ou plus, fiche reliée) ? D84. */
  acces(): Promise<AccesSante>;
  /** Donner (`true`) ou retirer (`false`) l'accord pour l'estimation par photo. */
  accordPhoto(accepte: boolean): Promise<void>;
  /** Compter une estimation ; `false` : plafond du jour atteint, ou pas le droit. */
  reserverEstimation(): Promise<boolean>;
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
  | "sante-moins-de-15"
  | "sante-sans-fiche"
  | "sante-photo-acceptee"
  | "sante-photo-retiree"
  | "base-pas-a-jour";

/** Ce que reçoit le téléphone après l'envoi d'une photo (D84). */
export type ResultatEstimation =
  | ({ etat: "estime" } & EstimationBrute)
  | {
      etat:
        | "non-branchee"
        | "image-invalide"
        | "sans-accord"
        | "plafond"
        | "illisible"
        | "indisponible"
        | "ferme";
    };

function refusAcces(acces: AccesSante): IssueSante | null {
  if (acces === "moins-de-15") return "sante-moins-de-15";
  if (acces === "sans-fiche") return "sante-sans-fiche";
  return null;
}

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
  const ferme = refusAcces(await magasin.acces());
  if (ferme !== null) return ferme;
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

/**
 * L'accord pour l'estimation des kcal par photo (D84) : la photo part chez
 * Anthropic, hors Union européenne. Il faut cocher pour le donner ; on le
 * retire d'un toucher.
 */
export async function changerAccordPhoto(magasin: MagasinSante, formulaire: FormData): Promise<IssueSante> {
  const choix = formulaire.get("photo");
  if (choix !== "accepter" && choix !== "retirer") return "sante-annule";
  if (choix === "accepter" && formulaire.get("accord") !== "oui") return "sante-accord-manquant";
  const refus = await suiviActive(magasin);
  if (refus !== null) return refus;
  await magasin.accordPhoto(choix === "accepter");
  return choix === "accepter" ? "sante-photo-acceptee" : "sante-photo-retiree";
}

/**
 * Estimer les kcal d'une photo (D84). Dans l'ordre : l'estimation est-elle
 * branchée, la photo est-elle un JPEG raisonnable, l'onglet est-il ouvert, le
 * suivi et l'accord photo sont-ils donnés, reste-t-il une estimation
 * aujourd'hui. L'IA n'est appelée qu'à la fin. Rien n'est enregistré : le
 * joueur relit, corrige, puis ajoute son repas.
 */
export async function estimerKcal(
  magasin: MagasinSante,
  brut: unknown,
  estimateur: Estimateur | null
): Promise<ResultatEstimation> {
  if (estimateur === null) return { etat: "non-branchee" };
  const image = lireImageJpeg(brut);
  if (image === null) return { etat: "image-invalide" };
  if ((await magasin.acces()) !== "ouvert") return { etat: "ferme" };
  const donnees = await magasin.lire();
  if (donnees?.profil == null || donnees.profil.photoIaLe === null) return { etat: "sans-accord" };
  let estimation: EstimationBrute | null;
  try {
    if (!(await magasin.reserverEstimation())) return { etat: "plafond" };
    estimation = await estimateur(image);
  } catch {
    return { etat: "indisponible" };
  }
  return estimation === null ? { etat: "illisible" } : { etat: "estime", ...estimation };
}

/**
 * La réponse de la base avant une estimation (migration 0029) : `"ok"`, ou la
 * raison du refus ; `"absent"` : la 0029 n'est pas jouée.
 */
export type ReservationTelephone = "ok" | "plafond" | "sans-accord" | "ferme" | "absent";

/** Ce que l'estimation demande au serveur quand le suivi vit dans le téléphone (D122). */
export type ControleEstimation = {
  /** L'onglet est-il ouvert à cette personne (15 ans ou plus, fiche reliée) ? D84. */
  acces(): Promise<AccesSante>;
  /** Compter une estimation : la base vérifie rôle, âge, accord photo noté (D123) et plafond. */
  reserverEstimation(): Promise<ReservationTelephone>;
};

/**
 * Estimer les kcal d'une photo quand le suivi vit dans le téléphone (D122).
 * Le serveur ne voit pas le suivi, gardé dans le téléphone. Il vérifie, dans
 * l'ordre : estimation branchée, JPEG raisonnable, onglet ouvert (15 ans),
 * puis la base : accord photo noté et pas retiré (D123), compteur du jour.
 * L'IA vient en dernier.
 */
export async function estimerKcalTelephone(
  controle: ControleEstimation,
  brut: unknown,
  estimateur: Estimateur | null
): Promise<ResultatEstimation> {
  if (estimateur === null) return { etat: "non-branchee" };
  const image = lireImageJpeg(brut);
  if (image === null) return { etat: "image-invalide" };
  if ((await controle.acces()) !== "ouvert") return { etat: "ferme" };
  let estimation: EstimationBrute | null;
  try {
    const reserve = await controle.reserverEstimation();
    if (reserve === "absent") return { etat: "non-branchee" };
    if (reserve !== "ok") return { etat: reserve };
    estimation = await estimateur(image);
  } catch {
    return { etat: "indisponible" };
  }
  return estimation === null ? { etat: "illisible" } : { etat: "estime", ...estimation };
}

/** Ce que rend l'action qui note l'accord photo (D123). */
export type ResultatAccordPhoto =
  | { etat: "note"; le: string }
  | { etat: "non-branchee" | "ferme" | "indisponible" };

/** Ce que noter l'accord photo demande au serveur (D123). */
export type ControleAccordPhoto = {
  /** L'onglet est-il ouvert à cette personne (15 ans ou plus, fiche reliée) ? D84. */
  acces(): Promise<AccesSante>;
  /** Noter dans la base : la date de la base, `null` si refusé, `"absent"` sans la 0029. */
  noter(accord: boolean): Promise<string | null | "absent">;
};

/**
 * Donner ou retirer l'accord photo (D84, D123) : la base en garde la date,
 * jamais celle du téléphone, et rien d'autre. Donner demande l'estimation
 * branchée et l'onglet ouvert ; retirer est toujours permis (RGPD art. 7.3).
 */
export async function noterAccordPhoto(
  controle: ControleAccordPhoto,
  accord: unknown,
  branchee: boolean
): Promise<ResultatAccordPhoto> {
  if (typeof accord !== "boolean") return { etat: "ferme" };
  try {
    if (accord) {
      if (!branchee) return { etat: "non-branchee" };
      if ((await controle.acces()) !== "ouvert") return { etat: "ferme" };
    }
    const le = await controle.noter(accord);
    if (le === "absent") return { etat: "non-branchee" };
    return le === null ? { etat: "ferme" } : { etat: "note", le };
  } catch {
    return { etat: "indisponible" };
  }
}
