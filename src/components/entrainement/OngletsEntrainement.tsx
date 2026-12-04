import { CalendarDays, TrafficCone } from "@/components/Pictos";
import Link from "next/link";

import { textes } from "@/textes/fr";

/**
 * Les deux onglets du module Entraînement (D75) : le programme (les
 * entraînements de l'équipe) et les exercices. Montrés au staff seulement : le
 * joueur n'a que le programme. Ce sont des liens, préchargés par Next.js : le
 * changement d'onglet part sans attendre.
 */
export function OngletsEntrainement({ actif }: { actif: "programme" | "exercices" }) {
  const onglets = [
    {
      cle: "programme",
      href: "/entrainement",
      libelle: textes.entrainement.ongletProgramme,
      Icone: CalendarDays,
    },
    {
      cle: "exercices",
      href: "/entrainement/exercices",
      libelle: textes.entrainement.ongletExercices,
      Icone: TrafficCone,
    },
  ] as const;
  return (
    <nav className="mb-5 grid grid-cols-2 gap-2" aria-label={textes.entrainement.titre}>
      {onglets.map((onglet) => (
        <Link
          key={onglet.cle}
          href={onglet.href}
          prefetch
          className={`onglet-module py-3 text-base ${actif === onglet.cle ? "onglet-module-actif" : ""}`}
          aria-current={actif === onglet.cle ? "page" : undefined}
          data-test={`onglet-entrainement-${onglet.cle}`}
        >
          <onglet.Icone className="size-5" aria-hidden="true" />
          {onglet.libelle}
        </Link>
      ))}
    </nav>
  );
}
