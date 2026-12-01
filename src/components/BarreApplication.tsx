import { MenuApplication } from "@/components/MenuApplication";
import { lireClubActif } from "@/lib/club/session";
import type { Role } from "@/lib/club/types";
import { entreesDuMenu, raccourcisDuBas } from "@/lib/navigation/menu";
import { personneConnectee } from "@/lib/supabase/serveur";

/**
 * La barre commune à tous les écrans. Sans personne connectée, il n'y a nulle
 * part où aller : on n'affiche rien.
 *
 * Elle vit dans la mise en page racine : elle ne doit donc jamais faire tomber
 * un écran. Si la base ne répond pas, elle se réduit à l'accueil et à la
 * déconnexion : la faire disparaître enfermerait la personne dans son compte.
 */
export async function BarreApplication() {
  const personne = await personneConnectee();
  if (personne === null) return null;

  let role: Role | null | "inconnu" = "inconnu";
  try {
    const { contexte } = await lireClubActif();
    if (!contexte.basePasAJour) role = contexte.active?.role ?? null;
  } catch {
    // L'écran affiché dira lui-même ce qui ne va pas.
  }

  return (
    <MenuApplication
      entrees={entreesDuMenu(role)}
      raccourcis={raccourcisDuBas(role)}
      email={personne.email ?? null}
    />
  );
}
