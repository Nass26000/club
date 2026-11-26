/**
 * Contexte actif (S-03) : dans quel club et avec quel rôle je travaille.
 *
 * Il est gardé dans un COOKIE, pas en base : c'est une préférence d'affichage.
 * La base refait de toute façon la vérification d'appartenance à chaque requête,
 * donc un cookie trafiqué ne donne accès à rien (décision D24).
 *
 * Ce fichier ne contient que du calcul pur, pour être testable sans navigateur
 * ni base de données.
 */

import type { Adhesion, Role } from "./types";

export const NOM_COOKIE_CONTEXTE = "clubxi_contexte";

/** Un responsable passe avant un entraîneur, qui passe avant un joueur. */
const PRIORITE: Record<Role, number> = {
  responsable: 0,
  entraineur: 1,
  joueur: 2,
};

/**
 * Trie les adhésions comme on veut les voir : le rôle le plus large d'abord,
 * puis par nom de club, puis par nom d'équipe. L'ordre est stable, donc le
 * contexte par défaut d'une personne ne change pas d'une visite à l'autre.
 */
export function trierAdhesions(adhesions: readonly Adhesion[]): Adhesion[] {
  return [...adhesions].sort(
    (a, b) =>
      PRIORITE[a.role] - PRIORITE[b.role] ||
      a.clubNom.localeCompare(b.clubNom, "fr-FR") ||
      (a.equipeNom ?? "").localeCompare(b.equipeNom ?? "", "fr-FR") ||
      a.id.localeCompare(b.id)
  );
}

/**
 * L'adhésion active, choisie dans cet ordre :
 *   1. celle que désigne le cookie, si elle est toujours dans la liste ;
 *   2. sinon la première de la liste triée ;
 *   3. sinon `null` : la personne n'appartient à aucun club.
 *
 * Un cookie qui désigne un club quitté est donc ignoré sans erreur, et sans
 * jamais laisser quelqu'un sur les données d'un club dont il n'est plus membre.
 */
export function adhesionActive(
  adhesions: readonly Adhesion[],
  valeurDuCookie: string | undefined
): Adhesion | null {
  const triees = trierAdhesions(adhesions);
  if (valeurDuCookie !== undefined && valeurDuCookie.length > 0) {
    const demandee = triees.find((adhesion) => adhesion.id === valeurDuCookie);
    if (demandee !== undefined) return demandee;
  }
  return triees[0] ?? null;
}

/** Vrai si l'adhésion court toujours à la date donnée (AAAA-MM-JJ). */
export function adhesionEnCours(adhesion: Adhesion, aujourdhui: string): boolean {
  if (adhesion.debut > aujourdhui) return false;
  return adhesion.fin === null || adhesion.fin >= aujourdhui;
}
