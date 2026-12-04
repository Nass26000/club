import { ArrowUpRight, ChartColumn } from "@/components/Pictos";
import Link from "next/link";

import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDate, libelleVersion } from "@/lib/affichage";
import type { EspaceJoueur } from "@/lib/evolution/types";
import { formaterMesure } from "@/lib/metier";
import { textes } from "@/textes/fr";

import { MiniCourbe } from "./Courbe";
import { derniereMesure, Lecture, libelleRang } from "./Reperes";

/**
 * Onglet « Évaluations » (D78) : chaque test, sa dernière mesure brute ± marge,
 * son rang, sa lecture de progression et toutes ses mesures datées.
 */
export function OngletEvaluations({ espace }: { espace: EspaceJoueur }) {
  return (
    <section className="panneau" data-test="evaluations-joueur">
      <TitrePanneau icone={ChartColumn}>{textes.evolution.onglets.evaluations}</TitrePanneau>
      <p className="mt-1 text-xs text-secondaire">{textes.evolution.evaluationsAide}</p>

      {espace.tests.length === 0 ? (
        <>
          <p className="mt-3 text-lg text-secondaire" data-test="non-evalue">
            {textes.rapport.nonEvalue}
          </p>
          <p className="mt-1 text-xs text-secondaire">{textes.rapport.nonEvalueAide}</p>
        </>
      ) : (
        <ul className="mt-3 space-y-3">
          {espace.tests.map((test) => (
            <li key={test.cle} className="verre p-3" data-test="evaluation-test">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-texte">{test.nom}</p>
                  <p className="text-xs text-secondaire">
                    {test.dimension} · {libelleVersion(test.version)}
                  </p>
                </div>
                {test.rang === null ? null : (
                  <span className="pastille shrink-0" data-test="rang">
                    {libelleRang(test.rang)}
                  </span>
                )}
              </div>

              <p className="mesure mt-2 text-2xl">{derniereMesure(test)}</p>
              <div className="mt-1 flex items-center justify-between gap-3">
                <Lecture
                  lecture={test.progression}
                  ecart={test.ecart}
                  test={test}
                  premiere={test.mesures.length < 2}
                />
                <span className="w-24">
                  <MiniCourbe test={test} />
                </span>
              </div>
              {test.progression === "incertain" ? (
                <p className="mt-1 text-xs text-secondaire">{textes.rapport.incertainAide}</p>
              ) : null}

              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-texte/80">
                  {textes.evolution.toutesLesMesures}
                </summary>
                <ul className="mt-2 space-y-1">
                  {[...test.mesures].reverse().map((mesure, index) => (
                    <li
                      key={`${mesure.date}-${index}`}
                      className="flex justify-between gap-3 text-xs text-texte/85"
                      data-test="mesure-datee"
                    >
                      <span>
                        {mesure.libelle} · {formaterDate(mesure.date)}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {formaterMesure(mesure.valeur, test.unite, test.erreurType, test.decimales)}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}

      {espace.ficheHref === null ? null : (
        <Link href={espace.ficheHref} className="bouton-secondaire mt-4" data-test="voir-fiche">
          {textes.evolution.voirFiche}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
