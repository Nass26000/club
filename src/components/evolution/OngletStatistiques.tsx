import { ChartNoAxesColumnIncreasing } from "@/components/Pictos";

import { KpiInfo } from "@/components/KpiInfo";
import { TitrePanneau } from "@/components/TitrePanneau";
import type { StatsJoueur } from "@/lib/evolution/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";
import type { IdIndicateur } from "@/textes/indicateurs";

/** Onglet « Statistiques » (D78) : ses chiffres de match, lus sur les feuilles. */
export function OngletStatistiques({ stats }: { stats: StatsJoueur | null }) {
  // Le ⓘ des cartons n'est posé qu'une fois (jaunes) : un concept, un ⓘ.
  const tuiles: { cle: string; libelle: string; valeur: number; info: IdIndicateur | null }[] =
    stats === null
      ? []
      : [
          {
            cle: "matchs",
            libelle: textes.evolution.matchsJoues,
            valeur: stats.matchsJoues,
            info: "joueur.matchs",
          },
          {
            cle: "titulaire",
            libelle: textes.evolution.titularisations,
            valeur: stats.matchsTitulaire,
            info: "joueur.titularisations",
          },
          {
            cle: "minutes",
            libelle: textes.evolution.minutes,
            valeur: stats.minutes,
            info: "joueur.minutes",
          },
          { cle: "buts", libelle: textes.evolution.buts, valeur: stats.buts, info: "joueur.buts" },
          {
            cle: "passes",
            libelle: textes.evolution.passesD,
            valeur: stats.passesD,
            info: "joueur.passes",
          },
          {
            cle: "jaunes",
            libelle: textes.evolution.cartonsJaunes,
            valeur: stats.cartonsJaunes,
            info: "joueur.cartons",
          },
          {
            cle: "rouges",
            libelle: textes.evolution.cartonsRouges,
            valeur: stats.cartonsRouges,
            info: null,
          },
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
              <p className="text-xs text-texte/80">
                {tuile.libelle}
                {tuile.info === null ? null : <KpiInfo id={tuile.info} />}
              </p>
              <p className="font-titre text-3xl font-bold tracking-tight text-accent">
                {formaterNombre(tuile.valeur)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
