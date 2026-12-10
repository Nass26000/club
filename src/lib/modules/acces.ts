/**
 * Le garde des modules (D104), côté serveur seulement.
 *
 * `lireAcces()` rassemble, une fois par requête, qui navigue (son rôle actif
 * dans son club, D74, ou son espace supporter, D87) et les cases que le
 * responsable a fermées dans la grille Autorisations (`modules_fermes`, 0025).
 * `exigerModule(id)` se place en tête de chaque page d'un module,
 * `exigerModuleAction(id)` en tête de chaque action serveur d'un module.
 *
 * Comme le menu, le garde choisit ce qu'on OUVRE ; ce qu'une personne lit ou
 * écrit, c'est la base qui le décide (RLS, et les règles restrictives de la
 * 0025 sur les tables propres à un module). Pas de garde dans les mises en
 * page (Next 16 ne les rejoue pas à chaque navigation) : chaque page appelle
 * le sien.
 *
 * Tant que la 0025 n'est pas jouée (`basePasAJour`), rien n'est fermé : tout
 * marche comme avant, seuls les plafonds du registre s'appliquent.
 *
 * Quand la base ne répond pas (rôle ou cases fermées illisibles pour une autre
 * raison) : les PAGES s'ouvrent (l'écran dit ce qui ne va pas), les ACTIONS
 * sont refusées (`exigerModuleAction` échoue fermé : on n'écrit pas sans savoir).
 */

import "server-only";

import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { tableAbsente } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import type { Role } from "@/lib/club/types";
import type { ModeNavigation } from "@/lib/navigation/menu";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";
import { lireMonSuivi } from "@/lib/supporter/depot";
import type { MonSuivi } from "@/lib/supporter/types";

import {
  colonneDuRole,
  estColonne,
  espaceDuRole,
  moduleOuvert,
  moduleParId,
  cleFermeture,
  type Colonne,
  type DefinitionModule,
  type EspaceMenu,
  type IdModule,
} from "./registre";

export type Acces = {
  personne: { id: string };
  /** Le rôle actif dans le club actif (D74), `null` sinon. */
  role: Role | null;
  /** La même valeur que `modeNavigation()` du menu. */
  mode: ModeNavigation;
  /** Le club actif (membre) ou le club suivi (supporter). */
  clubId: string | null;
  /** La colonne de la grille ; `admin` pour le responsable ; `null` sans club ou inconnu. */
  qui: Colonne | "admin" | null;
  espace: EspaceMenu;
  /** Les clés `cleFermeture(module, colonne)` fermées pour cette personne dans ce club. */
  fermes: ReadonlySet<string>;
  /** La 0025 n'est pas jouée : `fermes` est vide, rien ne casse. */
  basePasAJour: boolean;
  /**
   * Le rôle, le suivi ou les cases fermées n'ont pas pu être lus (une panne,
   * pas la migration absente) : `fermes` n'est pas sûr. Les actions refusent.
   */
  lectureIncomplete: boolean;
};

/** Le code d'erreur d'une action refusée par le garde (traduit par `messageErreurBase`). */
export const CODE_MODULE_FERME = "MODULE_FERME" as const;

type LigneFermee = { module: string; role: string };

/**
 * Les cases fermées qui concernent la personne, par la fonction de la 0025.
 * Sans la 0025 : `base-pas-a-jour`. Une autre panne : `panne` (les pages
 * s'ouvrent quand même, la base gardant ses propres règles ; les actions
 * refusent).
 */
async function lireMesFermes(
  clubId: string
): Promise<ReadonlySet<string> | "base-pas-a-jour" | "panne"> {
  try {
    const supabase = await clientServeur();
    const { data, error } = await supabase.rpc("mes_modules_fermes", { p_club: clubId });
    if (error !== null) return tableAbsente(error) ? "base-pas-a-jour" : "panne";
    const cles = new Set<string>();
    for (const ligne of (data ?? []) as LigneFermee[]) {
      if (estColonne(ligne.role)) cles.add(cleFermeture(ligne.module, ligne.role));
    }
    return cles;
  } catch {
    return "panne";
  }
}

/** Qui navigue, et ce qui lui est fermé : une lecture par requête (`cache`). `null` : non connecté. */
export const lireAcces = cache(async function lireAcces(): Promise<Acces | null> {
  const personne = await personneConnectee();
  if (personne === null) return null;

  // Même calcul que la barre de menu : la base n'a pas pu dire → « inconnu ».
  let role: Role | null | "inconnu" = "inconnu";
  let clubId: string | null = null;
  let suivi: MonSuivi | "inconnu" = "inconnu";
  let lectureIncomplete = false;
  try {
    const { contexte } = await lireClubActif();
    if (!contexte.basePasAJour) {
      role = contexte.active?.role ?? null;
      clubId = contexte.active?.clubId ?? null;
      // Sans club, un compte supporter a son interface à lui (D87).
      if (role === null) suivi = await lireMonSuivi();
    }
  } catch {
    // L'écran affiché dira lui-même ce qui ne va pas ; les actions refusent.
    lectureIncomplete = true;
  }

  const mode: ModeNavigation = role !== null ? role : typeof suivi === "object" ? "supporter" : null;

  let qui: Acces["qui"] = null;
  let espace: EspaceMenu = "sans-club";
  if (mode === "supporter" && typeof suivi === "object") {
    qui = "supporter";
    espace = "supporter";
    clubId = suivi.clubId;
  } else if (mode !== null && mode !== "inconnu") {
    qui = colonneDuRole(mode);
    espace = espaceDuRole(mode);
  }

  let fermes: ReadonlySet<string> = new Set();
  let basePasAJour = false;
  // Le responsable voit tout : inutile de lire ses cases.
  if (clubId !== null && qui !== null && qui !== "admin") {
    const lu = await lireMesFermes(clubId);
    if (lu === "base-pas-a-jour") basePasAJour = true;
    else if (lu === "panne") lectureIncomplete = true;
    else fermes = lu;
  }

  return {
    personne: { id: personne.id },
    role: role === "inconnu" ? null : role,
    mode,
    clubId,
    qui,
    espace,
    fermes,
    basePasAJour,
    lectureIncomplete,
  };
});

/** Le module a-t-il une adresse (une page) dans cet espace ? */
function aUneAdresse(definition: DefinitionModule, espace: EspaceMenu): boolean {
  return espace !== "sans-club" && (definition.routes[espace]?.length ?? 0) > 0;
}

/**
 * Le module est-il ouvert à cette personne ? Exporté pour être testé et pour
 * les écrans qui cachent un lien ou un onglet (le garde, lui, refuse l'adresse).
 *
 *  - base muette (`inconnu`) ou personne sans club (`qui` null) : on laisse
 *    passer, l'écran dit lui-même ce qui manque (comme avant le garde) ;
 *  - le responsable : la règle de l'Admin (tout, sauf Santé, D83) ;
 *  - sinon : sous le plafond, et pas fermé par le responsable.
 */
export function moduleOuvertPour(acces: Acces, definition: DefinitionModule): boolean {
  if (acces.mode === "inconnu" || acces.qui === null) return true;
  return moduleOuvert(definition, acces.qui, acces.fermes);
}

/** Comme `moduleOuvertPour`, par identifiant (un onglet, un lien à cacher). */
export function moduleOuvertParId(acces: Acces, id: IdModule): boolean {
  return moduleOuvertPour(acces, definitionDe(id));
}

/**
 * La PAGE d'un module est-elle ouverte ? En plus de `moduleOuvertPour`, le
 * module doit avoir une adresse dans l'espace de la personne : un supporter
 * lit le classement dans son onglet, il n'ouvre pas `/classement` du club.
 * Le responsable garde la règle de l'Admin (il ouvre `/evolution`).
 */
export function pageOuvertePour(acces: Acces, definition: DefinitionModule): boolean {
  if (!moduleOuvertPour(acces, definition)) return false;
  if (acces.mode === "inconnu" || acces.qui === null || acces.qui === "admin") return true;
  return aUneAdresse(definition, acces.espace);
}

/** Comme `pageOuvertePour`, par identifiant. */
export function pageOuverteParId(acces: Acces, id: IdModule): boolean {
  return pageOuvertePour(acces, definitionDe(id));
}

/**
 * Les modules de données PERSONNELLES fermés à ce joueur (RGPD, D84) : il
 * garde le droit d'y effacer ses données, depuis le profil d'Évolution.
 * La Santé vit dans la page de la Quête : Quête fermée, Santé injoignable.
 */
export function effacementsOuverts(acces: Acces): { quete: boolean; sante: boolean } {
  if (acces.qui !== "joueur") return { quete: false, sante: false };
  const quete = !moduleOuvertParId(acces, "quete");
  return { quete, sante: quete || !moduleOuvertParId(acces, "sante") };
}

function definitionDe(id: IdModule): DefinitionModule {
  const definition = moduleParId(id);
  // Un identifiant typé `IdModule` est toujours dans le registre.
  if (definition === null) throw new Error(`Module inconnu : ${id}`);
  return definition;
}

/**
 * L'adresse de la page de connexion unique (D102), avec l'écran où revenir et,
 * pour l'espace supporter, « Je suis supporter » choisi d'avance.
 */
export function versConnexion(suite?: string, espace?: "supporter"): string {
  const parametres = new URLSearchParams();
  if (espace !== undefined) parametres.set("espace", espace);
  if (suite !== undefined && suite !== "") parametres.set("suite", suite);
  const requete = parametres.toString();
  return requete === "" ? "/connexion" : `/connexion?${requete}`;
}

/**
 * Une page qui demande seulement d'être connecté (créer un club, espace
 * supporter). `espace: "supporter"` : la connexion s'ouvre côté supporter.
 */
export async function exigerConnexion(
  suite?: string,
  options?: { espace?: "supporter" }
): Promise<Acces> {
  const acces = await lireAcces();
  if (acces === null) redirect(versConnexion(suite, options?.espace));
  return acces;
}

/**
 * En tête de chaque page d'un module : non connecté → la connexion (et retour
 * à `suite`) ; module hors plafond ou fermé → 404, comme une adresse qui
 * n'existe pas.
 */
export async function exigerModule(
  id: IdModule,
  options?: { suite?: string; espace?: "supporter" }
): Promise<Acces> {
  const acces = await exigerConnexion(options?.suite, options);
  if (!pageOuvertePour(acces, definitionDe(id))) notFound();
  return acces;
}

/**
 * Pour une page publique (`/labo/video`, refusé de la fermer aux visiteurs,
 * 10 déc.) : un visiteur passe ; une personne connectée est refusée (404)
 * seulement si le module appartient à son espace et y est fermé.
 */
export async function exigerModuleSiConnecte(id: IdModule): Promise<Acces | null> {
  const acces = await lireAcces();
  if (acces === null) return null;
  const definition = definitionDe(id);
  if (aUneAdresse(definition, acces.espace) && !pageOuvertePour(acces, definition)) notFound();
  return acces;
}

/**
 * Le module de la fiche d'un joueur (`/joueurs/<id>`) : l'Effectif pour le
 * staff, l'Évolution pour le joueur (sa propre fiche). Pour les actions de la fiche.
 */
export async function moduleDeLaFiche(): Promise<IdModule> {
  return (await lireAcces())?.espace === "joueur" ? "evolution" : "effectif";
}

/**
 * En tête de chaque action serveur d'un module. `null` = refus (non connecté,
 * module fermé, ou base muette) : l'action renvoie alors son erreur
 * habituelle, avec le code `MODULE_FERME`. La base refuserait de toute façon
 * (RLS) ce qui la concerne.
 */
export async function exigerModuleAction(id: IdModule): Promise<Acces | null> {
  const acces = await lireAcces();
  return actionPermise(acces, definitionDe(id)) ? acces : null;
}

/**
 * La règle d'`exigerModuleAction`, exportée pour être testée. Contrairement
 * aux pages, une action ÉCHOUE FERMÉE : rôle illisible (`inconnu`) ou cases
 * fermées illisibles (`lectureIncomplete`) → refus.
 */
export function actionPermise(acces: Acces | null, definition: DefinitionModule): boolean {
  if (acces === null) return false;
  if (acces.mode === "inconnu" || acces.lectureIncomplete) return false;
  return moduleOuvertPour(acces, definition);
}
