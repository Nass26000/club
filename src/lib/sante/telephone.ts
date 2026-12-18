/**
 * Le suivi Santé du joueur, gardé DANS SON TÉLÉPHONE (D122) : rien ne part
 * dans la base de l'application, ni chez l'hébergeur. Une clé par compte et
 * par club : un autre compte sur le même téléphone ne voit rien.
 *
 * Le téléphone ne se croit pas lui-même : tout ce qui est relu est vérifié et
 * borné (une valeur abîmée est ignorée), et ce qui a plus de 12 mois est
 * retiré à chaque lecture (D84). Les opérations sont pures (suivi → suivi) :
 * l'écran les appelle, puis écrit le résultat.
 *
 * Branché sur `useSyncExternalStore` (comme `src/lib/exercices/memoire.ts`) :
 * le rendu serveur ne sait rien (`null`), le téléphone lit juste après.
 */

import { estIdentifiant } from "@/lib/forme";

import { dureeNuit, jourDansLaFenetre, lireNombre, minutesDe, totalEauDuJour } from "./calculs";
import {
  type AccesSante,
  AJOUTS_EAU,
  BORNES_SANTE,
  CONSERVATION_MOIS,
  type EauSante,
  FENETRE_SANTE,
  LIBELLE_MAX,
  type NuitSante,
  type PoulsSante,
  OBJECTIF_EAU_DEFAUT,
  type PoidsSante,
  type RepasSante,
  SOURCES_REPAS,
} from "./types";

export const PREFIXE_SUIVI = "clubxi.sante.v1.";

/** La clé d'un suivi : un compte, un club. */
export function cleSuivi(compte: string, club: string): string {
  return `${PREFIXE_SUIVI}${compte}.${club}`;
}

export type ProfilTelephone = {
  /** La taille servant à l'IMC ; `null` tant qu'elle n'est pas donnée. */
  tailleCm: number | null;
  /** Le jour de son accord (AAAA-MM-JJ). */
  activeLe: string;
  /** Le second accord, pour la photo (D84) : horodatage ISO, ou `null`. */
  photoIaLe: string | null;
  /** Son objectif d'eau du jour, en litres (D122). */
  objectifEauL: number;
};

export type SuiviSante = {
  profil: ProfilTelephone | null;
  repas: readonly RepasSante[];
  poids: readonly PoidsSante[];
  eau: readonly EauSante[];
  nuits: readonly NuitSante[];
  /** Les mesures du pouls au doigt (D137). */
  pouls: readonly PoulsSante[];
};

export const SUIVI_VIDE: SuiviSante = Object.freeze({
  profil: null,
  repas: [],
  poids: [],
  eau: [],
  nuits: [],
  pouls: [],
});

/** Les messages que l'écran affiche après une opération. */
export type IssueTelephone =
  | "sante-active"
  | "sante-repas"
  | "sante-repas-supprime"
  | "sante-poids"
  | "sante-taille"
  | "sante-eau"
  | "sante-eau-retiree"
  | "sante-objectif"
  | "sante-nuit"
  | "sante-pouls"
  | "sante-efface"
  | "sante-annule"
  | "sante-accord-manquant"
  | "sante-pas-active"
  | "sante-valeur-invalide"
  | "sante-hors-fenetre"
  | "sante-eau-max"
  | "sante-moins-de-15"
  | "sante-sans-fiche"
  | "sante-photo-acceptee"
  | "sante-photo-retiree"
  | "sante-photo-a-redonner"
  | "sante-photo-non-branchee"
  | "sante-photo-fermee"
  | "sante-photo-indisponible";

export type Resultat = { suivi: SuiviSante; issue: IssueTelephone };

/** Une liste ne grandit pas sans fin : au-delà, les plus anciennes partent. */
const LIGNES_MAX = 5000;

// --- Lire ce qui est stocké ---------------------------------------------------

const FORME_JOUR = /^\d{4}-\d{2}-\d{2}$/u;

/** Le premier jour gardé : 12 mois avant aujourd'hui (D84). */
export function limiteConservation(aujourdhui: string): string {
  const date = new Date(`${aujourdhui}T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - CONSERVATION_MOIS);
  return date.toISOString().slice(0, 10);
}

function objet(valeur: unknown): Record<string, unknown> | null {
  return typeof valeur === "object" && valeur !== null && !Array.isArray(valeur)
    ? (valeur as Record<string, unknown>)
    : null;
}

function nombreEntre(valeur: unknown, [min, max]: readonly [number, number]): valeur is number {
  return typeof valeur === "number" && Number.isFinite(valeur) && valeur >= min && valeur <= max;
}

function texteCourt(valeur: unknown, max: number): valeur is string {
  return typeof valeur === "string" && valeur.length <= max;
}

/** Garde les lignes lisibles, d'un jour gardé (ni trop vieux, ni dans le futur), les plus récentes au plus. */
function lignes<T extends { jour: string }>(
  brut: unknown,
  lire: (ligne: Record<string, unknown>) => T | null,
  premierJour: string,
  dernierJour: string
): T[] {
  if (!Array.isArray(brut)) return [];
  const gardees: T[] = [];
  for (const element of brut) {
    const ligne = objet(element);
    if (ligne === null) continue;
    const lue = lire(ligne);
    if (lue !== null && lue.jour >= premierJour && lue.jour <= dernierJour) gardees.push(lue);
  }
  return gardees.slice(-LIGNES_MAX);
}

function jourValide(valeur: unknown): valeur is string {
  return typeof valeur === "string" && FORME_JOUR.test(valeur);
}

function lireRepas(l: Record<string, unknown>): RepasSante | null {
  if (!estIdentifiant(l.id) || !jourValide(l.jour)) return null;
  if (!texteCourt(l.libelle, LIBELLE_MAX) || !nombreEntre(l.kcal, BORNES_SANTE.kcal)) return null;
  if (!Number.isInteger(l.kcal) || !(SOURCES_REPAS as readonly unknown[]).includes(l.source)) return null;
  if (!texteCourt(l.creeLe, 40)) return null;
  return { id: l.id, jour: l.jour, libelle: l.libelle, kcal: l.kcal, source: l.source as RepasSante["source"], creeLe: l.creeLe };
}

function lirePoids(l: Record<string, unknown>): PoidsSante | null {
  if (!estIdentifiant(l.id) || !jourValide(l.jour) || !nombreEntre(l.poidsKg, BORNES_SANTE.poids)) return null;
  return { id: l.id, jour: l.jour, poidsKg: Math.round(l.poidsKg * 10) / 10 };
}

function lireEau(l: Record<string, unknown>): EauSante | null {
  if (!estIdentifiant(l.id) || !jourValide(l.jour) || !texteCourt(l.creeLe, 40)) return null;
  if (!(AJOUTS_EAU as readonly unknown[]).includes(l.litres)) return null;
  return { id: l.id, jour: l.jour, litres: l.litres as number, creeLe: l.creeLe };
}

function lireNuit(l: Record<string, unknown>): NuitSante | null {
  if (!estIdentifiant(l.id) || !jourValide(l.jour)) return null;
  if (typeof l.coucher !== "string" || typeof l.lever !== "string") return null;
  if (dureeNuit(l.coucher, l.lever) === null) return null;
  return { id: l.id, jour: l.jour, coucher: l.coucher, lever: l.lever };
}

function lirePouls(l: Record<string, unknown>): PoulsSante | null {
  if (!estIdentifiant(l.id) || !jourValide(l.jour) || !texteCourt(l.heure, 40)) return null;
  if (!nombreEntre(l.bpm, BORNES_SANTE.pouls) || !Number.isInteger(l.bpm)) return null;
  if (!nombreEntre(l.marge, BORNES_SANTE.margePouls) || !Number.isInteger(l.marge)) return null;
  return { id: l.id, jour: l.jour, heure: l.heure, bpm: l.bpm, marge: l.marge };
}

function lireProfil(brut: unknown): ProfilTelephone | null {
  const p = objet(brut);
  if (p === null || !jourValide(p.activeLe)) return null;
  const tailleCm =
    nombreEntre(p.tailleCm, BORNES_SANTE.taille) && Number.isInteger(p.tailleCm) ? p.tailleCm : null;
  const photoIaLe = texteCourt(p.photoIaLe, 40) && p.photoIaLe !== "" ? p.photoIaLe : null;
  const objectifEauL = nombreEntre(p.objectifEauL, BORNES_SANTE.objectifEau) ? p.objectifEauL : OBJECTIF_EAU_DEFAUT;
  return { tailleCm, activeLe: p.activeLe, photoIaLe, objectifEauL };
}

/**
 * Relit un suivi stocké. Sans accord (profil absent ou abîmé), rien n'est
 * gardé : on ne montre jamais de données sans l'accord qui les permet.
 */
export function analyserSuivi(brut: string | null, aujourdhui: string): SuiviSante {
  if (brut === null) return SUIVI_VIDE;
  let lu: unknown;
  try {
    lu = JSON.parse(brut);
  } catch {
    return SUIVI_VIDE;
  }
  const racine = objet(lu);
  if (racine === null) return SUIVI_VIDE;
  const profil = lireProfil(racine.profil);
  if (profil === null) return SUIVI_VIDE;
  const premier = limiteConservation(aujourdhui);
  // Un jour d'avance toléré : l'horloge du téléphone peut différer un peu de Paris.
  const dernier = new Date(Date.parse(`${aujourdhui}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const nuits = new Map<string, NuitSante>();
  for (const nuit of lignes(racine.nuits, lireNuit, premier, dernier)) nuits.set(nuit.jour, nuit);
  const poids = new Map<string, PoidsSante>();
  for (const pesee of lignes(racine.poids, lirePoids, premier, dernier)) poids.set(pesee.jour, pesee);
  return {
    profil,
    repas: lignes(racine.repas, lireRepas, premier, dernier),
    poids: [...poids.values()],
    eau: lignes(racine.eau, lireEau, premier, dernier),
    nuits: [...nuits.values()],
    pouls: lignes(racine.pouls, lirePouls, premier, dernier),
  };
}

// --- Les opérations (pures) ---------------------------------------------------

function refusAcces(acces: AccesSante): IssueTelephone | null {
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

function sansSuivi(suivi: SuiviSante): Resultat | null {
  return suivi.profil === null ? { suivi, issue: "sante-pas-active" } : null;
}

/** Activer son suivi : il faut cocher l'accord (données de santé, RGPD art. 9) et avoir 15 ans (D84). */
export function activer(
  suivi: SuiviSante,
  formulaire: FormData,
  acces: AccesSante,
  aujourdhui: string
): Resultat {
  const ferme = refusAcces(acces);
  if (ferme !== null) return { suivi, issue: ferme };
  if (formulaire.get("accord") !== "oui") return { suivi, issue: "sante-accord-manquant" };
  const tailleCm = lireTaille(formulaire);
  if (tailleCm === undefined) return { suivi, issue: "sante-valeur-invalide" };
  if (suivi.profil !== null) return { suivi, issue: "sante-active" };
  return {
    suivi: { ...SUIVI_VIDE, profil: { tailleCm, activeLe: aujourdhui, photoIaLe: null, objectifEauL: OBJECTIF_EAU_DEFAUT } },
    issue: "sante-active",
  };
}

export function changerTaille(suivi: SuiviSante, formulaire: FormData): Resultat {
  if (suivi.profil === null) return { suivi, issue: "sante-pas-active" };
  const tailleCm = lireTaille(formulaire);
  if (tailleCm === undefined) return { suivi, issue: "sante-valeur-invalide" };
  return { suivi: { ...suivi, profil: { ...suivi.profil, tailleCm } }, issue: "sante-taille" };
}

/** Un repas : ses kcal (obligatoires), un court libellé, aujourd'hui ou hier. */
export function ajouterRepas(
  suivi: SuiviSante,
  formulaire: FormData,
  aujourdhui: string,
  id: string,
  maintenant: string
): Resultat {
  const refus = sansSuivi(suivi);
  if (refus !== null) return refus;
  const [min, max] = BORNES_SANTE.kcal;
  const kcal = lireNombre(formulaire.get("kcal"), min, max);
  if (kcal === null) return { suivi, issue: "sante-valeur-invalide" };
  const jour = jourDansLaFenetre(formulaire.get("jour"), aujourdhui, FENETRE_SANTE.repas);
  if (jour === null) return { suivi, issue: "sante-hors-fenetre" };
  const brut = formulaire.get("libelle");
  const libelle = (typeof brut === "string" ? brut : "").trim().replace(/\s+/gu, " ").slice(0, LIBELLE_MAX);
  const source = formulaire.get("source") === "photo" ? "photo" : "saisie";
  // Le même identifiant deux fois (double toucher) ne compte qu'une fois (TRD §5).
  if (suivi.repas.some((r) => r.id === id)) return { suivi, issue: "sante-repas" };
  const repas: RepasSante = { id, jour, libelle, kcal, source, creeLe: maintenant };
  return { suivi: { ...suivi, repas: [...suivi.repas, repas].slice(-LIGNES_MAX) }, issue: "sante-repas" };
}

export function supprimerRepas(suivi: SuiviSante, id: string): Resultat {
  if (!suivi.repas.some((r) => r.id === id)) return { suivi, issue: "sante-annule" };
  return { suivi: { ...suivi, repas: suivi.repas.filter((r) => r.id !== id) }, issue: "sante-repas-supprime" };
}

/** Un poids par jour : le second du même jour remplace le premier. */
export function enregistrerPoids(suivi: SuiviSante, formulaire: FormData, aujourdhui: string, id: string): Resultat {
  const refus = sansSuivi(suivi);
  if (refus !== null) return refus;
  const [min, max] = BORNES_SANTE.poids;
  const poidsKg = lireNombre(formulaire.get("poids"), min, max, 1);
  if (poidsKg === null) return { suivi, issue: "sante-valeur-invalide" };
  const jour = jourDansLaFenetre(formulaire.get("jour"), aujourdhui, FENETRE_SANTE.poids);
  if (jour === null) return { suivi, issue: "sante-hors-fenetre" };
  const poids = [...suivi.poids.filter((p) => p.jour !== jour), { id, jour, poidsKg }];
  return { suivi: { ...suivi, poids }, issue: "sante-poids" };
}

/** Un verre d'eau : 0,25 L ou 0,5 L, aujourd'hui ; au plus 10 L dans la journée. */
export function ajouterEau(
  suivi: SuiviSante,
  litres: number,
  aujourdhui: string,
  id: string,
  maintenant: string
): Resultat {
  const refus = sansSuivi(suivi);
  if (refus !== null) return refus;
  if (!(AJOUTS_EAU as readonly number[]).includes(litres)) return { suivi, issue: "sante-valeur-invalide" };
  if (suivi.eau.some((e) => e.id === id)) return { suivi, issue: "sante-eau" };
  if (totalEauDuJour(suivi.eau, aujourdhui) + litres > BORNES_SANTE.eauJour[1]) {
    return { suivi, issue: "sante-eau-max" };
  }
  const eau: EauSante = { id, jour: aujourdhui, litres, creeLe: maintenant };
  return { suivi: { ...suivi, eau: [...suivi.eau, eau].slice(-LIGNES_MAX) }, issue: "sante-eau" };
}

/** Retire le dernier verre noté aujourd'hui (une erreur de toucher). */
export function retirerDerniereEau(suivi: SuiviSante, aujourdhui: string): Resultat {
  const duJour = suivi.eau.filter((e) => e.jour === aujourdhui).sort((a, b) => a.creeLe.localeCompare(b.creeLe));
  const derniere = duJour.at(-1);
  if (derniere === undefined) return { suivi, issue: "sante-annule" };
  return { suivi: { ...suivi, eau: suivi.eau.filter((e) => e.id !== derniere.id) }, issue: "sante-eau-retiree" };
}

/** Son objectif d'eau, de 0,5 à 6 L. */
export function changerObjectifEau(suivi: SuiviSante, formulaire: FormData): Resultat {
  if (suivi.profil === null) return { suivi, issue: "sante-pas-active" };
  const [min, max] = BORNES_SANTE.objectifEau;
  const objectifEauL = lireNombre(formulaire.get("objectif"), min, max, 2);
  if (objectifEauL === null) return { suivi, issue: "sante-valeur-invalide" };
  return { suivi: { ...suivi, profil: { ...suivi.profil, objectifEauL } }, issue: "sante-objectif" };
}

/**
 * Une nuit : heure du coucher et du lever (« HH:MM »), pour le jour du lever,
 * 7 jours en arrière au plus. Une nouvelle saisie pour la même nuit remplace
 * la première.
 */
export function enregistrerNuit(suivi: SuiviSante, formulaire: FormData, aujourdhui: string, id: string): Resultat {
  const refus = sansSuivi(suivi);
  if (refus !== null) return refus;
  const coucher = formulaire.get("coucher");
  const lever = formulaire.get("lever");
  if (typeof coucher !== "string" || typeof lever !== "string") return { suivi, issue: "sante-valeur-invalide" };
  if (minutesDe(coucher) === null || minutesDe(lever) === null || dureeNuit(coucher, lever) === null) {
    return { suivi, issue: "sante-valeur-invalide" };
  }
  const jour = jourDansLaFenetre(formulaire.get("jour"), aujourdhui, FENETRE_SANTE.nuit);
  if (jour === null) return { suivi, issue: "sante-hors-fenetre" };
  const nuits = [...suivi.nuits.filter((n) => n.jour !== jour), { id, jour, coucher, lever }];
  return { suivi: { ...suivi, nuits }, issue: "sante-nuit" };
}

/**
 * Une mesure du pouls au doigt (D137), faite et vérifiée par l'écran
 * (`analyserPouls`) : on ne garde que le pouls et sa marge, jamais l'image.
 * Le même identifiant deux fois (double toucher) ne compte qu'une fois.
 */
export function enregistrerPouls(
  suivi: SuiviSante,
  mesure: { bpm: number; marge: number },
  aujourdhui: string,
  id: string,
  maintenant: string
): Resultat {
  const refus = sansSuivi(suivi);
  if (refus !== null) return refus;
  const [min, max] = BORNES_SANTE.pouls;
  const [margeMin, margeMax] = BORNES_SANTE.margePouls;
  if (!Number.isInteger(mesure.bpm) || mesure.bpm < min || mesure.bpm > max) {
    return { suivi, issue: "sante-valeur-invalide" };
  }
  if (!Number.isInteger(mesure.marge) || mesure.marge < margeMin || mesure.marge > margeMax) {
    return { suivi, issue: "sante-valeur-invalide" };
  }
  if (suivi.pouls.some((p) => p.id === id)) return { suivi, issue: "sante-pouls" };
  const ligne: PoulsSante = { id, jour: aujourdhui, heure: maintenant, bpm: mesure.bpm, marge: mesure.marge };
  return { suivi: { ...suivi, pouls: [...suivi.pouls, ligne].slice(-LIGNES_MAX) }, issue: "sante-pouls" };
}

/**
 * Le second accord (D84) : la photo part chez Anthropic. Il faut cocher pour le
 * donner. `maintenant` : pour l'accord, la date notée par la base (D123), qui
 * l'a enregistrée avant ; pour le retrait, l'heure du téléphone suffit.
 */
export function changerAccordPhoto(suivi: SuiviSante, formulaire: FormData, maintenant: string): Resultat {
  if (suivi.profil === null) return { suivi, issue: "sante-pas-active" };
  const choix = formulaire.get("photo");
  if (choix === "retirer") {
    return { suivi: { ...suivi, profil: { ...suivi.profil, photoIaLe: null } }, issue: "sante-photo-retiree" };
  }
  if (choix !== "accepter") return { suivi, issue: "sante-annule" };
  if (formulaire.get("accord") !== "oui") return { suivi, issue: "sante-accord-manquant" };
  return { suivi: { ...suivi, profil: { ...suivi.profil, photoIaLe: maintenant } }, issue: "sante-photo-acceptee" };
}

/**
 * La base ne connaît pas (ou plus) l'accord photo de ce joueur (D123 : jamais
 * noté, ou plus de 12 mois) : le téléphone l'oublie, la case revient.
 */
export function oublierAccordPhoto(suivi: SuiviSante): Resultat {
  if (suivi.profil === null || suivi.profil.photoIaLe === null) return { suivi, issue: "sante-photo-a-redonner" };
  return { suivi: { ...suivi, profil: { ...suivi.profil, photoIaLe: null } }, issue: "sante-photo-a-redonner" };
}

// --- Le magasin, côté téléphone ---------------------------------------------

const enMemoire = new Map<string, SuiviSante>();
const abonnes = new Set<() => void>();
let ecouteAutresOnglets = false;

function stockage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Navigation privée ou stockage refusé.
    return null;
  }
}

function prevenir(): void {
  for (const abonne of abonnes) abonne();
}

/**
 * Relit une clé du téléphone et y remet ce qui a été relu : ce qui a plus de
 * 12 mois, ce qui est abîmé, ou un suivi sans accord quitte VRAIMENT le
 * téléphone (D84, D122), pas seulement l'écran.
 */
function relireEtRanger(magasin: Storage | null, cle: string, aujourdhui: string): SuiviSante {
  let brut: string | null = null;
  try {
    brut = magasin?.getItem(cle) ?? null;
  } catch {
    brut = null;
  }
  const suivi = analyserSuivi(brut, aujourdhui);
  if (magasin !== null && brut !== null) {
    try {
      if (suivi.profil === null) magasin.removeItem(cle);
      else {
        const range = JSON.stringify(suivi);
        if (range !== brut) magasin.setItem(cle, range);
      }
    } catch {
      // Stockage refusé : l'écran ne montre de toute façon que le suivi relu.
    }
  }
  return suivi;
}

/** Le suivi de ce compte dans ce club, relu une fois puis gardé en mémoire. */
export function lireSuivi(cle: string, aujourdhui: string): SuiviSante {
  const deja = enMemoire.get(cle);
  if (deja !== undefined) return deja;
  const suivi = relireEtRanger(stockage(), cle, aujourdhui);
  enMemoire.set(cle, suivi);
  return suivi;
}

/**
 * Le ménage des 12 mois sur TOUS les suivis de ce téléphone, quel que soit le
 * compte, connecté ou non (D84, D122) : un joueur parti qui ne revient jamais
 * sur ce téléphone voit tout de même ses vieilles données s'effacer. Cette
 * règle ne dépend d'aucun compte : elle ne peut rien effacer à tort.
 */
export function purgerTelephone(aujourdhui: string): number {
  const magasin = stockage();
  if (magasin === null) return 0;
  const cles: string[] = [];
  try {
    for (let index = 0; index < magasin.length; index += 1) {
      const cle = magasin.key(index);
      if (cle !== null && cle.startsWith(PREFIXE_SUIVI)) cles.push(cle);
    }
  } catch {
    return 0;
  }
  let effaces = 0;
  for (const cle of cles) {
    enMemoire.delete(cle);
    if (relireEtRanger(magasin, cle, aujourdhui).profil === null) effaces += 1;
  }
  if (cles.length > 0) prevenir();
  return effaces;
}

/** Écrit le suivi ; sans profil (aucun accord), rien ne reste dans le téléphone. */
export function ecrireSuivi(cle: string, suivi: SuiviSante): boolean {
  enMemoire.set(cle, suivi);
  let ecrit = true;
  try {
    const magasin = stockage();
    if (magasin === null) ecrit = false;
    else if (suivi.profil === null) magasin.removeItem(cle);
    else magasin.setItem(cle, JSON.stringify(suivi));
  } catch {
    // Stockage plein ou refusé : le suivi vit le temps de la page.
    ecrit = false;
  }
  prevenir();
  return ecrit;
}

/** Tout effacer pour ce compte dans ce club (RGPD). */
export function effacerSuivi(cle: string): void {
  enMemoire.set(cle, SUIVI_VIDE);
  try {
    stockage()?.removeItem(cle);
  } catch {
    // Rien à effacer.
  }
  prevenir();
}

/**
 * Départ du club (D84, D122) : efface dans ce téléphone le suivi de ce compte
 * pour tout club où il n'est plus joueur. Rend le nombre de suivis effacés.
 */
export function nettoyerAutresClubs(compte: string, clubsJoueur: readonly string[]): number {
  const magasin = stockage();
  if (magasin === null) return 0;
  const debut = `${PREFIXE_SUIVI}${compte}.`;
  const gardees = new Set(clubsJoueur.map((club) => cleSuivi(compte, club)));
  const aEffacer: string[] = [];
  try {
    for (let index = 0; index < magasin.length; index += 1) {
      const cle = magasin.key(index);
      if (cle !== null && cle.startsWith(debut) && !gardees.has(cle)) aEffacer.push(cle);
    }
  } catch {
    return 0;
  }
  for (const cle of aEffacer) effacerSuivi(cle);
  return aEffacer.length;
}

export function abonnerSuivi(abonne: () => void): () => void {
  abonnes.add(abonne);
  // Un autre onglet a écrit : on relira.
  if (!ecouteAutresOnglets && typeof window !== "undefined") {
    ecouteAutresOnglets = true;
    window.addEventListener("storage", (evenement) => {
      if (evenement.key === null || evenement.key.startsWith(PREFIXE_SUIVI)) {
        if (evenement.key === null) enMemoire.clear();
        else enMemoire.delete(evenement.key);
        prevenir();
      }
    });
  }
  return () => {
    abonnes.delete(abonne);
  };
}

/** Pour les tests : oublier ce qui a été relu. */
export function oublierMemoireSuivis(): void {
  enMemoire.clear();
}
