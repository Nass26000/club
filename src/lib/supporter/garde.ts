/**
 * La porte de l'espace supporter (D87) : un compte est obligatoire. Sans
 * personne connectée, on part vers la page de connexion unique (D102), côté
 * supporter.
 *
 * Fondue dans le garde des modules (`src/lib/modules/acces.ts`) : elle n'en
 * est plus qu'un raccourci, qui lit en plus le suivi du supporter. Elle
 * choisit ce qu'on affiche ; ce qui protège les données, c'est la base (les
 * fonctions `supporter_*` refusent `anon` depuis la 0018).
 */

import { exigerConnexion } from "@/lib/modules/acces";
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
  await exigerConnexion(suite, { espace: "supporter" });
  const personne = await personneConnectee();
  return { email: personne?.email ?? null, suivi: await lireMonSuivi() };
}
