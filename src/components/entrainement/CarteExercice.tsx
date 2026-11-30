"use client";

import { useId, useState, type ReactNode } from "react";

import { supprimerUnExercice } from "@/lib/exercices/actions";
import { INTENSITES, type Exercice } from "@/lib/exercices/types";
import { textes } from "@/textes/fr";

const T = textes.exercices;

/** Une à trois barres vertes : basse, moyenne, haute. */
export function BarresIntensite({ intensite }: { intensite: Exercice["intensite"] }) {
  const niveau = INTENSITES.indexOf(intensite) + 1;
  return (
    <span
      className="inline-flex items-end gap-0.5"
      role="img"
      aria-label={`${T.intensite} : ${T.intensites[intensite]}`}
      data-test="intensite-exercice"
      data-intensite={intensite}
    >
      {[1, 2, 3].map((barre) => (
        <span
          key={barre}
          className={`w-1 rounded-sm ${barre <= niveau ? "bg-accent" : "bg-secondaire/30"}`}
          style={{ height: `${4 + barre * 3}px` }}
        />
      ))}
    </span>
  );
}

function joueursDe(exercice: Exercice): string {
  // Un exercice qui se fait avec n'importe quel effectif : on le dit simplement.
  if (exercice.parGroupes && exercice.joueursMin <= 2 && exercice.joueursMax >= 30)
    return T.toutLeGroupe;
  if (exercice.parGroupes) {
    const taille =
      exercice.joueursMin === exercice.joueursMax
        ? `${exercice.joueursMin}`
        : `${exercice.joueursMin}–${exercice.joueursMax}`;
    return `${T.parGroupesDe} ${taille}`;
  }
  const nombre =
    exercice.joueursMin === exercice.joueursMax
      ? `${exercice.joueursMin}`
      : `${exercice.joueursMin}–${exercice.joueursMax}`;
  return `${nombre} ${T.joueurs}`;
}

function Liste({
  titre,
  lignes,
  numerotee,
}: {
  titre: string;
  lignes: readonly string[];
  numerotee?: boolean;
}) {
  if (lignes.length === 0) return null;
  const Balise = numerotee === true ? "ol" : "ul";
  return (
    <div className="mt-3">
      <h4 className="text-xs font-bold uppercase tracking-wide text-secondaire">{titre}</h4>
      <Balise
        className={`mt-1 space-y-1 pl-5 text-sm text-texte/90 ${numerotee === true ? "list-decimal" : "list-disc"}`}
      >
        {lignes.map((ligne, rang) => (
          <li key={rang}>{ligne}</li>
        ))}
      </Balise>
    </div>
  );
}

/**
 * Une carte d'exercice. Fermée : l'essentiel (durée, joueurs, intensité,
 * objectif). Ouverte au toucher : le déroulement complet. Le détail n'est
 * construit qu'à l'ouverture : la liste reste légère.
 */
export function CarteExercice({
  exercice,
  etiquette,
  nonAdapte = false,
  actions,
  dataTest = "carte-exercice",
}: {
  exercice: Exercice;
  /** Petit texte au-dessus du titre (catégorie, ou temps de l'entraînement). */
  etiquette: string;
  nonAdapte?: boolean;
  actions?: ReactNode;
  dataTest?: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const idDetail = useId();

  return (
    <article
      className={`carte-exercice panneau p-4 ${nonAdapte ? "opacity-70" : ""}`}
      data-test={dataTest}
      data-categorie={exercice.categorie}
      data-id={exercice.id}
    >
      <p className="flex items-center justify-between gap-2 text-xs font-semibold text-secondaire">
        {/* leading-5 : l'accent du « É » n'est pas rogné par le `truncate`. */}
        <span className="truncate leading-5">
          {etiquette}
          {exercice.perso ? ` · ${T.monExercice}` : ""}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <BarresIntensite intensite={exercice.intensite} />
          <span className="font-bold text-accent" data-test="duree-exercice">
            {exercice.dureeMin} {T.minutes}
          </span>
        </span>
      </p>

      <button
        type="button"
        className="mt-1 block w-full text-left"
        aria-expanded={ouvert}
        aria-controls={idDetail}
        onClick={() => setOuvert((valeur) => !valeur)}
        data-test="ouvrir-exercice"
      >
        {/* Un bouton ne contient que du texte « en ligne » : des span, pas de h3 ni de p. */}
        <span
          className="block text-base font-bold leading-snug text-texte"
          data-test="titre-exercice"
        >
          {exercice.titre}
        </span>
        <span className="mt-0.5 block text-xs text-secondaire">
          {joueursDe(exercice)}
          {nonAdapte ? ` · ${T.nonAdapte}` : ""}
        </span>
        {exercice.objectif.length === 0 ? null : (
          <span className="mt-2 block text-sm text-texte/90">{exercice.objectif}</span>
        )}
        <span className="mt-2 inline-block text-xs font-semibold text-accent underline">
          {ouvert ? T.masquerDetail : T.voirDetail}
        </span>
      </button>

      {ouvert ? (
        <div id={idDetail} data-test="detail-exercice">
          {exercice.organisation.length === 0 ? null : (
            <div className="mt-3">
              <h4 className="text-xs font-bold uppercase tracking-wide text-secondaire">
                {T.organisation}
              </h4>
              <p className="mt-1 text-sm text-texte/90">{exercice.organisation}</p>
            </div>
          )}
          {exercice.materiel.length === 0 ? null : (
            <div className="mt-3">
              <h4 className="text-xs font-bold uppercase tracking-wide text-secondaire">
                {T.materiel}
              </h4>
              <p className="mt-1 text-sm text-texte/90">{exercice.materiel}</p>
            </div>
          )}
          <Liste titre={T.deroulement} lignes={exercice.deroulement} numerotee />
          <Liste titre={T.consignes} lignes={exercice.consignes} />
          <Liste titre={T.variantes} lignes={exercice.variantes} />

          {exercice.perso ? (
            <form
              action={supprimerUnExercice}
              className="mt-4"
              onSubmit={(evenement) => {
                if (!window.confirm(T.confirmerSuppression)) evenement.preventDefault();
              }}
            >
              <input type="hidden" name="id" value={exercice.id} />
              <button
                type="submit"
                className="text-sm font-semibold text-secondaire underline"
                data-test="supprimer-exercice"
              >
                {T.supprimer}
              </button>
            </form>
          ) : null}
        </div>
      ) : null}

      {actions === undefined ? null : (
        <div className="mt-3 flex flex-wrap gap-2">{actions}</div>
      )}
    </article>
  );
}
