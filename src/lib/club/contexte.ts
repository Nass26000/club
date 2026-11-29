/**
 * Contexte actif (S-03) : dans quel club et avec quel rôle je travaille.
 *
 * Il n'y a plus d'écran pour le choisir (D74) : c'est le club rejoint le plus
 * récemment, avec le rôle le plus élevé qu'on y tient. Ce choix ne sert qu'à
 * l'affichage ; la base refait la vérification d'appartenance à chaque requête.
 *
 * Ce fichier ne contient que du calcul pur, pour être testable sans navigateur
 * ni base de données.
 */

import type { Adhesion, Role } from "./types";

/** Un responsable passe avant un entraîneur, qui passe avant un joueur. */
const PRIORITE: Record<Role, number> = {
  responsable: 0,
  entraineur: 1,
  joueur: 2,
};

/** La plus récente d'abord : date de début, puis heure de création. */
function plusRecente(a: Adhesion, b: Adhesion): number {
  return b.debut.localeCompare(a.debut) || b.creeLe.localeCompare(a.creeLe);
}

/**
 * Trie les adhésions comme on veut les voir (S-03, D74) : d'abord celles du
 * club rejoint le plus récemment, le rôle le plus large en tête ; puis les
 * autres clubs, dans l'ordre de leur adhésion la plus récente. L'ordre est
 * stable, donc le contexte d'une personne ne change pas d'une visite à l'autre.
 */
export function trierAdhesions(adhesions: readonly Adhesion[]): Adhesion[] {
  // Le rang de chaque club : celui de son adhésion la plus récente.
  const rangDuClub = new Map<string, number>();
  // À égalité parfaite, l'identifiant tranche : l'ordre ne dépend pas de la lecture.
  [...adhesions].sort((a, b) => plusRecente(a, b) || a.id.localeCompare(b.id)).forEach((adhesion) => {
    if (!rangDuClub.has(adhesion.clubId)) rangDuClub.set(adhesion.clubId, rangDuClub.size);
  });
  return [...adhesions].sort(
    (a, b) =>
      (rangDuClub.get(a.clubId) ?? 0) - (rangDuClub.get(b.clubId) ?? 0) ||
      PRIORITE[a.role] - PRIORITE[b.role] ||
      plusRecente(a, b) ||
      (a.equipeNom ?? "").localeCompare(b.equipeNom ?? "", "fr-FR") ||
      a.id.localeCompare(b.id)
  );
}

/**
 * L'adhésion active (S-03, D74) : le club rejoint le plus récemment, et dans ce
 * club le rôle le plus élevé (responsable > entraîneur > joueur). `null` si la
 * personne n'appartient à aucun club.
 */
export function adhesionActive(adhesions: readonly Adhesion[]): Adhesion | null {
  return trierAdhesions(adhesions)[0] ?? null;
}

/** Vrai si l'adhésion court toujours à la date donnée (AAAA-MM-JJ). */
export function adhesionEnCours(adhesion: Adhesion, aujourdhui: string): boolean {
  if (adhesion.debut > aujourdhui) return false;
  return adhesion.fin === null || adhesion.fin >= aujourdhui;
}
