import { notFound, redirect } from "next/navigation";

import { accesRapideActif } from "@/lib/comptes/demo";

// L'interrupteur se lit à chaque visite, pas une fois à la construction.
export const dynamic = "force-dynamic";

/**
 * Ancienne adresse de l'aperçu. La démo n'a plus d'écrans à elle (D118) : elle
 * ouvre la vraie application sur le club fictif, depuis la page de connexion.
 */
export default function AncienEffectif() {
  // La démonstration est fermée sans l'interrupteur DEMO_LOGIN_ENABLED (D105).
  if (!accesRapideActif()) notFound();
  redirect("/connexion");
}
