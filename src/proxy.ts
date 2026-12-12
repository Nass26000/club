import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { adresseApercu, doitMontrerApercu } from "@/lib/apercu/iphone";
import { CLE_PUBLIQUE_SUPABASE, URL_SUPABASE, supabaseConfigure } from "@/lib/supabase/config";

/**
 * Rafraîchit la session Supabase à chaque requête, pour que les composants
 * serveur voient toujours un jeton valide. Si la base n'est pas configurée,
 * on laisse simplement passer : l'application reste visitable.
 *
 * (Next 16 appelle « proxy » ce qui s'appelait « middleware ».)
 */
export async function proxy(requete: NextRequest) {
  // Hors d'un vrai téléphone, la page s'ouvre dans l'écran d'un iPhone 15 Pro (D107).
  if (
    doitMontrerApercu({
      methode: requete.method,
      chemin: requete.nextUrl.pathname,
      destination: requete.headers.get("sec-fetch-dest"),
      agent: requete.headers.get("user-agent"),
      interrupteur: process.env.APERCU_IPHONE,
    })
  ) {
    const cible = adresseApercu(requete.nextUrl.pathname + requete.nextUrl.search);
    return NextResponse.redirect(new URL(cible, requete.url));
  }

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
    // `getClaims` renouvelle la session comme `getUser`, mais vérifie la
    // signature du jeton sur place quand les clés du projet le permettent : un
    // aller-retour de moins. Les pages, elles, redemandent toujours l'identité
    // à Supabase, et la base (RLS) reste seule juge des droits.
    await supabase.auth.getClaims();
  } catch {
    // Pas de réseau : on laisse la page s'afficher et dire ce qui se passe.
  }

  return reponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icones|.*\\.(?:png|svg|ico|mp4)$).*)"],
};
