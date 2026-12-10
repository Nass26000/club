"use client";

import { KpiInfo } from "@/components/KpiInfo";
import { formaterDate } from "@/lib/affichage";
import { BAREME, scoreComportemental } from "@/lib/comportement/score";
import { TYPES_EVENEMENT, type EvenementComportement } from "@/lib/comportement/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { textes } from "@/textes/fr";

const T = textes.comportement;

/**
 * Le panneau « Événements » de la carte du joueur (D100) : il glisse depuis la
 * droite par-dessus la carte. Le score comportemental en tête, expliqué ligne
 * par ligne et avec son barème, puis la liste des faits des 12 derniers mois.
 * Pour le staff du joueur seulement : la base ne donne rien aux autres.
 */
export function PanneauEvenements({
  nom,
  evenements,
  ouvert,
  onFermer,
}: {
  nom: string;
  evenements: readonly EvenementComportement[];
  ouvert: boolean;
  onFermer: () => void;
}) {
  const aujourdhui = aujourdhuiAParis();
  const score = scoreComportemental(evenements, aujourdhui);
  const recents = evenements.filter((fait) => fait.date >= score.depuis);

  return (
    <aside
      className="panneau-evenements"
      data-ouvert={ouvert}
      aria-hidden={!ouvert}
      aria-label={T.panneauTitre(nom)}
      inert={!ouvert}
      data-test="panneau-evenements"
    >
      <div className="flex items-center justify-between gap-2 border-b border-secondaire/20 px-4 py-3">
        <h3 className="truncate text-base font-semibold text-texte">{T.panneauTitre(nom)}</h3>
        <button
          type="button"
          className="shrink-0 text-sm text-texte underline underline-offset-4"
          onClick={onFermer}
          data-test="retour-carte"
        >
          {T.retourCarte}
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-3">
        <section className="rounded-2xl border border-accent/40 p-3" data-test="score-comportemental">
          <h4 className="text-sm text-secondaire">
            {T.scoreTitre}
            <KpiInfo id="effectif.scoreComportement" />
          </h4>
          <p className="mt-1 text-2xl font-semibold text-texte" data-test="score-points">
            {T.scorePoints(score.points)}
          </p>
          <p className="mt-1 text-xs text-secondaire">{T.scorePeriode(formaterDate(score.depuis))}</p>
          {score.detail.length === 0 ? (
            <p className="mt-2 text-sm text-accent" data-test="score-aucun">
              {T.scoreAucun}
            </p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm text-texte" data-test="score-detail">
              {score.detail.map((ligne) => (
                <li key={ligne.type}>
                  {T.scoreLigne(ligne.nombre, T.types[ligne.type], ligne.points, BAREME[ligne.type])}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-secondaire">{T.scoreExplication}</p>
          <p className="mt-2 text-xs font-semibold text-secondaire">{T.baremeTitre}</p>
          <ul className="mt-1 space-y-0.5 text-xs text-secondaire" data-test="bareme">
            {TYPES_EVENEMENT.map((type) => (
              <li key={type}>{T.baremeLigne(T.types[type], BAREME[type])}</li>
            ))}
          </ul>
        </section>

        {recents.length === 0 ? null : (
          <ul className="mt-4 space-y-2" data-test="liste-evenements-carte">
            {recents.map((fait) => (
              <li key={fait.id} className="verre p-3" data-test="evenement-carte">
                <p className="flex items-start justify-between gap-2 text-sm">
                  <span className="font-semibold text-texte">{T.types[fait.type]}</span>
                  <span className="shrink-0 text-xs text-secondaire">{formaterDate(fait.date)}</span>
                </p>
                <p className="mt-1 text-sm whitespace-pre-line text-texte/90">{fait.description}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
