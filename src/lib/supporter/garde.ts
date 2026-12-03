/**
 * La porte de l'espace supporter (D87) : un compte est obligatoire. Sans
 * personne connectée, on part vers la connexion des supporters.
 *
 * Elle choisit ce qu'on affiche ; ce qui protège les données, c'est la base
 * (les fonctions `supporter_*` refusent `anon` depuis la 0018).
 */

import { redirect } from "next/navigation";

import { personneConnectee } from "@/lib/supabase/serveur";

import { lireMonSuivi } from "./depot";
import type { MonSuivi } from "./types";

/**
 * `suite` : l'écran où revenir après la connexion (un lien partagé vers
 * l'espace d'un club ne doit pas perdre son club en route).
 */
export async function exigerCompteSupporter(
  suite?: string
): Promise<{ email: string | null; suivi: MonSuivi }> {
  const personne = await personneConnectee();
  if (personne === null) {
    redirect(
      suite === undefined
        ? "/supporter/connexion"
        : `/supporter/connexion?suite=${encodeURIComponent(suite)}`
    );
  }
  return { email: personne.email ?? null, suivi: await lireMonSuivi() };
}
