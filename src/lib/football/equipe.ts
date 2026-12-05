import { cookies } from "next/headers";

import type { ClassementCompetition } from "@/lib/football/donnees";
import { CHAMPIONNATS, type CodeChampionnat } from "@/lib/football/competitions";

/**
 * « Mon équipe » (D94) : l'équipe que le supporter suit dans Actu football,
 * retenue par son téléphone (un cookie), jamais dans la base. Choix de Nassim :
 * rien à migrer, et sur un autre appareil il la rechoisit.
 *
 * Le cookie ne contient qu'un identifiant de football-data.org : un nombre
 * entier positif. Tout le reste est ignoré.
 */

export const COOKIE_EQUIPE = "clubxi_equipe_foot";
export const DUREE_COOKIE = 60 * 60 * 24 * 365;

/** Un identifiant d'équipe bien formé, sinon `null`. */
export function identifiantEquipe(brut: unknown): number | null {
  if (typeof brut !== "string" || !/^[1-9]\d{0,8}$/u.test(brut)) return null;
  return Number(brut);
}

export async function lireEquipeChoisie(): Promise<number | null> {
  const magasin = await cookies();
  return identifiantEquipe(magasin.get(COOKIE_EQUIPE)?.value);
}

export type EquipeConnue = { id: number; nom: string; championnat: CodeChampionnat };

/** Les équipes des 5 championnats, dans l'ordre du classement : la liste du menu. */
export function equipesConnues(classements: readonly ClassementCompetition[]): EquipeConnue[] {
  const equipes: EquipeConnue[] = [];
  for (const code of CHAMPIONNATS) {
    const lignes = classements.find((c) => c.code === code)?.lignes ?? [];
    for (const ligne of lignes) {
      if (ligne.equipeId !== null) equipes.push({ id: ligne.equipeId, nom: ligne.equipe, championnat: code });
    }
  }
  return equipes;
}

/** Les 5 championnats ont-ils tous répondu ? (La liste des équipes en dépend.) */
export function classementsComplets(classements: readonly ClassementCompetition[]): boolean {
  return CHAMPIONNATS.every((code) => classements.some((c) => c.code === code && c.lignes !== null));
}

/** L'équipe choisie, seulement si elle est dans les classements lus. */
export function equipeRetenue(
  choix: number | null,
  equipes: readonly EquipeConnue[]
): EquipeConnue | null {
  if (choix === null) return null;
  return equipes.find((e) => e.id === choix) ?? null;
}
