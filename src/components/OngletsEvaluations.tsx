import type { ReactNode } from "react";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { textes } from "@/textes/fr";

// D97 : l'écran Évaluations ne montre plus que les tests ; les écrans d'une
// journée déjà créée y reviennent.
const RETOUR_TESTS = { libelle: textes.journees.titre, href: "/evaluations/tests" };

/**
 * Le cadre des écrans du module Évaluations. Depuis D97 (5 déc. 2026), plus
 * d'onglets : l'écran ne montre que les tests du club (D74). L'écran des tests
 * (`onglet="tests"`) revient à l'accueil ; les autres reviennent aux tests.
 */
export function CadreEvaluations({
  titre = textes.journees.titre,
  sousTitre,
  onglet,
  retour,
  children,
}: {
  titre?: string;
  sousTitre?: string;
  onglet?: "tests";
  retour?: { libelle: string; href: string };
  children: ReactNode;
}) {
  return (
    <CadreEcran>
      <EnTeteModule
        module={titre}
        sousTitre={sousTitre}
        retour={retour ?? (onglet === undefined ? RETOUR_TESTS : undefined)}
      />
      {children}
    </CadreEcran>
  );
}
