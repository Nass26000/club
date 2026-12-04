"use client";

import { Clock, UsersRound } from "@/components/Pictos";
import { useId, useState, type ReactNode } from "react";

import { VignetteExercice } from "@/components/Icones";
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

export function joueursDe({ parGroupes, joueursMin: min, joueursMax: max }: Exercice): string {
  // Un exercice qui se fait avec n'importe quel effectif : on le dit simplement.
  if (parGroupes && min <= 2 && max >= 30) return T.toutLeGroupe;
  const nombre = min === max ? `${min}` : `${min}–${max}`;
  return parGroupes ? `${T.parGroupesDe} ${nombre}` : `${nombre} ${T.joueurs}`;
}

/** Un texte court sous son intertitre ; rien du tout s'il est vide. */
function Paragraphe({ titre, texte }: { titre: string; texte: string }) {
  if (texte.length === 0) return null;
  return (
    <div className="mt-3">
      <h4 className="text-xs font-bold uppercase tracking-wide text-secondaire">{titre}</h4>
      <p className="mt-1 text-sm text-texte/90">{texte}</p>
    </div>
  );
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
  actions: ReactNode;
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
      <div className="flex gap-3">
        <VignetteExercice categorie={exercice.categorie} className="h-[4.5rem] w-24" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center justify-between gap-2 text-xs font-semibold">
            {/* leading-5 : l'accent du « É » n'est pas rogné par le `truncate`. */}
            <span className="pastille min-w-0 truncate leading-5">
              {etiquette}
              {exercice.perso ? ` · ${T.monExercice}` : ""}
            </span>
            <BarresIntensite intensite={exercice.intensite} />
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-texte/85">
            <span className="flex items-center gap-1.5">
              <Clock className="size-4 text-texte/70" aria-hidden="true" />
              <span className="font-bold text-accent" data-test="duree-exercice">
                {exercice.dureeMin} {T.minutes}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <UsersRound className="size-4 text-texte/70" aria-hidden="true" />
              {joueursDe(exercice)}
            </span>
          </p>
        </div>
      </div>

      <button
        type="button"
        className="mt-3 block w-full text-left"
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
        {nonAdapte ? (
          <span className="mt-0.5 block text-xs text-secondaire">{T.nonAdapte}</span>
        ) : null}
        {exercice.objectif.length === 0 ? null : (
          <span className="mt-2 block text-sm text-texte/90">{exercice.objectif}</span>
        )}
        <span className="mt-2 inline-block text-xs font-semibold text-accent underline">
          {ouvert ? T.masquerDetail : T.voirDetail}
        </span>
      </button>

      {ouvert ? (
        <div id={idDetail} data-test="detail-exercice">
          <Paragraphe titre={T.organisation} texte={exercice.organisation} />
          <Paragraphe titre={T.materiel} texte={exercice.materiel} />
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

      <div className="mt-3 flex flex-wrap gap-2">{actions}</div>
    </article>
  );
}
