import { randomUUID } from "node:crypto";

import {
  CalendarCheck,
  ChartColumn,
  ClipboardList,
  Flame,
  Layers,
  Medal,
  Sparkles,
  Trash2,
  Trophy,
} from "@/components/Pictos";

import { FormulaireEffacerQuete } from "@/components/quete/course/EffacerCoursesTelephone";
import { TitrePanneau } from "@/components/TitrePanneau";
import { accorder, formaterDate } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import { ajouterJours, type EtatQuete, palierDepuisTests } from "@/lib/quete/calculs";
import { PALIERS_DU_RANG, TITRES } from "@/lib/quete/regles";
import { AXES_QUETE, type DonneesQuete, RANGS_QUETE, TESTS_ENTREE } from "@/lib/quete/types";
import { textes } from "@/textes/fr";

import { FormulaireTests } from "./FormulaireTests";
import { VisibiliteClassement } from "./VisibiliteClassement";

const T = textes.quete;

/**
 * Onglet « Progression » (D79). Les axes sont des BARRES de volume de travail
 * (pas de radar, CLAUDE.md) ; les tests d'entrée sont montrés bruts et datés,
 * sans lecture de « progrès » : ce sont des valeurs déclarées, sans marge connue.
 */
export function OngletProgression({
  etat,
  donnees,
  aujourdhui,
  actionTest,
  actionEffacer,
  actionVisibilite,
  cleCourses = null,
}: {
  etat: EtatQuete;
  donnees: DonneesQuete;
  aujourdhui: string;
  actionTest: ((formulaire: FormData) => Promise<void>) | null;
  actionEffacer: (formulaire: FormData) => Promise<void>;
  actionVisibilite: (formulaire: FormData) => Promise<void>;
  /** Les courses à pied de ce téléphone (D131), effacées avec la quête. */
  cleCourses?: string | null;
}) {
  const depuis = ajouterJours(aujourdhui, -29);
  const xpRecente = etat.xpParJour.filter((ligne) => ligne.jour >= depuis);
  const xpMax = Math.max(1, ...xpRecente.map((ligne) => ligne.xp));
  const parJour = new Map(xpRecente.map((ligne) => [ligne.jour, ligne.xp]));
  const trente = Array.from({ length: 30 }, (_, index) => ajouterJours(depuis, index));
  const totalAxes = AXES_QUETE.reduce((somme, axe) => somme + etat.axes[axe], 0);
  const axeMax = Math.max(1, ...AXES_QUETE.map((axe) => etat.axes[axe]));

  return (
    <div className="space-y-4">
      {/* Les rangs et les paliers */}
      <section className="panneau" data-test="echelle-rangs">
        <TitrePanneau icone={Layers}>{T.paliers}</TitrePanneau>
        <ol className="mt-3 space-y-1.5">
          {[...RANGS_QUETE].reverse().map((rang) => {
            const actuel = rang === etat.rang;
            return (
              <li
                key={rang}
                className={`verre flex items-center gap-3 px-3 py-2 ${actuel ? "border-accent" : ""}`}
                data-test={actuel ? "rang-actuel" : "rang"}
              >
                <span
                  className={`font-titre w-6 text-xl font-bold tracking-tight ${actuel ? "text-accent" : "text-texte/60"}`}
                >
                  {rang}
                </span>
                <span className="min-w-0 flex-1 text-sm text-texte">{T.titresRangs[rang]}</span>
                <span className="flex gap-1">
                  {PALIERS_DU_RANG[rang].map((palier) => (
                    <span
                      key={palier}
                      className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${
                        palier === etat.palier
                          ? "bg-accent text-fond"
                          : palier < etat.palier
                            ? "text-accent"
                            : "text-texte/50"
                      }`}
                    >
                      {T.palierCourt}
                      {palier}
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Les comptes */}
      <section className="grid grid-cols-2 gap-3" data-test="tuiles-quete">
        {[
          {
            cle: "validees",
            libelle: T.quetesValidees,
            nombre: etat.validees,
            unite: "",
            icone: CalendarCheck,
            teinte: "vert",
          },
          {
            cle: "serie",
            libelle: T.serie,
            nombre: etat.serie,
            unite: etat.serie < 2 ? T.jour : T.jours,
            icone: Flame,
            teinte: "magenta",
          },
          {
            cle: "meilleure",
            libelle: T.meilleureSerie,
            nombre: etat.meilleureSerie,
            unite: etat.meilleureSerie < 2 ? T.jour : T.jours,
            icone: Trophy,
            teinte: "violet",
          },
          {
            cle: "xp",
            libelle: T.xpTotale,
            nombre: etat.xpTotal,
            unite: T.xp,
            icone: Sparkles,
            teinte: "cyan",
          },
        ].map((tuile) => (
          <div
            key={tuile.cle}
            className="stat-tuile"
            data-teinte={tuile.teinte}
            data-test={`tuile-${tuile.cle}`}
          >
            <p className="stat-tuile-titre">{tuile.libelle}</p>
            <span className="stat-tuile-anneau" aria-hidden="true">
              <tuile.icone className="size-8" />
            </span>
            <p className="stat-tuile-valeur">
              {formaterNombre(tuile.nombre)}
              {tuile.unite === "" ? null : <small>{tuile.unite}</small>}
            </p>
          </div>
        ))}
      </section>

      {/* Les titres */}
      <section className="panneau" data-test="titres-quete">
        <TitrePanneau icone={Medal}>{T.titresGagnes}</TitrePanneau>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {TITRES.map((titre) => {
            const gagne = etat.titres.includes(titre.cle);
            return (
              <li
                key={titre.cle}
                className={`verre px-3 py-2 text-sm ${gagne ? "border-accent text-accent" : "text-texte/50"}`}
                data-test={gagne ? "titre-gagne" : "titre-a-gagner"}
              >
                <span className="block font-bold">{T.titres[titre.cle]}</span>
                <span className="block text-xs">{accorder(titre.jours, T.jour, T.jours)}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* L'XP des 30 derniers jours */}
      <section className="panneau" data-test="xp-trente-jours">
        <TitrePanneau icone={ChartColumn}>{T.xpParJourTitre}</TitrePanneau>
        {xpRecente.length === 0 ? (
          <p className="mt-2 text-sm text-secondaire">{T.xpParJourVide}</p>
        ) : (
          <div className="mt-3 flex h-24 items-end gap-0.5" aria-hidden="true">
            {trente.map((jour) => {
              const xp = parJour.get(jour) ?? 0;
              return (
                <span
                  key={jour}
                  className={`flex-1 rounded-t-sm ${xp > 0 ? "bg-accent" : "bg-texte/10"}`}
                  style={{ height: `${Math.max(4, Math.round((xp / xpMax) * 100))}%` }}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Les six axes de travail : des barres, jamais de radar */}
      <section className="panneau" data-test="axes-travail-quete">
        <TitrePanneau icone={ChartColumn}>{T.axesTitre}</TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{T.axesAide}</p>
        {totalAxes === 0 ? (
          <p className="mt-3 text-sm text-secondaire">{T.axesVides}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {AXES_QUETE.map((axe) => {
              const faible = axe === etat.axeFaible;
              return (
                <li key={axe} data-test={faible ? "axe-faible" : "axe"}>
                  <p className="flex items-baseline justify-between gap-3 text-sm">
                    <span className={faible ? "font-bold text-incertain" : "text-texte"}>
                      {T.axes[axe]}
                      {faible ? ` · ${T.axeFaible}` : ""}
                    </span>
                    <span className="text-xs text-texte/75 tabular-nums">
                      {formaterNombre(etat.axes[axe])}
                    </span>
                  </p>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-texte/10">
                    <div
                      className={`h-full rounded-full ${faible ? "bg-incertain" : "bg-accent"}`}
                      style={{ width: `${Math.round((etat.axes[axe] / axeMax) * 100)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {etat.axeFaible === null ? null : (
          <p className="mt-2 text-xs text-incertain">{T.axeFaibleAide}</p>
        )}
      </section>

      {/* Les tests d'entrée : bruts, datés, sans lecture de progrès */}
      <section className="panneau" data-test="tests-quete">
        <TitrePanneau icone={ClipboardList}>{T.testsTitre}</TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{T.testsAide}</p>
        {donnees.tests.length === 0 ? (
          <p className="mt-3 text-sm text-secondaire">{T.testsVide}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {[...donnees.tests].reverse().map((test) => (
              <li key={test.id} className="verre p-3" data-test="test-entree">
                <p className="text-sm font-semibold text-texte">{formaterDate(test.jour)}</p>
                <dl className="mt-2 space-y-1 text-xs">
                  {TESTS_ENTREE.map((cle) => (
                    <div key={cle} className="flex justify-between gap-2">
                      <dt className="text-texte/75">{T.tests[cle]}</dt>
                      <dd className="font-semibold text-texte tabular-nums">
                        {formaterNombre(test.resultats[cle])} {T.unitesTests[cle]}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-2 text-xs text-texte/75">
                  {T.palierIndique} {T.palierCourt}
                  {palierDepuisTests(test.resultats)}
                </p>
              </li>
            ))}
          </ul>
        )}
        {actionTest === null ? null : (
          <details className="mt-3">
            <summary className="bouton-secondaire cursor-pointer" data-test="refaire-test">
              {T.refaireTest}
            </summary>
            <FormulaireTests
              action={actionTest}
              identifiant={randomUUID()}
              libelle={T.enregistrerTest}
              dataTest="enregistrer-test"
            />
          </details>
        )}
      </section>

      {/* D80 : apparaître (ou non) nommé dans le classement. */}
      {donnees.profil?.visibleClassement === undefined ? null : (
        <VisibiliteClassement
          visible={donnees.profil.visibleClassement}
          action={actionVisibilite}
        />
      )}

      {/* RGPD : effacer toute sa quête, sur demande. */}
      <section className="panneau" data-test="effacer-quete">
        <details>
          <summary className="-my-3 cursor-pointer py-3 text-sm text-texte/80 underline underline-offset-4">
            {T.effacerTitre}
          </summary>
          <p className="mt-2 text-xs text-texte/80">{T.effacerAide}</p>
          <FormulaireEffacerQuete action={actionEffacer} cle={cleCourses}>
            <input type="hidden" name="confirmation" value="oui" />
            <button
              type="submit"
              className="bouton-secondaire w-full text-erreur"
              data-test="confirmer-effacer"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {T.effacerConfirmer}
            </button>
          </FormulaireEffacerQuete>
        </details>
      </section>
    </div>
  );
}
