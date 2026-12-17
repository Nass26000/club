import { Dumbbell, ShieldCheck, TriangleAlert } from "@/components/Pictos";
import Link from "next/link";

import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterNombre } from "@/lib/metier";
import { formaterVolume } from "@/lib/quete/affichage";
import { EXERCICES_PREVENTION } from "@/lib/quete/regles";
import {
  AXES_QUETE,
  type ExerciceQuete,
  RANGS_QUETE,
  type RangQuete,
  type SectionCle,
} from "@/lib/quete/types";
import { EXERCICES_QUETE, SECTIONS_QUETE } from "@/textes/quete-exercices";
import { textes } from "@/textes/fr";

const T = textes.quete;

/**
 * Onglet « Exercices » (D79, D130) : les fiches du protocole faisables à la maison, filtrées par
 * section et par rang. Les filtres sont des liens : rien à charger de plus.
 * Le palier du joueur est mis en avant dans chaque échelle (pas pour le staff).
 */
export function OngletExercices({
  base,
  section,
  rang,
  palier,
}: {
  base: string;
  section: SectionCle | null;
  rang: RangQuete | null;
  /** Le palier du joueur, ou `null` pour le staff. */
  palier: number | null;
}) {
  const adresse = (cible: { section: SectionCle | null; rang: RangQuete | null }) => {
    const parametres = new URLSearchParams({ onglet: "exercices" });
    if (cible.section !== null) parametres.set("section", cible.section);
    if (cible.rang !== null) parametres.set("rang", cible.rang);
    return `${base}?${parametres.toString()}`;
  };
  // D130 : les exercices de terrain (`retire`) ne sont plus montrés.
  const visibles = EXERCICES_QUETE.filter(
    (exercice) =>
      exercice.retire !== true &&
      (section === null || exercice.section === section) &&
      (rang === null || exercice.rang === rang)
  );

  return (
    <section className="panneau" data-test="exercices-quete">
      <TitrePanneau icone={Dumbbell}>{T.exercicesTitre}</TitrePanneau>
      <p className="mt-1 text-xs text-secondaire">{T.exercicesAide}</p>

      <p className="mt-3 text-xs font-semibold text-texte/80">{T.filtreSection}</p>
      <div
        className="rangee-defilante mt-1 flex gap-2 overflow-x-auto pb-1"
        data-test="filtres-section"
      >
        <Link
          href={adresse({ section: null, rang })}
          className="puce-filtre"
          aria-current={section === null ? "true" : undefined}
        >
          {T.toutesSections}
        </Link>
        {SECTIONS_QUETE.map((choix) => (
          <Link
            key={choix.cle}
            href={adresse({ section: choix.cle, rang })}
            className="puce-filtre"
            aria-current={section === choix.cle ? "true" : undefined}
            data-test={`section-${choix.cle}`}
          >
            {choix.cle} · {choix.titre}
          </Link>
        ))}
      </div>

      <p className="mt-3 text-xs font-semibold text-texte/80">{T.filtreRang}</p>
      <div
        className="rangee-defilante mt-1 flex gap-2 overflow-x-auto pb-1"
        data-test="filtres-rang"
      >
        <Link
          href={adresse({ section, rang: null })}
          className="puce-filtre"
          aria-current={rang === null ? "true" : undefined}
        >
          {T.tousRangs}
        </Link>
        {RANGS_QUETE.map((choix) => (
          <Link
            key={choix}
            href={adresse({ section, rang: choix })}
            className="puce-filtre"
            aria-current={rang === choix ? "true" : undefined}
            data-test={`rang-${choix}`}
          >
            {T.rang} {choix}
          </Link>
        ))}
      </div>

      <p className="mt-3 text-xs text-texte/75" data-test="nombre-exercices">
        {formaterNombre(visibles.length)} {T.exercicesTrouves}
      </p>

      {SECTIONS_QUETE.filter((choix) =>
        visibles.some((exercice) => exercice.section === choix.cle)
      ).map((choix) => (
        <div key={choix.cle} className="mt-4">
          <h3 className="font-titre text-lg font-bold tracking-tight text-texte">
            {T.section} {choix.cle} · {choix.titre}
          </h3>
          <p className="text-xs text-secondaire">{choix.accroche}</p>
          <ul className="mt-2 space-y-2">
            {visibles
              .filter((exercice) => exercice.section === choix.cle)
              .map((exercice) => (
                <li key={exercice.numero}>
                  <FicheExercice exercice={exercice} palier={palier} />
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

/** Une fiche : repliée, le numéro, le nom, le rang et l'XP ; dépliée, tout le reste. */
export function FicheExercice({
  exercice,
  palier,
}: {
  exercice: ExerciceQuete;
  palier: number | null;
}) {
  const prevention = EXERCICES_PREVENTION.includes(exercice.numero);
  return (
    <details className="verre group p-3" data-test="fiche-quete">
      <summary className="-my-2.5 flex min-h-11 cursor-pointer list-none items-center gap-3">
        <span className="w-8 shrink-0 text-sm font-bold text-secondaire tabular-nums">
          {String(exercice.numero).padStart(3, "0")}
        </span>
        <span className="min-w-0 flex-1 font-semibold text-texte">{exercice.nom}</span>
        <span className="pastille shrink-0 text-xs">
          {T.rang} {exercice.rang}
        </span>
        <span className="shrink-0 text-xs font-bold text-accent">
          {formaterNombre(exercice.xp)} {T.xp}
        </span>
      </summary>

      <div className="mt-3 space-y-3 text-sm">
        {prevention ? (
          <p className="flex items-center gap-1.5 text-xs text-accent">
            <ShieldCheck className="size-4" aria-hidden="true" />
            {T.prevention}
          </p>
        ) : null}
        <div>
          <p className="text-xs font-bold tracking-wide text-accent uppercase">{T.execution}</p>
          <p className="mt-1 text-texte/90">{exercice.execution}</p>
        </div>
        <div>
          <p className="text-xs font-bold tracking-wide text-accent uppercase">{T.pourquoi}</p>
          <p className="mt-1 text-texte/90">{exercice.pourquoi}</p>
        </div>
        <dl className="grid grid-cols-3 gap-2 text-xs">
          {(["debutant", "intermediaire", "expert"] as const).map((niveau) => (
            <div key={niveau} className="verre p-2">
              <dt className="font-bold text-texte">{T.niveaux[niveau]}</dt>
              <dd className="mt-1 text-texte/80">{exercice[niveau]}</dd>
            </div>
          ))}
        </dl>
        <div>
          <p className="text-xs font-bold tracking-wide text-accent uppercase">{T.echelle}</p>
          <p className="mt-0.5 text-[0.7rem] text-secondaire">
            {T.echelleAide} {T.unites[exercice.unite]}.
          </p>
          <ol className="mt-2 grid grid-cols-5 gap-1 text-center" data-test="echelle">
            {exercice.echelle.map((volume, index) => {
              const sien = palier === index + 1;
              return (
                <li
                  key={`p${index + 1}`}
                  className={`rounded-md border px-1 py-1 ${sien ? "border-accent bg-accent text-fond" : "border-texte/15"}`}
                  data-test={sien ? "palier-du-joueur" : undefined}
                >
                  <span className="block text-[0.6rem] opacity-75">
                    {T.palierCourt}
                    {index + 1}
                  </span>
                  <span className="block text-xs font-bold tabular-nums">
                    {typeof volume === "number"
                      ? formaterNombre(volume)
                      : formaterVolume(volume, exercice.unite)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <p className="flex items-start gap-1.5 text-xs text-incertain">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="font-bold">{T.eviter} : </span>
            {exercice.eviter}
          </span>
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {AXES_QUETE.filter((axe) => (exercice.axes[axe] ?? 0) > 0).map((axe) => (
            <li key={axe} className="pastille-verte text-xs">
              {T.axes[axe]} +{exercice.axes[axe]}
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
