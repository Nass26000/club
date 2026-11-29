import Link from "next/link";

import { textes } from "@/textes/fr";

/**
 * Les deux onglets de l'écran Évaluations : les journées d'évaluation, et les
 * tests du club (ils ne sont plus une entrée du menu, D74). Ce sont des liens :
 * chaque onglet a son adresse.
 */
export function OngletsEvaluations({ actif }: { actif: "journees" | "tests" }) {
  const onglets = [
    { cle: "journees", href: "/evaluations", libelle: textes.journees.ongletJournees },
    { cle: "tests", href: "/evaluations/tests", libelle: textes.journees.ongletTests },
  ] as const;
  return (
    <nav className="mb-4 grid grid-cols-2 gap-2" aria-label={textes.journees.titre}>
      {onglets.map((onglet) => (
        <Link
          key={onglet.cle}
          href={onglet.href}
          className={`onglet-module ${actif === onglet.cle ? "onglet-module-actif" : ""}`}
          aria-current={actif === onglet.cle ? "page" : undefined}
          data-test={`onglet-evaluations-${onglet.cle}`}
        >
          {onglet.libelle}
        </Link>
      ))}
    </nav>
  );
}
