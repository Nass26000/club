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

import { estErreurBase, type CodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";

import { deposerPhotoJoueur, retirerPhotoJoueur } from "@/lib/joueurs/depot";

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
  supprimerDefinitivement,
  type NoteHistorique,
} from "./depot";
import { effacerTactique, ecrireTactique } from "./depotTactiques";
import { validerFiche, type ChampFiche, type ErreurChamp } from "./fiche";
import {
  APPROCHES,
  CONSIGNES,
  IDS_ROLES,
  nettoyerConsignes,
  OBJECTIFS_ROLE,
  PRESELECTIONS,
  rolesComplets,
  STYLES_CONSTRUCTION,
  type Approche,
  type Consigne,
  type ObjectifRole,
  type Preselection,
  type RolesTactique,
  type StyleConstruction,
  type Tactique,
} from "./tactique";
import {
  bornesNote,
  estAttribut,
  estFormation,
  OBJECTIFS,
  type Attribut,
  type LigneComposition,
  type Objectif,
} from "./types";

export type Resultat<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { valeur: T }))
  | { ok: false; code: CodeErreurBase | "SAISIE_INVALIDE"; champs?: Partial<Record<ChampFiche, ErreurChamp>> };

const IDENTIFIANT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

function estIdentifiant(valeur: unknown): valeur is string {
  return typeof valeur === "string" && IDENTIFIANT.test(valeur);
}

function echec(souci: unknown): { ok: false; code: CodeErreurBase } {
  return { ok: false, code: estErreurBase(souci) ? souci.code : "INATTENDUE" };
}

async function clubOuEchec(): Promise<string | null> {
  const { clubId } = await lireClubActif();
  return clubId;
}

function rafraichir(): void {
  revalidatePath("/effectif");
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
  if (!estIdentifiant(entree.equipeId) || !estFormation(entree.formation)) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }
  const capitaine = entree.capitaine === null ? null : entree.capitaine;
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

  try {
    await enregistrerComposition(entree.equipeId, { formation: entree.formation, capitaine, lignes });
  } catch (souci) {
    return echec(souci);
  }
  rafraichir();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Fiche : création et modification
// ---------------------------------------------------------------------------

export async function sauverFiche(entree: {
  joueurId: unknown;
  equipeId: unknown;
  saisie: unknown;
}): Promise<Resultat<string>> {
  const clubId = await clubOuEchec();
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
  if (!estIdentifiant(entree.joueurId)) return { ok: false, code: "SAISIE_INVALIDE" };
  const role = typeof entree.role === "string" ? entree.role.trim() : "";
  if (role.length > 40) return { ok: false, code: "SAISIE_INVALIDE" };
  const objectif =
    entree.objectif === null || entree.objectif === ""
      ? null
      : (OBJECTIFS as readonly string[]).includes(String(entree.objectif))
        ? (entree.objectif as Objectif)
        : undefined;
  if (objectif === undefined) return { ok: false, code: "SAISIE_INVALIDE" };

  try {
    await modifierRole(entree.joueurId, role.length === 0 ? null : role, objectif);
  } catch (souci) {
    return echec(souci);
  }
  rafraichir();
  return { ok: true };
}

export async function archiverJoueur(entree: { joueurId: unknown; archiver: unknown }): Promise<Resultat> {
  if (!estIdentifiant(entree.joueurId) || typeof entree.archiver !== "boolean") {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }
  try {
    await changerArchivage(entree.joueurId, entree.archiver);
  } catch (souci) {
    return echec(souci);
  }
  rafraichir();
  return { ok: true };
}

export async function supprimerJoueurDefinitivement(entree: {
  joueurId: unknown;
  confirmation: unknown;
}): Promise<Resultat> {
  const clubId = await clubOuEchec();
  if (clubId === null) return { ok: false, code: "AUCUN_CLUB_ACTIF" };
  // La confirmation est exigée ici aussi : un appel direct ne la contourne pas.
  if (!estIdentifiant(entree.joueurId) || entree.confirmation !== textes.module.motConfirmation) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }
  try {
    await supprimerDefinitivement(clubId, entree.joueurId);
  } catch (souci) {
    return echec(souci);
  }
  rafraichir();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Notes (D67)
// ---------------------------------------------------------------------------

export async function sauverNotes(entree: {
  joueurId: unknown;
  evalueLe: unknown;
  notes: unknown;
}): Promise<Resultat> {
  const clubId = await clubOuEchec();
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

  try {
    await ajouterNotes(clubId, entree.joueurId, notes, evalueLe);
  } catch (souci) {
    return echec(souci);
  }
  rafraichir();
  return { ok: true };
}

export async function historiqueNotes(joueurId: unknown): Promise<NoteHistorique[]> {
  if (!estIdentifiant(joueurId)) return [];
  return lireHistoriqueNotes(joueurId);
}

// ---------------------------------------------------------------------------
// Photo, sans quitter la fenêtre (D65)
// ---------------------------------------------------------------------------

export async function envoyerPhoto(donnees: FormData): Promise<Resultat> {
  const clubId = await clubOuEchec();
  if (clubId === null) return { ok: false, code: "AUCUN_CLUB_ACTIF" };
  const joueurId = donnees.get("joueurId");
  const image = donnees.get("photo");
  if (
    !estIdentifiant(joueurId) ||
    !(image instanceof Blob) ||
    image.size === 0 ||
    image.size > 1024 * 1024 ||
    (image.type !== "image/webp" && image.type !== "image/jpeg")
  ) {
    return { ok: false, code: "SAISIE_INVALIDE" };
  }
  try {
    await deposerPhotoJoueur(clubId, joueurId, image);
  } catch (souci) {
    return echec(souci);
  }
  rafraichir();
  return { ok: true };
}

export async function enleverPhoto(joueurId: unknown): Promise<Resultat> {
  const clubId = await clubOuEchec();
  if (clubId === null) return { ok: false, code: "AUCUN_CLUB_ACTIF" };
  if (!estIdentifiant(joueurId)) return { ok: false, code: "SAISIE_INVALIDE" };
  try {
    await retirerPhotoJoueur(clubId, joueurId);
  } catch (souci) {
    return echec(souci);
  }
  rafraichir();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Tactiques (D72)
// ---------------------------------------------------------------------------

export async function sauverTactique(entree: {
  equipeId: unknown;
  tactique: unknown;
  activer: unknown;
}): Promise<Resultat<string>> {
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
  if (!estIdentifiant(tactiqueId)) return { ok: false, code: "SAISIE_INVALIDE" };
  try {
    await effacerTactique(tactiqueId);
  } catch (souci) {
    return echec(souci);
  }
  rafraichir();
  return { ok: true };
}

/** Revérifie, valeur par valeur, une tactique venue du navigateur. */
function lireTactique(brute: unknown): Tactique | null {
  if (typeof brute !== "object" || brute === null) return null;
  const t = brute as Record<string, unknown>;
  const nom = typeof t.nom === "string" ? t.nom.trim() : "";
  if (nom.length < 1 || nom.length > 40) return null;
  if (t.id !== null && !estIdentifiant(t.id)) return null;
  if (!estFormation(t.dispositif)) return null;
  if (typeof t.style !== "string" || !(STYLES_CONSTRUCTION as readonly string[]).includes(t.style)) return null;
  if (typeof t.approche !== "string" || !(APPROCHES as readonly string[]).includes(t.approche)) return null;
  const preselection =
    t.preselection === null
      ? null
      : typeof t.preselection === "string" && (PRESELECTIONS as readonly string[]).includes(t.preselection)
        ? (t.preselection as Preselection)
        : undefined;
  if (preselection === undefined) return null;
  if (!Array.isArray(t.consignes) || t.consignes.some((c) => !(CONSIGNES as readonly string[]).includes(String(c)))) {
    return null;
  }
  const style = t.style as StyleConstruction;
  const consignes = nettoyerConsignes(t.consignes as Consigne[], style);

  if (typeof t.roles !== "object" || t.roles === null) return null;
  const roles: RolesTactique = {};
  for (const [cle, valeur] of Object.entries(t.roles as Record<string, unknown>)) {
    if (!/^(10|[0-9])$/u.test(cle) || typeof valeur !== "object" || valeur === null) return null;
    const { role, objectif } = valeur as Record<string, unknown>;
    if (typeof role !== "string" || !IDS_ROLES.includes(role)) return null;
    if (typeof objectif !== "string" || !(OBJECTIFS_ROLE as readonly string[]).includes(objectif)) return null;
    roles[cle] = { role, objectif: objectif as ObjectifRole };
  }

  return {
    id: (t.id as string | null) ?? null,
    nom,
    active: t.active === true,
    preselection,
    dispositif: t.dispositif,
    style,
    approche: t.approche as Approche,
    consignes,
    // Un rôle qui ne convient pas au poste de sa case est remplacé par le rôle par défaut.
    roles: rolesComplets(t.dispositif, roles),
  };
}
