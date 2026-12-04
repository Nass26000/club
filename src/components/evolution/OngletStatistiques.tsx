import { ChartNoAxesColumnIncreasing } from "@/components/Pictos";

import { TitrePanneau } from "@/components/TitrePanneau";
import type { StatsJoueur } from "@/lib/evolution/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

/** Onglet « Statistiques » (D78) : ses chiffres de match, lus sur les feuilles. */
export function OngletStatistiques({ stats }: { stats: StatsJoueur | null }) {
  const tuiles =
    stats === null
      ? []
      : [
          { cle: "matchs", libelle: textes.evolution.matchsJoues, valeur: stats.matchsJoues },
          {
            cle: "titulaire",
            libelle: textes.evolution.titularisations,
            valeur: stats.matchsTitulaire,
          },
          { cle: "minutes", libelle: textes.evolution.minutes, valeur: stats.minutes },
          { cle: "buts", libelle: textes.evolution.buts, valeur: stats.buts },
          { cle: "passes", libelle: textes.evolution.passesD, valeur: stats.passesD },
          { cle: "jaunes", libelle: textes.evolution.cartonsJaunes, valeur: stats.cartonsJaunes },
          { cle: "rouges", libelle: textes.evolution.cartonsRouges, valeur: stats.cartonsRouges },
        ];

  return (
    <section className="panneau" data-test="statistiques-joueur">
      <TitrePanneau icone={ChartNoAxesColumnIncreasing}>{textes.evolution.statsTitre}</TitrePanneau>
      <p className="mt-1 text-xs text-secondaire">{textes.evolution.statsAide}</p>
      {stats === null || stats.matchsJoues === 0 ? (
        <p className="mt-3 text-sm text-secondaire" data-test="stats-vides">
          {textes.evolution.statsVides}
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {tuiles.map((tuile) => (
            <li key={tuile.cle} className="verre p-3" data-test={`stat-${tuile.cle}`}>
              <p className="text-xs text-texte/80">{tuile.libelle}</p>
              <p className="font-titre text-3xl font-black italic text-accent">
                {formaterNombre(tuile.valeur)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
