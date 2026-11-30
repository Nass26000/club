import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

import { CLE_PUBLIQUE_SUPABASE, URL_SUPABASE, supabaseConfigure } from "./config";

/**
 * Client Supabase pour les composants serveur. La session est lue dans les
 * cookies : c'est le serveur (et donc la RLS) qui décide ce qui est visible,
 * jamais l'affichage seul.
 */
export async function clientServeur() {
  const magasin = await cookies();

  return createServerClient(URL_SUPABASE, CLE_PUBLIQUE_SUPABASE, {
    cookies: {
      getAll() {
        return magasin.getAll();
      },
      setAll(cookiesAEcrire) {
        try {
          for (const { name, value, options } of cookiesAEcrire) {
            magasin.set(name, value, options);
          }
        } catch {
          // Un composant serveur ne peut pas écrire de cookie : le rafraîchissement
          // de session est fait par `src/proxy.ts`. Rien à signaler ici.
        }
      },
    },
  });
}

/**
 * Personne connectée, ou `null`. Rend aussi `null` si la base n'est pas encore
 * configurée, pour que les écrans protégés renvoient vers E01 sans écran blanc.
 *
 * `cache` : lu UNE fois par requête. La barre de menu et la page le demandent
 * chacune ; sans lui, chaque écran faisait deux allers-retours à Supabase Auth
 * pour la même réponse (D75, vitesse).
 */
export const personneConnectee = cache(async function personneConnectee() {
  if (!supabaseConfigure()) return null;

  try {
    const supabase = await clientServeur();
    const { data, error } = await supabase.auth.getUser();
    if (error !== null) return null;
    return data.user;
  } catch {
    return null;
  }
});
