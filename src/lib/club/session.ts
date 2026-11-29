/**
 * Assemblage du contexte actif côté serveur : les adhésions de la personne
 * connectée, et celle qui est active (S-03 : le rôle le plus élevé, D74).
 *
 * Le calcul du choix lui-même vit dans `contexte.ts`, sans dépendance au
 * navigateur, pour être testable.
 */

import { adhesionActive } from "./contexte";
import { listerMesAdhesions } from "./depot";
import type { Adhesion } from "./types";

export type Contexte = {
  adhesions: Adhesion[];
  active: Adhesion | null;
  /** La migration 0002 n'a pas encore été jouée. */
  basePasAJour: boolean;
};

export async function lireContexte(): Promise<Contexte> {
  const { adhesions, basePasAJour } = await listerMesAdhesions();
  return { adhesions, active: adhesionActive(adhesions), basePasAJour };
}

/**
 * Le club actif, ou `null`. Deuxième retour : travaille-t-on en ce moment avec
 * le rôle de responsable ?
 *
 * C'est le rôle de l'adhésion ACTIVE (le plus élevé, D74), pas « un rôle
 * quelconque dans ce club ».
 *
 * On s'en sert pour CHOISIR CE QU'ON AFFICHE. Ce n'est jamais ce qui protège
 * l'écriture : la base refuse de toute façon (RLS).
 */
export async function lireClubActif(): Promise<{
  clubId: string | null;
  estResponsable: boolean;
  contexte: Contexte;
}> {
  const contexte = await lireContexte();
  const clubId = contexte.active?.clubId ?? null;
  const estResponsable = contexte.active?.role === "responsable";

  return { clubId, estResponsable, contexte };
}
