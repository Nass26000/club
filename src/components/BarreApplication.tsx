import { MenuApplication } from "@/components/MenuApplication";
import { NavigationDemo } from "@/components/NavigationDemo";
import { lireClubActif } from "@/lib/club/session";
import { Suspense } from "react";

import {
  avecIconeShorts,
  entreesDuMenu,
  modeNavigation,
  type ModeNavigation,
} from "@/lib/navigation/menu";
import { personneConnectee } from "@/lib/supabase/serveur";
import { lireMonSuivi } from "@/lib/supporter/depot";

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
  if (personne === null)
    return (
      <Suspense fallback={null}>
        <NavigationDemo />
      </Suspense>
    );

  let role: ModeNavigation = "inconnu";
  try {
    const { contexte } = await lireClubActif();
    if (!contexte.basePasAJour) {
      const roleDansLeClub = contexte.active?.role ?? null;
      // Sans club, un compte supporter a son interface à lui (D87).
      role = modeNavigation(
        roleDansLeClub,
        roleDansLeClub === null ? await lireMonSuivi() : "inconnu"
      );
    }
  } catch {
    // L'écran affiché dira lui-même ce qui ne va pas.
  }

  // Le menu lit l'onglet dans l'adresse (espace supporter) : Next demande
  // alors une limite d'attente autour de lui.
  return (
    <Suspense fallback={null}>
      <NavigationDemo />
      <MenuApplication
        entrees={entreesDuMenu(role)}
        avecShorts={avecIconeShorts(role)}
        email={personne.email ?? null}
        deconnexionVers={role === "supporter" ? "/supporter/connexion" : "/connexion"}
      />
    </Suspense>
  );
}
