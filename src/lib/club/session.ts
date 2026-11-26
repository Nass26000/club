/**
 * Assemblage du contexte actif côté serveur : les adhésions de la personne
 * connectée + le cookie qui dit laquelle est active (S-03).
 *
 * Le calcul du choix lui-même vit dans `contexte.ts`, sans dépendance au
 * navigateur, pour être testable.
 */

import { cookies } from "next/headers";

import { adhesionActive, NOM_COOKIE_CONTEXTE } from "./contexte";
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
  const magasin = await cookies();
  const demandee = magasin.get(NOM_COOKIE_CONTEXTE)?.value;

  return { adhesions, active: adhesionActive(adhesions, demandee), basePasAJour };
}

/**
 * Le club actif, ou `null`. Deuxième retour : la personne y est-elle
 * responsable ? On s'en sert pour CHOISIR CE QU'ON AFFICHE. Ce n'est jamais ce
 * qui protège l'écriture : la base refuse de toute façon (RLS).
 */
export async function lireClubActif(): Promise<{
  clubId: string | null;
  estResponsable: boolean;
  contexte: Contexte;
}> {
  const contexte = await lireContexte();
  const clubId = contexte.active?.clubId ?? null;
  const estResponsable =
    clubId !== null &&
    contexte.adhesions.some(
      (adhesion) => adhesion.clubId === clubId && adhesion.role === "responsable"
    );

  return { clubId, estResponsable, contexte };
}
