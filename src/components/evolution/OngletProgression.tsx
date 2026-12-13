import { ChartLine, History, Medal, Target, ThumbsUp } from "@/components/Pictos";
import Link from "next/link";

import { KpiInfo } from "@/components/KpiInfo";
import { TitrePanneau } from "@/components/TitrePanneau";
import {
  bilanDesTests,
  forcesEtAxes,
  historique,
  meilleurRang,
  testPrincipal,
  type Repere,
} from "@/lib/evolution/calculs";
import type { EspaceJoueur } from "@/lib/evolution/types";
import type { IdIndicateur } from "@/textes/indicateurs";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

import { Courbe } from "./Courbe";
import { TableHistorique } from "./OngletProfil";
import { libelleRang, ordinal } from "./Reperes";

/** Le reste de l'historique se déplie : la page ne s'allonge pas sans fin. */
const LIGNES_VISIBLES = 8;

/**
 * Onglet « Progression » (D78). Les tuiles comptent, le classement range (XI-01,
 * calculé par la base), la courbe trace des mesures brutes. À la place du
 * niveau, des points et des missions de la maquette : rien qui ressemble à une
 * note.
 */
export function OngletProgression({
  espace,
  testChoisi,
  base,
}: {
  espace: EspaceJoueur;
  testChoisi: string | undefined;
  base: string;
}) {
  const bilan = bilanDesTests(espace.tests);
  const meilleur = meilleurRang(espace.tests);
  const { forces, axes } = forcesEtAxes(espace.tests);
  const choisi =
    espace.tests.find((test) => test.cle === testChoisi && test.mesures.length > 0) ??
    testPrincipal(espace.tests);
  const classes = espace.tests.filter((test) => test.rang !== null);
  const lignes = historique(espace.tests);

  const tuiles: { libelle: string; valeur: number; test: string; info: IdIndicateur }[] = [
    {
      libelle: textes.evolution.tuileTests,
      valeur: bilan.mesures,
      test: "tuile-tests",
      info: "evolution.testsPasses",
    },
    {
      libelle: textes.evolution.tuileProgres,
      valeur: bilan.progres,
      test: "tuile-progres",
      info: "evolution.progres",
    },
    {
      libelle: textes.evolution.tuileIncertains,
      valeur: bilan.incertains,
      test: "tuile-incertains",
      info: "evolution.incertains",
    },
    {
      libelle: textes.evolution.tuileJournees,
      valeur: bilan.journees,
      test: "tuile-journees",
      info: "evolution.journees",
    },
  ];

  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-2 gap-3">
        {tuiles.map((tuile) => (
          <li key={tuile.test} className="panneau p-3" data-test={tuile.test}>
            <p className="text-xs text-texte/80">
              {tuile.libelle}
              <KpiInfo id={tuile.info} />
            </p>
            <p className="font-titre text-3xl font-bold tracking-tight text-accent">
              {formaterNombre(tuile.valeur)}
            </p>
          </li>
        ))}
      </ul>

      <section className="panneau" data-test="classement-equipe">
        <TitrePanneau icone={Medal}>
          {textes.evolution.classementTitre}
          <KpiInfo id="evolution.rangEquipe" />
        </TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{textes.evolution.classementAide}</p>
        {meilleur === null || meilleur.rang === null ? (
          <p className="mt-3 text-sm text-secondaire" data-test="aucun-rang">
            {textes.evolution.aucunRang}
          </p>
        ) : (
          <>
            <p className="mt-3 text-sm text-texte/80">{textes.evolution.meilleurRang}</p>
            <p className="flex items-baseline gap-2" data-test="meilleur-rang">
              <span className="font-titre text-4xl font-bold tracking-tight text-accent">
                {ordinal(meilleur.rang.rang)}
              </span>
              <span className="text-sm text-texte">
                {textes.evolution.sur} {formaterNombre(meilleur.rang.effectif)} · {meilleur.nom}
              </span>
            </p>
            <ul className="mt-3 space-y-1.5">
              {classes.map((test) =>
                test.rang === null ? null : (
                  <li
                    key={test.cle}
                    className="flex justify-between gap-3 border-t border-texte/10 pt-1.5 text-sm"
                    data-test="rang-test"
                  >
                    <span className="text-texte">{test.nom}</span>
                    <span className="shrink-0 text-texte/85">{libelleRang(test.rang)}</span>
                  </li>
                )
              )}
            </ul>
          </>
        )}
      </section>

      {choisi === null ? null : (
        <section className="panneau" data-test="courbe-progression">
          <TitrePanneau icone={ChartLine}>
            {textes.evolution.courbeTitre} · {choisi.nom}
            <KpiInfo id="evolution.courbe" />
          </TitrePanneau>
          <nav
            className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1"
            aria-label={textes.evolution.choisirTest}
          >
            {espace.tests
              .filter((test) => test.mesures.length > 0)
              .map((test) =>
                test.cle === choisi.cle ? (
                  <span
                    key={test.cle}
                    className="puce-filtre shrink-0"
                    aria-current="true"
                    data-test="choix-test-actif"
                  >
                    {test.nom}
                  </span>
                ) : (
                  <Link
                    key={test.cle}
                    href={`${base}?onglet=progression&test=${encodeURIComponent(test.cle)}`}
                    className="puce-filtre shrink-0"
                    data-test="choix-test"
                  >
                    {test.nom}
                  </Link>
                )
              )}
          </nav>
          <div className="mt-3">
            <Courbe test={choisi} hauteur={170} />
          </div>
          <p className="mt-1 text-xs text-secondaire">{textes.evolution.courbeAide}</p>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        <ListeReperes
          titre={textes.evolution.forcesTitre}
          aide={textes.evolution.forcesAide}
          reperes={forces}
          test="points-forts"
          icone="force"
        />
        <ListeReperes
          titre={textes.evolution.axesTitre}
          aide={textes.evolution.axesAide}
          reperes={axes}
          test="axes-travail"
          icone="axe"
        />
      </div>

      {espace.tests.length === 0 ? null : (
        <section className="panneau" data-test="historique-progression">
          <TitrePanneau icone={History}>{textes.evolution.historiqueProgressionTitre}</TitrePanneau>
          <TableHistorique lignes={lignes.slice(0, LIGNES_VISIBLES)} info />
          {lignes.length <= LIGNES_VISIBLES ? null : (
            <details className="mt-2" data-test="historique-complet">
              <summary className="cursor-pointer text-sm font-semibold text-accent">
                {textes.evolution.voirToutHistorique}
              </summary>
              <TableHistorique lignes={lignes.slice(LIGNES_VISIBLES)} />
            </details>
          )}
        </section>
      )}
    </div>
  );
}

function ListeReperes({
  titre,
  aide,
  reperes,
  test,
  icone,
}: {
  titre: string;
  aide: string;
  reperes: Repere[];
  test: string;
  icone: "force" | "axe";
}) {
  return (
    <section className="panneau p-3" data-test={test}>
      <TitrePanneau icone={icone === "force" ? ThumbsUp : Target} className="gap-2 text-sm">
        {titre}
      </TitrePanneau>
      <p className="mt-1 text-[0.7rem] text-secondaire">{aide}</p>
      {reperes.length === 0 ? (
        <p className="mt-2 text-xs text-secondaire">{textes.evolution.aucunRepere}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {reperes.map((repere) => (
            <li key={repere.test.cle} className="flex items-start gap-2 text-sm" data-test="repere">
              <span
                className={`mt-1.5 size-2.5 shrink-0 rounded-full ${
                  icone === "force" ? "bg-accent shadow-[0_0_6px] shadow-accent" : "border-2 border-incertain"
                }`}
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="block text-texte">{repere.test.nom}</span>
                <span className="block text-xs text-secondaire">
                  {repere.raison === "recul" || repere.test.rang === null
                    ? textes.evolution.raisonRecul
                    : libelleRang(repere.test.rang)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
