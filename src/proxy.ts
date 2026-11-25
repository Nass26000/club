import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { CLE_PUBLIQUE_SUPABASE, URL_SUPABASE, supabaseConfigure } from "@/lib/supabase/config";

/**
 * Rafraîchit la session Supabase à chaque requête, pour que les composants
 * serveur voient toujours un jeton valide. Si la base n'est pas configurée,
 * on laisse simplement passer : l'application reste visitable.
 *
 * (Next 16 appelle « proxy » ce qui s'appelait « middleware ».)
 */
export async function proxy(requete: NextRequest) {
  let reponse = NextResponse.next({ request: requete });

  if (!supabaseConfigure()) return reponse;

  const supabase = createServerClient(URL_SUPABASE, CLE_PUBLIQUE_SUPABASE, {
    cookies: {
      getAll() {
        return requete.cookies.getAll();
      },
      setAll(cookiesAEcrire) {
        for (const { name, value } of cookiesAEcrire) {
          requete.cookies.set(name, value);
        }
        reponse = NextResponse.next({ request: requete });
        for (const { name, value, options } of cookiesAEcrire) {
          reponse.cookies.set(name, value, options);
        }
      },
    },
  });

  try {
    await supabase.auth.getUser();
  } catch {
    // Pas de réseau : on laisse la page s'afficher et dire ce qui se passe.
  }

  return reponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icones|.*\\.(?:png|svg|ico|mp4)$).*)"],
};
