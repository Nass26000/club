import { Suspense } from "react";

import { MenuApplication } from "@/components/MenuApplication";
import { NavigationDemo } from "@/components/NavigationDemo";
import {
  MenageCoursesTelephone,
  NettoyageCourses,
} from "@/components/quete/course/MenageCourses";
import { MenageSanteTelephone, NettoyageSante } from "@/components/sante/NettoyageSante";
import { lireClubActif } from "@/lib/club/session";
import { accesRapideActif } from "@/lib/comptes/demo";
import { lireAcces, type Acces } from "@/lib/modules/acces";
import { moduleOuvert, moduleParId } from "@/lib/modules/registre";
import {
  avecIconeShorts,
  entreesDuMenu,
  type ModeNavigation,
  versLeClubSuivi,
} from "@/lib/navigation/menu";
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
  return (
    <>
      {/* Les 12 mois du suivi Santé gardé dans le téléphone (D122), pour tout compte. */}
      <MenageSanteTelephone />
      {/* Les 12 mois des courses à pied gardées dans le téléphone (D131). */}
      <MenageCoursesTelephone />
      <BarreSelonAcces />
    </>
  );
}

async function BarreSelonAcces() {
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
  return (
    <>
      <Barre
        mode={acces.mode}
        fermes={acces.fermes}
        clubSuivi={acces.mode === "supporter" ? acces.clubId : null}
      />
      <Nettoyage compte={acces.personne.id} lectureIncomplete={acces.lectureIncomplete} />
    </>
  );
}

/**
 * Le suivi Santé vit dans le téléphone (D122) : les clubs où ce compte est
 * joueur (déjà lus pour le menu, aucune lecture de plus). Seulement quand la
 * lecture est sûre : une panne de la base ne doit jamais effacer un suivi.
 */
async function Nettoyage({
  compte,
  lectureIncomplete,
}: {
  compte: string;
  lectureIncomplete: boolean;
}) {
  if (lectureIncomplete) return null;
  let clubs: string[] | null = null;
  try {
    const { contexte } = await lireClubActif();
    if (!contexte.basePasAJour) {
      clubs = [
        ...new Set(contexte.adhesions.filter((a) => a.role === "joueur").map((a) => a.clubId)),
      ];
    }
  } catch {
    clubs = null;
  }
  return clubs === null ? null : (
    <>
      <NettoyageSante compte={compte} clubsJoueur={clubs} />
      <NettoyageCourses compte={compte} clubsJoueur={clubs} />
    </>
  );
}

async function Barre({
  mode,
  fermes,
  clubSuivi = null,
}: {
  mode: ModeNavigation;
  fermes: ReadonlySet<string>;
  /** Le club suivi par un supporter : ses onglets y mènent tout droit (audit du 16 déc., vitesse). */
  clubSuivi?: string | null;
}) {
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
        entrees={versLeClubSuivi(entreesDuMenu(mode, fermes), clubSuivi)}
        avecShorts={avecShorts}
        email={personne?.email ?? null}
        deconnexionVers="/connexion"
      />
    </Suspense>
  );
}
