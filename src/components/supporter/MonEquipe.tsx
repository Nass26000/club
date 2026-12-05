import { ChoixEquipe } from "@/components/supporter/ChoixEquipe";
import type { EquipeConnue } from "@/lib/football/equipe";
import {
  issuePour,
  jourEtHeure,
  matchsDeLEquipe,
  type MatchCourt,
} from "@/lib/football/lecture";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

const T = textes.football;

/**
 * « Mon équipe » (D94) : le dernier match et le prochain de l'équipe choisie,
 * sur un tableau d'affichage. Un rectangle de verre coupé en deux par une
 * diagonale verte ; le score (à gauche) et l'heure (à droite) dans un hexagone.
 * Aucun logo. L'équipe choisie est écrite en vert.
 */

function NomEquipe({ nom, nous }: { nom: string; nous: boolean }) {
  return (
    <span className={`block truncate text-sm ${nous ? "font-bold text-accent" : "text-texte"}`}>
      {nom}
    </span>
  );
}

function Moitie({
  titre,
  match,
  equipeId,
  test,
}: {
  titre: string;
  match: MatchCourt | null;
  equipeId: number;
  test: string;
}) {
  if (match === null) {
    return (
      <section className="moitie-tableau" data-test={test}>
        <h4 className="titre-moitie">{titre}</h4>
        <p className="mt-3 text-xs text-secondaire">{T.pasDeMatchEquipe}</p>
      </section>
    );
  }
  const { jour, heure } = jourEtHeure(match.debut);
  const avecScore = match.butsDomicile !== null && match.butsExterieur !== null;
  const issue = issuePour(match, equipeId);
  return (
    <section className="moitie-tableau" data-test={test}>
      <h4 className="titre-moitie">{titre}</h4>
      <p className="mt-0.5 truncate text-[11px] text-secondaire">
        {T.competitions[match.championnat]}
      </p>
      <div className="mt-2 flex flex-col items-center gap-1.5 text-center">
        <NomEquipe nom={match.domicile} nous={match.domicileId === equipeId} />
        <span
          className={`hexagone ${avecScore ? "hexagone-plein" : "hexagone-vide"}`}
          data-test="hexagone"
        >
          {avecScore
            ? `${formaterNombre(match.butsDomicile ?? 0)} – ${formaterNombre(match.butsExterieur ?? 0)}`
            : heure}
        </span>
        <NomEquipe nom={match.exterieur} nous={match.exterieurId === equipeId} />
      </div>
      <p className="mt-2 text-center text-[11px] text-secondaire">
        {match.etat === "en_cours" ? (
          <span className="font-semibold text-accent">{T.enCours}</span>
        ) : issue === null ? (
          jour
        ) : (
          <>
            <span className="font-semibold text-texte" data-test="issue">
              {T.issues[issue]}
            </span>
            {` · ${jour}`}
          </>
        )}
      </p>
    </section>
  );
}

export function MonEquipe({
  equipe,
  equipes,
  matchs,
  choix = null,
  classementsComplets = true,
}: {
  equipe: EquipeConnue | null;
  equipes: readonly EquipeConnue[];
  matchs: readonly MatchCourt[] | null;
  /** L'identifiant retenu par le téléphone, même si son équipe n'est pas retrouvée. */
  choix?: number | null;
  /** Les 5 classements ont-ils répondu ? Sinon, une équipe choisie peut manquer. */
  classementsComplets?: boolean;
}) {
  // Une équipe choisie, mais pas retrouvée parce qu'un classement manque : on le
  // dit (« indisponible »), on ne fait pas croire que le choix est perdu.
  if (equipe === null && choix !== null && !classementsComplets) {
    return (
      <article className="verre space-y-1 p-3" data-test="mon-equipe-indisponible">
        <h3 className="font-semibold text-texte">{T.monEquipe}</h3>
        <p className="text-sm text-secondaire">{T.equipeIndisponible}</p>
      </article>
    );
  }
  if (equipes.length === 0) return null;
  if (equipe === null) {
    return (
      <article className="verre space-y-3 p-3" data-test="mon-equipe-vide">
        <h3 className="font-semibold text-texte">{T.monEquipe}</h3>
        <p className="text-xs text-secondaire">{T.choisisTonEquipe}</p>
        <ChoixEquipe equipes={equipes} choix={null} />
      </article>
    );
  }
  const { dernier, prochain } =
    matchs === null ? { dernier: null, prochain: null } : matchsDeLEquipe(matchs, equipe.id);
  return (
    <article className="tableau-affichage" data-test="mon-equipe">
      <h3 className="flex items-baseline justify-between gap-2 px-3 pt-3">
        <span className="min-w-0 truncate font-semibold text-accent" data-test="nom-mon-equipe">
          {equipe.nom}
        </span>
        <span className="shrink-0 text-[11px] text-secondaire">
          {T.monEquipe} · {T.competitions[equipe.championnat]}
        </span>
      </h3>
      {matchs === null ? (
        <p className="px-3 py-4 text-sm text-secondaire" data-test="mon-equipe-indisponible">
          {T.equipeIndisponible}
        </p>
      ) : (
        <div className="tableau-moities">
          <Moitie titre={T.dernierMatch} match={dernier} equipeId={equipe.id} test="dernier-match" />
          <Moitie titre={T.prochainMatch} match={prochain} equipeId={equipe.id} test="prochain-match" />
        </div>
      )}
      {/* La clé change avec l'équipe : après un choix, le menu se referme. */}
      <details key={equipe.id} className="border-t border-white/5 px-3 pb-3">
        <summary className="menu-deroulant" data-test="changer-equipe">
          {T.changerEquipe}
        </summary>
        <ChoixEquipe equipes={equipes} choix={equipe.id} />
      </details>
    </article>
  );
}
