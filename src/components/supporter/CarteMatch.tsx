import { formaterDate } from "@/lib/affichage";
import { buteursDuMatch, issue } from "@/lib/supporter/calculs";
import type { ButeurPublic, MatchPublic } from "@/lib/supporter/types";
import { textes } from "@/textes/fr";

const T = textes.supporter;

const COULEUR_ISSUE = {
  victoire: "text-accent",
  nul: "text-texte",
  defaite: "text-secondaire",
} as const;

/**
 * Un match du club, vu par un supporter (D86) : les deux équipes dans l'ordre
 * du terrain (celle qui reçoit d'abord), le score s'il est joué, la date, la
 * compétition, et les buteurs qui ont accepté que leur nom paraisse.
 */
export function CarteMatch({
  match,
  nomClub,
  buteurs,
  test = "match-supporter",
}: {
  match: MatchPublic;
  /** Le nom du club, face à l'adversaire ; l'équipe (Seniors R3, Réserve) est rappelée au-dessus. */
  nomClub: string;
  buteurs: readonly ButeurPublic[];
  test?: string;
}) {
  const nous = nomClub;
  const eux = match.adversaire ?? "—";
  // Celle qui reçoit d'abord, comme sur une feuille de match.
  const lignes =
    match.domicile === false
      ? [
          { nom: eux, buts: match.scoreContre, estNous: false },
          { nom: nous, buts: match.scorePour, estNous: true },
        ]
      : [
          { nom: nous, buts: match.scorePour, estNous: true },
          { nom: eux, buts: match.scoreContre, estNous: false },
        ];
  const resultat = issue(match);
  const { noms, autres } = buteursDuMatch(buteurs, match.id);

  return (
    <article className="verre p-3" data-test={test}>
      <p className="text-xs text-secondaire">
        <span className="font-semibold text-accent">{match.equipe}</span>
        {" · "}
        {formaterDate(match.date)}
        {match.heure === null ? "" : ` · ${match.heure}`}
        {match.competition === null ? "" : ` · ${match.competition}`}
      </p>
      <ul className="mt-2 space-y-1" data-test="score">
        {lignes.map((ligne) => (
          <li key={ligne.estNous ? "nous" : "eux"} className="flex items-center justify-between gap-3 text-sm">
            <span className={`min-w-0 ${ligne.estNous ? "font-semibold text-texte" : "text-texte/85"}`}>{ligne.nom}</span>
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 text-base font-bold tabular-nums ${ligne.buts === null ? "text-secondaire" : "bg-accent/15 text-accent"}`}
            >
              {match.annule ? "" : (ligne.buts ?? "–")}
            </span>
          </li>
        ))}
      </ul>
      {match.annule ? <p className="mt-1 text-xs font-semibold text-secondaire">{T.annule}</p> : null}
      <p className="mt-1 text-xs text-secondaire">
        {match.domicile === null ? "" : match.domicile ? T.domicile : T.exterieur}
        {match.lieu === null ? "" : `${match.domicile === null ? "" : " · "}${T.lieu(match.lieu)}`}
        {resultat === null ? null : (
          <span className={`ml-2 font-semibold ${COULEUR_ISSUE[resultat]}`} data-test="issue">
            {T.issue[resultat]}
          </span>
        )}
      </p>
      {noms.length === 0 && autres === 0 ? null : (
        <p className="mt-2 text-xs text-texte/85" data-test="buteurs">
          <span className="text-secondaire">{T.buteurs} : </span>
          {[
            ...noms.map((buteur) => `${buteur.nom}${T.buts(buteur.buts)}`),
            ...(autres > 0 ? [T.autresButs(autres)] : []),
          ].join(", ")}
        </p>
      )}
    </article>
  );
}
