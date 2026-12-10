import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BandeauDemo } from "@/components/BandeauDemo";
import { ongletAffiche, ongletsDisponibles, type ParametresQuete, QueteVue } from "@/components/quete/QueteVue";
import { lireClassementDemo, lireQueteDemo, lireSanteDemo } from "@/lib/donnees/depot";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { estimationDansLaMaquette } from "@/lib/sante/estimation";
import { accesRapideActif } from "@/lib/comptes/demo";
import { textes } from "@/textes/fr";

import {
  annulerUneJourneeDemo,
  activerMaSanteDemo,
  ajouterUnRepasDemo,
  changerMaTailleDemo,
  changerMaVisibiliteDemo,
  changerMonAccordPhotoDemo,
  estimerMesKcalDemo,
  commencerLaQueteDemo,
  effacerMaSanteDemo,
  enregistrerMesPasDemo,
  enregistrerMonPoidsDemo,
  supprimerUnRepasDemo,
  effacerLaQueteDemo,
  poserUnReposDemo,
  refaireLeTestDemo,
  validerLaQueteDemo,
} from "./actions";

export const metadata: Metadata = { title: textes.meta.titreQuete };
export const dynamic = "force-dynamic";

/**
 * La MAQUETTE de XI Quête (D79, D19) : un joueur fictif au rang C, avec sa
 * série, ses titres et ses tests. Cocher et valider marchent, en mémoire
 * seulement (D21). Le bandeau dit que tout est fictif.
 */
export default async function PageQueteDemo({
  searchParams,
}: {
  searchParams: Promise<ParametresQuete>;
}) {
  // La démonstration est fermée sans l'interrupteur DEMO_LOGIN_ENABLED (D105).
  if (!accesRapideActif()) notFound();
  const parametres = await searchParams;
  const donnees = await lireQueteDemo();
  const classement =
    ongletAffiche(parametres.onglet, ongletsDisponibles(true, false)) === "classement"
      ? { etat: "pret" as const, donnees: await lireClassementDemo(parametres.equipe) }
      : null;
  const sante =
    ongletAffiche(parametres.onglet, ongletsDisponibles(true, false)) === "sante"
      ? {
          lecture: { etat: "pret" as const, donnees: await lireSanteDemo() },
          tailleFiche: null,
          acces: "ouvert" as const,
          estimationBranchee: estimationDansLaMaquette(),
        }
      : null;
  return (
    <QueteVue
      base="/demo/quete"
      parametres={parametres}
      classement={classement}
      sante={
        sante === null
          ? null
          : {
              ...sante,
              actions: {
                activer: activerMaSanteDemo,
                taille: changerMaTailleDemo,
                repas: ajouterUnRepasDemo,
                supprimerRepas: supprimerUnRepasDemo,
                poids: enregistrerMonPoidsDemo,
                pas: enregistrerMesPasDemo,
                effacer: effacerMaSanteDemo,
                accordPhoto: changerMonAccordPhotoDemo,
                estimer: estimerMesKcalDemo,
              },
            }
      }
      avant={
        <>
          <BandeauDemo />
          <p className="message-attention mb-4 text-xs" data-test="demo-ne-rien-saisir">
            {textes.quete.demoNeRienSaisir}
          </p>
        </>
      }
      joueur={{
        donnees,
        aujourdhui: aujourdhuiAParis(),
        actions: {
          valider: validerLaQueteDemo,
          repos: poserUnReposDemo,
          annuler: annulerUneJourneeDemo,
          commencer: commencerLaQueteDemo,
          refaireTest: refaireLeTestDemo,
          effacer: effacerLaQueteDemo,
          visibilite: changerMaVisibiliteDemo,
        },
      }}
    />
  );
}
