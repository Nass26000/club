import Link from "next/link";

import {
  ChartLine,
  CircleCheckBig,
  Dumbbell,
  Gift,
  Sparkles,
  type Icone,
} from "@/components/Pictos";
import { KpiInfo } from "@/components/KpiInfo";
import { formaterDate, formaterDateCourte, MOIS } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import { jourDeSemaine } from "@/lib/quete/jours";
import { PERIODES_QUETE, type StatistiquesQuete } from "@/lib/quete/statistiques";
import { AXES_QUETE } from "@/lib/quete/types";
import type { IdIndicateur } from "@/textes/indicateurs";
import { textes } from "@/textes/fr";

const T = textes.quete;
const S = textes.quete.statistiques;

type Tuile = {
  cle: keyof typeof S.tuiles;
  valeur: number;
  icone: Icone;
  teinte: "violet" | "vert" | "cyan" | "magenta";
  indicateur: IdIndicateur;
};

/**
 * Onglet « Statistiques » de XI Quête (D127), sur le modèle des captures de
 * Nassim : le jour, la semaine ou le mois ; l'XP de la période et sa courbe,
 * quatre tuiles (XP, quêtes validées, exercices faits, quêtes bonus), les axes
 * travaillés en barres. Des comptes bruts, recalculés depuis les journées du
 * joueur. Ni calories ni fréquence cardiaque : rien ne les mesure ici, et ce
 * sont des données de santé (module Santé, D122).
 */
export function OngletStatistiques({
  stats,
  base,
}: {
  stats: StatistiquesQuete;
  base: string;
}) {
  const tuiles: Tuile[] = [
    {
      cle: "xp",
      valeur: stats.xp,
      icone: Sparkles,
      teinte: "violet",
      indicateur: "quete.statsXp",
    },
    {
      cle: "validees",
      valeur: stats.validees,
      icone: CircleCheckBig,
      teinte: "vert",
      indicateur: "quete.statsValidees",
    },
    {
      cle: "exercices",
      valeur: stats.exercices,
      icone: Dumbbell,
      teinte: "cyan",
      indicateur: "quete.statsExercices",
    },
    {
      cle: "bonus",
      valeur: stats.bonus,
      icone: Gift,
      teinte: "magenta",
      indicateur: "quete.statsBonus",
    },
  ];
  const totalAxes = AXES_QUETE.reduce((total, axe) => total + stats.axes[axe], 0);
  const axeMax = Math.max(1, ...AXES_QUETE.map((axe) => stats.axes[axe]));

  return (
    <div className="space-y-4">
      <section className="fenetre-systeme" data-test="statistiques">
        <nav className="quete-periodes" aria-label={S.choixPeriode}>
          {PERIODES_QUETE.map((periode) => (
            <Link
              key={periode}
              href={`${base}?onglet=statistiques&periode=${periode}`}
              aria-current={periode === stats.periode ? "page" : undefined}
              data-test={`periode-${periode}`}
              replace
              scroll={false}
            >
              {S.periodes[periode]}
            </Link>
          ))}
        </nav>

        {/* La progression de l'XP sur la période */}
        <div className="stat-carte mt-4" data-test="progression-xp">
          <div className="flex items-start gap-3">
            <span className="stat-carte-icone" aria-hidden="true">
              <ChartLine className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold text-texte">{S.progressionXp}</span>
              <span className="block text-sm text-secondaire" data-test="libelle-periode">
                {libellePeriode(stats)}
              </span>
            </span>
          </div>
          <p className="mt-3 flex items-baseline justify-between gap-3">
            <span className="stat-carte-valeur" data-test="xp-periode">
              {formaterNombre(stats.xp)} <small>{T.xp}</small>
              <KpiInfo id="quete.statsXp" />
            </span>
            <span className="pastille-verte text-xs">{S.total}</span>
          </p>

          {stats.periode === "jour" ? (
            <EtatDuJour stats={stats} />
          ) : (
            <>
              <Barres stats={stats} />
              {stats.validees === 0 ? (
                <p
                  className="mt-3 text-center text-sm text-secondaire"
                  data-test="periode-vide"
                >
                  {S.jourVide}
                </p>
              ) : null}
            </>
          )}
        </div>

        {/* Les quatre tuiles */}
        <div className="mt-4 grid grid-cols-2 gap-3" data-test="tuiles-statistiques">
          {tuiles.map((tuile) => (
            <div
              key={tuile.cle}
              className="stat-tuile"
              data-teinte={tuile.teinte}
              data-test={`stat-${tuile.cle}`}
            >
              <p className="stat-tuile-titre">
                {S.tuiles[tuile.cle]} <KpiInfo id={tuile.indicateur} />
              </p>
              <span className="stat-tuile-anneau" aria-hidden="true">
                <tuile.icone className="size-8" />
              </span>
              <p className="stat-tuile-valeur">
                <span data-test="valeur">{formaterNombre(tuile.valeur)}</span>
                <small>{S.unites[tuile.cle]}</small>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Les axes travaillés, en barres (jamais en radar) */}
      <section className="fenetre-systeme" data-test="axes-periode">
        <p className="flex items-center gap-1.5 text-lg font-bold text-texte">
          {S.axesTitre} <KpiInfo id="quete.statsAxes" />
        </p>
        <p className="mt-0.5 text-xs text-secondaire">{S.axesSous}</p>
        {totalAxes === 0 ? (
          <p className="mt-6 mb-4 text-center text-sm text-secondaire">{S.axesVide}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {AXES_QUETE.map((axe) => (
              <li key={axe} className="flex items-center gap-3 text-sm">
                <span className="w-24 shrink-0 text-texte/85">{T.axes[axe]}</span>
                <span className="stat-barre-fond">
                  <span
                    className="stat-barre"
                    style={{ width: `${Math.round((stats.axes[axe] / axeMax) * 100)}%` }}
                  />
                </span>
                <span className="w-10 shrink-0 text-right font-semibold text-texte tabular-nums">
                  {formaterNombre(stats.axes[axe])}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function libellePeriode(stats: StatistiquesQuete): string {
  if (stats.periode === "jour") return formaterDate(stats.debut);
  if (stats.periode === "semaine")
    return S.semaine(formaterDateCourte(stats.debut), formaterDateCourte(stats.fin));
  const [annee, mois] = stats.debut.split("-");
  return `${MOIS[Number(mois) - 1] ?? mois} ${annee}`;
}

function EtatDuJour({ stats }: { stats: StatistiquesQuete }) {
  const statut = stats.jours[0]?.statut ?? null;
  if (statut === "validee") {
    return (
      <p className="stat-vide" data-test="etat-jour">
        <CircleCheckBig className="size-7 text-accent" aria-hidden="true" />
        <span className="font-semibold text-texte">{S.jourValide}</span>
      </p>
    );
  }
  if (statut === "repos") {
    return (
      <p className="stat-vide" data-test="etat-jour">
        <span className="font-semibold text-texte">{S.jourRepos}</span>
      </p>
    );
  }
  return (
    <p className="stat-vide" data-test="etat-jour">
      <Sparkles className="size-7 text-texte/70" aria-hidden="true" />
      <span className="font-semibold text-texte">{S.jourVide}</span>
      <span className="text-sm text-secondaire">{S.jourVideAide}</span>
    </p>
  );
}

function Barres({ stats }: { stats: StatistiquesQuete }) {
  const max = Math.max(1, ...stats.jours.map((jour) => jour.xp));
  const semaine = stats.periode === "semaine";
  return (
    <figure className="mt-5">
      <div
        className="stat-graphique"
        role="img"
        aria-label={S.graphique(
          stats.xp,
          formaterDateCourte(stats.debut),
          formaterDateCourte(stats.fin)
        )}
        data-test="graphique-xp"
      >
        {stats.jours.map((jour) => (
          <span
            key={jour.jour}
            className="stat-colonne"
            data-etat={
              jour.aVenir
                ? "a-venir"
                : jour.xp > 0
                  ? "plein"
                  : jour.statut === "repos"
                    ? "repos"
                    : "vide"
            }
            style={{ height: `${Math.max(4, Math.round((jour.xp / max) * 100))}%` }}
          />
        ))}
      </div>
      <figcaption className="stat-axe" aria-hidden="true">
        {semaine
          ? stats.jours.map((jour) => (
              <span key={jour.jour}>{S.joursCourts[jourDeSemaine(jour.jour) - 1]}</span>
            ))
          : [stats.jours[0], stats.jours.at(-1)].map((jour) =>
              jour === undefined ? null : (
                <span key={jour.jour}>{formaterDateCourte(jour.jour)}</span>
              )
            )}
      </figcaption>
    </figure>
  );
}
