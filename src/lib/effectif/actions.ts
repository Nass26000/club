"use server";

/**
 * Actions serveur du module Effectif refondu.
 *
 * Elles RENDENT un résultat au lieu de rediriger : la fenêtre reste ouverte,
 * la saisie n'est pas perdue en cas d'erreur, et l'écran se met à jour sans
 * rechargement complet (`router.refresh()` côté navigateur).
 *
 * Chaque action revérifie la forme de ce qui arrive (le navigateur peut
 * mentir), puis laisse la BASE décider du droit (RLS, fonctions contrôlées).
 */

import { revalidatePath } from "next/cache";

import { textes } from "@/textes/fr";

import { codeDe, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { dansLaListe, estIdentifiant } from "@/lib/forme";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";

import {
  deposerPhotoJoueur,
  effacerJoueur,
  lireApercuEffacement,
  retirerPhotoJoueur,
} from "@/lib/joueurs/depot";
import type { ApercuEffacement } from "@/lib/joueurs/effacement";

import { exigerModuleAction } from "@/lib/modules/acces";
import { changerFormation, verifierComposition } from "./composition";
import {
  ajouterNotes,
  changerArchivage,
  lireCompositionEnregistree,
  lirePostes,
  creerFicheComplete,
  enregistrerComposition,
  lireHistoriqueNotes,
  lireConsentements,
  modifierFicheComplete,
  modifierRole,
  type NoteHistorique,
} from "./depot";
import { effacerTactique, ecrireTactique } from "./depotTactiques";
import { validerFiche, type ChampFiche, type ErreurChamp } from "./fiche";
import {
  estApproche,
  estConsigne,
  estObjectifRole,
  estPreselection,
  estStyleConstruction,
  IDS_ROLES,
  nettoyerConsignes,
  rolesComplets,
  type RolesTactique,
  type Tactique,
} from "./tactique";
import {
  bornesNote,
  estAttribut,
  estFormation,
  OBJECTIFS,
  type Attribut,
  type LigneComposition,
} from "./types";

export type Resultat<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { valeur: T }))
  | { ok: false; code: CodeErreurBase | "SAISIE_INVALIDE"; champs?: Partial<Record<ChampFiche, ErreurChamp>> };

function echec(souci: unknown): { ok: false; code: CodeErreurBase } {
  return { ok: false, code: codeDe(souci) };
}

function rafraichir(): void {
  revalidatePath("/effectif");
}

/**
 * Attend l'écriture, puis rafraîchit l'effectif (et la fiche complète du joueur
 * quand elle est donnée), ou rend l'erreur traduite.
 */
async function executer(ecriture: Promise<unknown>, joueurId?: string): Promise<Resultat> {
  try {
    await ecriture;
  } catch (souci) {
    return echec(souci);
  }
  rafraichir();
  if (joueurId !== undefined) revalidatePath(`/joueurs/${joueurId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Composition
// ---------------------------------------------------------------------------

export async function sauverComposition(entree: {
  equipeId: unknown;
  formation: unknown;
  capitaine: unknown;
  lignes: unknown;
  eligibles: unknown;
}): Promise<Resultat> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  if (!estIdentifiant(entree.equipeId) || !estFormation(entree.formation)) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }
  const capitaine = entree.capitaine;
  if (capitaine !== null && !estIdentifiant(capitaine)) return { ok: false, code: "SAISIE_INVALIDE" };
  if (!Array.isArray(entree.lignes) || entree.lignes.length > 80) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }

  const lignes: LigneComposition[] = [];
  for (const brute of entree.lignes as unknown[]) {
    if (typeof brute !== "object" || brute === null) return { ok: false, code: "SAISIE_INVALIDE" };
    const { joueur, statut, emplacement } = brute as Record<string, unknown>;
    if (
      !estIdentifiant(joueur) ||
      (statut !== "titulaire" && statut !== "remplacant" && statut !== "reserviste") ||
      !(emplacement === null || (typeof emplacement === "number" && Number.isInteger(emplacement)))
    ) {
      return { ok: false, code: "SAISIE_INVALIDE" };
    }
    lignes.push({ joueur, statut, emplacement: emplacement as number | null });
  }

  // Contrôle de forme seulement : l'éligibilité réelle est jugée par la base.
  const probleme = verifierComposition(
    { capitaine, lignes },
    new Set(lignes.map((ligne) => ligne.joueur))
  );
  if (probleme !== null) return { ok: false, code: "COMPOSITION_INVALIDE" };

  return executer(
    enregistrerComposition(entree.equipeId, { formation: entree.formation, capitaine, lignes })
  );
}

// ---------------------------------------------------------------------------
// Fiche : création et modification
// ---------------------------------------------------------------------------

export async function sauverFiche(entree: {
  joueurId: unknown;
  equipeId: unknown;
  saisie: unknown;
}): Promise<Resultat<string>> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  const { clubId } = await lireClubActif();
  if (clubId === null) return { ok: false, code: "AUCUN_CLUB_ACTIF" };
  if (typeof entree.saisie !== "object" || entree.saisie === null) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }

  const resultat = validerFiche(entree.saisie as Record<string, unknown>, aujourdhuiAParis());
  if (!resultat.ok) return { ok: false, code: "SAISIE_INVALIDE", champs: resultat.erreurs };

  try {
    if (entree.joueurId === null) {
      const equipeId = estIdentifiant(entree.equipeId) ? entree.equipeId : null;
      const id = await creerFicheComplete(clubId, equipeId, resultat.fiche);
      rafraichir();
      return { ok: true, valeur: id };
    }
    if (!estIdentifiant(entree.joueurId)) return { ok: false, code: "SAISIE_INVALIDE" };

    const existant = await lireConsentements(entree.joueurId);
    if (existant === null) return { ok: false, code: "ACCES_REFUSE" };
    await modifierFicheComplete(entree.joueurId, resultat.fiche, existant);
    rafraichir();
    return { ok: true, valeur: entree.joueurId };
  } catch (souci) {
    const erreur = echec(souci);
    // La licence en double a son propre message, sous le champ.
    if (erreur.code === "LICENCE_EN_DOUBLE") {
      return { ok: false, code: "SAISIE_INVALIDE", champs: { numeroLicence: "EN_DOUBLE" } };
    }
    return erreur;
  }
}

export async function sauverRole(entree: {
  joueurId: unknown;
  role: unknown;
  objectif: unknown;
}): Promise<Resultat> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  if (!estIdentifiant(entree.joueurId)) return { ok: false, code: "SAISIE_INVALIDE" };
  const role = typeof entree.role === "string" ? entree.role.trim() : "";
  if (role.length > 40) return { ok: false, code: "SAISIE_INVALIDE" };
  const objectif = entree.objectif === "" ? null : entree.objectif;
  if (objectif !== null && !dansLaListe(OBJECTIFS)(objectif)) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }

  return executer(modifierRole(entree.joueurId, role.length === 0 ? null : role, objectif));
}

export async function archiverJoueur(entree: { joueurId: unknown; archiver: unknown }): Promise<Resultat> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  if (!estIdentifiant(entree.joueurId) || typeof entree.archiver !== "boolean") {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }
  return executer(changerArchivage(entree.joueurId, entree.archiver));
}

export async function supprimerJoueurDefinitivement(entree: {
  joueurId: unknown;
  confirmation: unknown;
}): Promise<Resultat> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  const { clubId } = await lireClubActif();
  if (clubId === null) return { ok: false, code: "AUCUN_CLUB_ACTIF" };
  // La confirmation est exigée ici aussi : un appel direct ne la contourne pas.
  if (!estIdentifiant(entree.joueurId) || entree.confirmation !== textes.module.motConfirmation) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }
  return executer(effacerJoueur(clubId, entree.joueurId));
}

/** Ce qui partira, pour la fenêtre de confirmation. `valeur: null` : compte indisponible. */
export async function apercuEffacement(joueurId: unknown): Promise<Resultat<ApercuEffacement | null>> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  if (!estIdentifiant(joueurId)) return { ok: false, code: "SAISIE_INVALIDE" };
  try {
    return { ok: true, valeur: await lireApercuEffacement(joueurId) };
  } catch (souci) {
    return echec(souci);
  }
}

// ---------------------------------------------------------------------------
// Notes (D67)
// ---------------------------------------------------------------------------

export async function sauverNotes(entree: {
  joueurId: unknown;
  evalueLe: unknown;
  notes: unknown;
}): Promise<Resultat> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  const { clubId } = await lireClubActif();
  if (clubId === null) return { ok: false, code: "AUCUN_CLUB_ACTIF" };
  if (!estIdentifiant(entree.joueurId) || !Array.isArray(entree.notes) || entree.notes.length > 40) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }
  const aujourdhui = aujourdhuiAParis();
  const evalueLe = typeof entree.evalueLe === "string" ? entree.evalueLe : aujourdhui;
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(evalueLe) || evalueLe > aujourdhui) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }

  const notes: { attribut: Attribut; note: number }[] = [];
  const vus = new Set<string>();
  for (const brute of entree.notes as unknown[]) {
    const { attribut, note } = (brute ?? {}) as Record<string, unknown>;
    if (!estAttribut(attribut) || vus.has(attribut) || typeof note !== "number") {
      return { ok: false, code: "SAISIE_INVALIDE" };
    }
    const { min, max } = bornesNote(attribut);
    if (!Number.isInteger(note) || note < min || note > max) {
      return { ok: false, code: "SAISIE_INVALIDE" };
    }
    vus.add(attribut);
    notes.push({ attribut, note });
  }

  return executer(ajouterNotes(clubId, entree.joueurId, notes, evalueLe));
}

export async function historiqueNotes(joueurId: unknown): Promise<NoteHistorique[]> {
  if ((await exigerModuleAction("effectif")) === null) return [];
  if (!estIdentifiant(joueurId)) return [];
  return lireHistoriqueNotes(joueurId);
}

// ---------------------------------------------------------------------------
// Photo, sans quitter la fenêtre (D65)
// ---------------------------------------------------------------------------

/** 1 Mo : la limite du compartiment. Le navigateur réduit l'image bien en dessous. */
const TAILLE_MAX_PHOTO = 1024 * 1024;

/**
 * Dépose la photo réduite par le navigateur : du WebP (ou du JPEG) de taille
 * raisonnable seulement. Le droit d'écrire est vérifié par la base (politiques
 * du stockage et de la fiche). Sert à la fenêtre de l'Effectif et à la fiche.
 */
export async function envoyerPhoto(donnees: FormData): Promise<Resultat> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  const { clubId } = await lireClubActif();
  if (clubId === null) return { ok: false, code: "AUCUN_CLUB_ACTIF" };
  const joueurId = donnees.get("joueurId");
  const image = donnees.get("photo");
  if (
    !estIdentifiant(joueurId) ||
    !(image instanceof Blob) ||
    image.size === 0 ||
    image.size > TAILLE_MAX_PHOTO ||
    (image.type !== "image/webp" && image.type !== "image/jpeg")
  ) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }
  return executer(deposerPhotoJoueur(clubId, joueurId, image), joueurId);
}

export async function enleverPhoto(joueurId: unknown): Promise<Resultat> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  const { clubId } = await lireClubActif();
  if (clubId === null) return { ok: false, code: "AUCUN_CLUB_ACTIF" };
  if (!estIdentifiant(joueurId)) return { ok: false, code: "SAISIE_INVALIDE" };
  return executer(retirerPhotoJoueur(clubId, joueurId), joueurId);
}

// ---------------------------------------------------------------------------
// Tactiques (D72)
// ---------------------------------------------------------------------------

export async function sauverTactique(entree: {
  equipeId: unknown;
  tactique: unknown;
  activer: unknown;
}): Promise<Resultat<string>> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  if (!estIdentifiant(entree.equipeId) || typeof entree.activer !== "boolean") {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }
  const tactique = lireTactique(entree.tactique);
  if (tactique === null) return { ok: false, code: "TACTIQUE_INVALIDE" };

  let id: string;
  try {
    id = await ecrireTactique(entree.equipeId, tactique, entree.activer || tactique.active);
  } catch (souci) {
    return echec(souci);
  }

  // La composition suit le dispositif de la tactique active : on replace les
  // titulaires par poste (la base a déjà changé la formation).
  if (entree.activer || tactique.active) {
    try {
      const composition = await lireCompositionEnregistree(entree.equipeId);
      if (composition !== null) {
        const postes = await lirePostes(composition.lignes.map((ligne) => ligne.joueur));
        await enregistrerComposition(entree.equipeId, {
          formation: tactique.dispositif,
          capitaine: composition.capitaine,
          lignes: changerFormation(composition.lignes, tactique.dispositif, (joueur) => postes.get(joueur) ?? []),
        });
      }
    } catch {
      // La formation est déjà à jour en base ; seul le replacement a échoué.
    }
  }
  rafraichir();
  return { ok: true, valeur: id };
}

export async function supprimerTactique(tactiqueId: unknown): Promise<Resultat> {
  if ((await exigerModuleAction("effectif")) === null) return { ok: false, code: "MODULE_FERME" };
  if (!estIdentifiant(tactiqueId)) return { ok: false, code: "SAISIE_INVALIDE" };
  return executer(effacerTactique(tactiqueId));
}

/** Revérifie, valeur par valeur, une tactique venue du navigateur. */
function lireTactique(brute: unknown): Tactique | null {
  if (typeof brute !== "object" || brute === null) return null;
  const t = brute as Record<string, unknown>;
  const nom = typeof t.nom === "string" ? t.nom.trim() : "";
  if (nom.length < 1 || nom.length > 40) return null;
  const { id, dispositif, style, approche, preselection, consignes } = t;
  if (id !== null && !estIdentifiant(id)) return null;
  if (!estFormation(dispositif) || !estStyleConstruction(style)) return null;
  if (!estApproche(approche)) return null;
  if (preselection !== null && !estPreselection(preselection)) return null;
  if (!Array.isArray(consignes) || !consignes.every(estConsigne)) return null;

  if (typeof t.roles !== "object" || t.roles === null) return null;
  const roles: RolesTactique = {};
  for (const [cle, valeur] of Object.entries(t.roles as Record<string, unknown>)) {
    if (!/^(10|[0-9])$/u.test(cle) || typeof valeur !== "object" || valeur === null) return null;
    const { role, objectif } = valeur as Record<string, unknown>;
    if (typeof role !== "string" || !IDS_ROLES.includes(role)) return null;
    if (!estObjectifRole(objectif)) return null;
    roles[cle] = { role, objectif };
  }

  return {
    id,
    nom,
    active: t.active === true,
    preselection,
    dispositif,
    style,
    approche,
    consignes: nettoyerConsignes(consignes, style),
    // Un rôle qui ne convient pas au poste de sa case est remplacé par le rôle par défaut.
    roles: rolesComplets(dispositif, roles),
  };
}
