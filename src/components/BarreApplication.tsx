import { Suspense } from "react";

import { MenuApplication } from "@/components/MenuApplication";
import { NavigationDemo } from "@/components/NavigationDemo";
import { accesRapideActif } from "@/lib/comptes/demo";
import { lireAcces, type Acces } from "@/lib/modules/acces";
import { moduleOuvert, moduleParId } from "@/lib/modules/registre";
import { avecIconeShorts, entreesDuMenu, type ModeNavigation } from "@/lib/navigation/menu";
import { personneConnectee } from "@/lib/supabase/serveur";

/**
 * La barre commune à tous les écrans. Sans personne connectée, il n'y a nulle
 * part où aller : on n'affiche rien (sauf le menu de l'aperçu `/demo`, quand
 * l'accès de démonstration est allumé, D105).
 *
 * Elle lit l'accès UNE fois (`lireAcces`, mis en cache pour la requête : le
 * garde de la page lit le même) et en tire le menu, moins les modules fermés
 * dans Autorisations (D103, D104).
 *
 * Elle vit dans la mise en page racine : elle ne doit donc jamais faire tomber
 * un écran. Si la base ne répond pas, elle se réduit à l'accueil et à la
 * déconnexion : la faire disparaître enfermerait la personne dans son compte.
 */
export async function BarreApplication() {
  let acces: Acces | null;
  try {
    acces = await lireAcces();
  } catch {
    // La base ne répond pas : l'écran affiché dira lui-même ce qui ne va pas.
    acces = null;
    if ((await personneConnectee().catch(() => null)) !== null) {
      return <Barre mode="inconnu" fermes={new Set()} />;
    }
  }

  if (acces === null) {
    // `/demo` est fermé sans l'interrupteur : son menu aussi.
    return accesRapideActif() ? (
      <Suspense fallback={null}>
        <NavigationDemo />
      </Suspense>
    ) : null;
  }

  // Sans la migration 0025 (`basePasAJour`), rien n'est fermé : le menu entier.
  return <Barre mode={acces.mode} fermes={acces.fermes} />;
}

async function Barre({ mode, fermes }: { mode: ModeNavigation; fermes: ReadonlySet<string> }) {
  const personne = await personneConnectee().catch(() => null);
  const shorts = moduleParId("shorts");
  // L'icône des Shorts (D92) suit, elle aussi, les cases d'Autorisations.
  const avecShorts =
    avecIconeShorts(mode) &&
    shorts !== null &&
    (mode === "responsable" ||
      ((mode === "entraineur" || mode === "joueur" || mode === "supporter") &&
        moduleOuvert(shorts, mode, fermes)));

  // Le menu lit l'onglet dans l'adresse (espace supporter) : Next demande
  // alors une limite d'attente autour de lui. Déconnexion : `/connexion`
  // pour tout le monde, supporters compris (D102).
  return (
    <Suspense fallback={null}>
      <MenuApplication
        entrees={entreesDuMenu(mode, fermes)}
        avecShorts={avecShorts}
        email={personne?.email ?? null}
        deconnexionVers="/connexion"
      />
    </Suspense>
  );
}
