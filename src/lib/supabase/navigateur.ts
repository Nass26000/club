import { createBrowserClient } from "@supabase/ssr";

import { ErreurCompte } from "@/lib/comptes/erreurs";

import { CLE_PUBLIQUE_SUPABASE, URL_SUPABASE, supabaseConfigure } from "./config";

/**
 * Client Supabase pour le navigateur. Il n'utilise que la clé publique :
 * la clé `service_role` ne descend jamais dans le navigateur (TRD §4).
 */
export function clientNavigateur() {
  if (!supabaseConfigure()) {
    throw new ErreurCompte("BASE_NON_CONFIGUREE");
  }
  return createBrowserClient(URL_SUPABASE, CLE_PUBLIQUE_SUPABASE);
}
