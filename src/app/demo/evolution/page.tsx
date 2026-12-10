import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BandeauDemo } from "@/components/BandeauDemo";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import {
  EspaceJoueurVue,
  ONGLETS_EVOLUTION,
  type OngletEvolution,
} from "@/components/evolution/EspaceJoueurVue";
import { RUBRIQUES, type Rubrique } from "@/components/evolution/OngletPlus";
import { lireEspaceJoueurDemo } from "@/lib/donnees/depot";
import { dansLaListe } from "@/lib/forme";
import { accesRapideActif } from "@/lib/comptes/demo";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreEvolution };
// L\'interrupteur se lit à chaque visite, pas une fois à la construction.
export const dynamic = "force-dynamic";

type Parametres = { onglet?: string; rubrique?: string; test?: string };

const estOnglet = dansLaListe(ONGLETS_EVOLUTION);
const estRubrique = dansLaListe(RUBRIQUES);

/**
 * La MAQUETTE de « XI Évolution » (D78, D19) : un joueur fictif, chaque onglet
 * rempli, et la rubrique « Plus » avec ce qui est hors V1 (défis, conseils,
 * recommandations). Joignable par son adresse ; le bandeau dit que tout est
 * fictif.
 */
export default async function PageEvolutionDemo({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  // La démonstration est fermée sans l'interrupteur DEMO_LOGIN_ENABLED (D105).
  if (!accesRapideActif()) notFound();
  const parametres = await searchParams;
  const espace = await lireEspaceJoueurDemo();
  const onglet: OngletEvolution = estOnglet(parametres.onglet) ? parametres.onglet : "profil";
  const rubrique: Rubrique = estRubrique(parametres.rubrique) ? parametres.rubrique : "defis";

  return (
    <CadreEcran>
      <EnTeteModule module={textes.evolution.module} sousTitre={textes.evolution.sousTitre} />
      <BandeauDemo />
      <EspaceJoueurVue
        espace={espace}
        onglet={onglet}
        rubrique={rubrique}
        testChoisi={parametres.test}
        base="/demo/evolution"
        programmeHref={null}
      />
    </CadreEcran>
  );
}
