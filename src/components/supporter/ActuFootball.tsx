import type { ReactNode } from "react";

import { CalendarClock, ExternalLink, ListOrdered, Newspaper } from "@/components/Pictos";
import { TitrePanneau } from "@/components/TitrePanneau";
import {
  ADRESSE_EUROPA_LEAGUE,
  VISIBLES,
  type CodeChampionnat,
} from "@/lib/football/competitions";
import type { ClassementCompetition } from "@/lib/football/donnees";
import {
  formaterCoupDEnvoi,
  jourEtHeure,
  type Article,
  type Journee,
  type Journees,
  type LigneTable,
  type MatchCourt,
} from "@/lib/football/lecture";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

const T = textes.football;

/**
 * Actu football (D93), en trois parties : À la une (flux officiel de
 * L'Équipe), Classements et Résultats et prochains matchs (football-data.org).
 * Aucun logo d'équipe ni de compétition (charte), même si le service en donne.
 * Une source muette n'efface que sa partie : « momentanément indisponible ».
 */

function Indisponible({ test }: { test: string }) {
  return (
    <p className="text-sm text-secondaire" data-test={test}>
      {T.indisponible}
    </p>
  );
}

function Source({ texte }: { texte: string }) {
  return <p className="mt-3 text-[11px] text-secondaire">{texte}</p>;
}

// ---------------------------------------------------------------------------
// À la une : 3 articles, la photo affichée depuis le serveur de L'Équipe
// ---------------------------------------------------------------------------

function CarteArticle({ article, grande }: { article: Article; grande: boolean }) {
  return (
    <a
      href={article.lien}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${article.titre} · ${T.lireSurLequipe}`}
      className={`carte-article ${grande ? "col-span-2" : ""}`}
      data-test="article-lequipe"
    >
      {article.photo === null ? (
        <span className="carte-article-sans-photo" aria-hidden="true">
          <Newspaper className="size-8" weight="fill" />
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- la photo reste chez L'Équipe : pas de copie sur notre serveur (next/image en ferait une)
        <img
          src={article.photo}
          alt=""
          width={828}
          height={552}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="aspect-[3/2] w-full object-cover"
        />
      )}
      <span className="block p-3">
        <span
          className={`block font-semibold leading-snug text-texte ${grande ? "line-clamp-3 text-base" : "line-clamp-3 text-sm"}`}
        >
          {article.titre}
        </span>
        {article.publieLe === null ? null : (
          <span className="mt-1 block text-[11px] text-secondaire">
            {formaterCoupDEnvoi(article.publieLe)}
          </span>
        )}
      </span>
    </a>
  );
}

export function ALaUne({ articles }: { articles: Article[] | null }) {
  return (
    <section className="panneau" aria-labelledby="titre-a-la-une" data-test="a-la-une">
      <TitrePanneau icone={Newspaper} className="mb-3" id="titre-a-la-une">
        {T.alaUne}
      </TitrePanneau>
      {articles === null ? (
        <Indisponible test="a-la-une-indisponible" />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {articles.map((article, rang) => (
            <CarteArticle key={article.lien} article={article} grande={rang === 0} />
          ))}
        </div>
      )}
      <Source texte={T.sourceLequipe} />
    </section>
  );
}

// ---------------------------------------------------------------------------
// Classements : les 3 premiers, le reste dans un menu déroulant
// ---------------------------------------------------------------------------

function LignesTable({ lignes }: { lignes: LigneTable[] }) {
  return (
    <>
      {lignes.map((ligne) => (
        <tr key={`${ligne.place}-${ligne.equipe}`} className="text-texte/90" data-test="ligne-ligue">
          <td className="w-8 py-1.5 tabular-nums text-secondaire">{formaterNombre(ligne.place)}</td>
          <td className="max-w-0 truncate py-1.5 pr-2">{ligne.equipe}</td>
          <td className="w-8 py-1.5 text-right tabular-nums text-secondaire">
            {formaterNombre(ligne.joues)}
          </td>
          <td className="w-10 py-1.5 text-right font-bold tabular-nums text-accent">
            {formaterNombre(ligne.points)}
          </td>
        </tr>
      ))}
    </>
  );
}

function Tableau({ lignes, entete }: { lignes: LigneTable[]; entete: boolean }) {
  const C = T.colonnes;
  return (
    <table className="w-full table-fixed text-sm">
      {entete ? (
        <thead>
          <tr className="text-[11px] text-secondaire">
            <th scope="col" className="w-8 pb-1 text-left font-medium">
              <abbr title={C.place.long} className="no-underline">
                {C.place.court}
              </abbr>
            </th>
            <th scope="col" className="pb-1 text-left font-medium">
              {C.equipe}
            </th>
            <th scope="col" className="w-8 pb-1 text-right font-medium">
              <abbr title={C.joues.long} className="no-underline">
                {C.joues.court}
              </abbr>
            </th>
            <th scope="col" className="w-10 pb-1 text-right font-medium">
              <abbr title={C.points.long} className="no-underline">
                {C.points.court}
              </abbr>
            </th>
          </tr>
        </thead>
      ) : null}
      <tbody>
        <LignesTable lignes={lignes} />
      </tbody>
    </table>
  );
}

function CarteClassement({ classement }: { classement: ClassementCompetition }) {
  const { code, lignes } = classement;
  return (
    <article className="verre p-3" data-test={`classement-${code}`}>
      <h3 className="mb-2 flex items-baseline justify-between gap-2">
        <span className="font-semibold text-texte">{T.competitions[code]}</span>
        <span className="text-[11px] text-secondaire">{T.pays[code]}</span>
      </h3>
      {lignes === null ? (
        <Indisponible test="classement-indisponible" />
      ) : (
        <>
          <Tableau lignes={lignes.slice(0, VISIBLES)} entete />
          {lignes.length > VISIBLES ? (
            <details className="group mt-1">
              <summary className="menu-deroulant" data-test="voir-tout-classement">
                {T.voirToutClassement}
              </summary>
              <Tableau lignes={lignes.slice(VISIBLES)} entete={false} />
            </details>
          ) : null}
        </>
      )}
    </article>
  );
}

export function Classements({ classements }: { classements: ClassementCompetition[] }) {
  return (
    <section className="panneau" aria-labelledby="titre-classements" data-test="classements">
      <TitrePanneau icone={ListOrdered} className="mb-3" id="titre-classements">
        {T.classements}
      </TitrePanneau>
      <div className="space-y-3">
        {classements.map((classement) => (
          <CarteClassement key={classement.code} classement={classement} />
        ))}
        <a
          href={ADRESSE_EUROPA_LEAGUE}
          target="_blank"
          rel="noopener noreferrer"
          className="verre flex items-center justify-between gap-3 p-3"
          data-test="lien-europa-league"
        >
          <span className="min-w-0">
            <span className="block font-semibold text-texte">{T.europaLeague}</span>
            <span className="block text-xs text-secondaire">{T.europaLien}</span>
          </span>
          <ExternalLink className="size-5 shrink-0 text-accent" aria-label={textes.supporter.ouvrirSite} />
        </a>
      </div>
      <Source texte={T.sourceDonnees} />
    </section>
  );
}

// ---------------------------------------------------------------------------
// Résultats et prochains matchs : un rectangle par championnat
// ---------------------------------------------------------------------------

function LigneMatch({ match }: { match: MatchCourt }) {
  const { jour, heure } = jourEtHeure(match.debut);
  const score =
    match.butsDomicile === null || match.butsExterieur === null
      ? null
      : `${formaterNombre(match.butsDomicile)} – ${formaterNombre(match.butsExterieur)}`;
  return (
    <li className="py-1.5" data-test="match-ligue">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
        <span className="truncate text-right text-texte">{match.domicile}</span>
        <span
          className={`min-w-12 text-center tabular-nums ${score === null ? "text-xs text-secondaire" : "font-bold text-texte"}`}
        >
          {score ?? heure}
        </span>
        <span className="truncate text-texte">{match.exterieur}</span>
      </div>
      <p className="text-center text-[11px] text-secondaire">
        {match.etat === "en_cours" ? (
          <span className="font-semibold text-accent">{T.enCours}</span>
        ) : (
          jour
        )}
      </p>
    </li>
  );
}

function BlocJournee({ journee, titre, test }: { journee: Journee; titre: string; test: string }) {
  const visibles = journee.matchs.slice(0, VISIBLES);
  const reste = journee.matchs.slice(VISIBLES);
  return (
    <div data-test={test}>
      <h4 className="text-xs font-semibold text-accent">{titre}</h4>
      <ul className="divide-y divide-white/5">
        {visibles.map((match) => (
          <LigneMatch key={match.id} match={match} />
        ))}
      </ul>
      {reste.length === 0 ? null : (
        <details className="group">
          <summary className="menu-deroulant" data-test="voir-tous-matchs">
            {T.voirTousMatchs(journee.matchs.length)}
          </summary>
          <ul className="divide-y divide-white/5">
            {reste.map((match) => (
              <LigneMatch key={match.id} match={match} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function RectangleChampionnat({ journees }: { journees: Journees }) {
  const code: CodeChampionnat = journees.championnat;
  const { derniere, prochaine } = journees;
  return (
    <article className="verre space-y-3 p-3" data-test={`journees-${code}`}>
      <h3 className="flex items-baseline justify-between gap-2">
        <span className="font-semibold text-texte">{T.competitions[code]}</span>
        <span className="text-[11px] text-secondaire">{T.pays[code]}</span>
      </h3>
      {derniere === null && prochaine === null ? (
        <p className="text-sm text-secondaire">{T.aucunMatch}</p>
      ) : null}
      {derniere === null ? null : (
        <BlocJournee journee={derniere} titre={T.derniereJournee(derniere.numero)} test="derniere-journee" />
      )}
      {prochaine === null ? null : (
        <BlocJournee
          journee={prochaine}
          titre={
            prochaine.matchs.some((m) => m.etat !== "a_venir")
              ? T.journeeEnCours(prochaine.numero)
              : T.prochaineJournee(prochaine.numero)
          }
          test="prochaine-journee"
        />
      )}
    </article>
  );
}

export function JourneesChampionnats({
  journees,
  enTete = null,
}: {
  journees: Journees[] | null;
  /** « Mon équipe » (D94), au-dessus des 5 championnats. */
  enTete?: ReactNode;
}) {
  return (
    <section className="panneau" aria-labelledby="titre-journees" data-test="journees">
      <TitrePanneau icone={CalendarClock} className="mb-3" id="titre-journees">
        {T.journees}
      </TitrePanneau>
      {enTete === null ? null : <div className="mb-3">{enTete}</div>}
      {journees === null ? (
        <Indisponible test="journees-indisponible" />
      ) : (
        <div className="space-y-3">
          {journees.map((j) => (
            <RectangleChampionnat key={j.championnat} journees={j} />
          ))}
        </div>
      )}
      <Source texte={T.sourceDonnees} />
    </section>
  );
}
