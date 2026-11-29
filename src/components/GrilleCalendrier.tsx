import Link from "next/link";

import {
  grilleDuMois,
  JOURS_COURTS,
  libelleMoisCourt,
  resultatDuMatch,
  type Resultat,
} from "@/lib/evenements/grille";
import type { Evenement } from "@/lib/evenements/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

/**
 * Le calendrier en grille mensuelle (E13), repris de la mise en page des
 * captures du 27 novembre.
 *
 * Deux adaptations au téléphone, et elles sont volontaires :
 *
 *  - sur une capture de télévision, chaque case porte le résultat en toutes
 *    lettres. À 375 pixels de large, une case fait moins de cinquante pixels :
 *    on y met le score d'un match (« 3-0 »), et une pastille pour une séance.
 *    Le détail est juste en dessous, en liste ;
 *  - les cases des mois voisins restent VIDES. Une case grisée du mois d'à
 *    côté se touche par erreur une fois sur trois avec le pouce.
 */
export function GrilleCalendrier({
  mois,
  moisProposes,
  evenements,
  aujourdhui,
  lienDuMois,
}: {
  mois: string;
  moisProposes: readonly string[];
  /** Les événements du mois affiché, déjà filtrés par équipe. */
  evenements: readonly Evenement[];
  aujourdhui: string;
  lienDuMois: (mois: string) => string;
}) {
  const semaines = grilleDuMois(mois);

  const parJour = new Map<string, Evenement[]>();
  for (const evenement of evenements) {
    const deja = parJour.get(evenement.date) ?? [];
    deja.push(evenement);
    parJour.set(evenement.date, deja);
  }

  return (
    <section data-test="grille-calendrier">
      <nav
        className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1"
        data-test="onglets-mois"
      >
        {moisProposes.map((candidat) =>
          candidat === mois ? (
            <span
              key={candidat}
              className="shrink-0 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-fond"
              aria-current="page"
              data-test="mois-actif"
            >
              {libelleMoisCourt(candidat)}
            </span>
          ) : (
            <Link
              key={candidat}
              href={lienDuMois(candidat)}
              className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-secondaire"
              data-test="onglet-mois"
            >
              {libelleMoisCourt(candidat)}
            </Link>
          )
        )}
      </nav>

      <div className="rounded-2xl border border-secondaire/20 bg-carte p-2">
        <div className="grid grid-cols-7 gap-1">
          {JOURS_COURTS.map((jour, index) => (
            <div
              key={`${jour}-${index}`}
              className="pb-1 text-center text-xs text-secondaire"
              aria-hidden
            >
              {jour}
            </div>
          ))}

          {semaines.flat().map((jour, index) =>
            jour === null ? (
              <div key={`vide-${index}`} aria-hidden />
            ) : (
              <Case
                key={jour}
                jour={jour}
                evenements={parJour.get(jour) ?? []}
                aujourdhui={aujourdhui}
              />
            )
          )}
        </div>
      </div>

      <p className="mt-2 text-xs text-secondaire" data-test="legende">
        {textes.evenements.legendeGrille}
      </p>
    </section>
  );
}

function Case({
  jour,
  evenements,
  aujourdhui,
}: {
  jour: string;
  evenements: readonly Evenement[];
  aujourdhui: string;
}) {
  const numero = Number(jour.slice(8));
  const cEstAujourdhui = jour === aujourdhui;
  const premier = evenements[0];

  const contenu = (
    <>
      <span
        className={`block text-center text-xs ${
          cEstAujourdhui ? "font-semibold text-accent" : "text-texte"
        }`}
      >
        {formaterNombre(numero)}
      </span>
      <span className="mt-1 flex flex-wrap justify-center gap-0.5">
        {evenements.map((evenement) => (
          <Marque key={evenement.id} evenement={evenement} />
        ))}
      </span>
    </>
  );

  const classes = `min-h-12 rounded-lg px-0.5 py-1 ${
    cEstAujourdhui ? "border border-accent" : "border border-transparent"
  } ${evenements.length > 0 ? "bg-fond" : ""}`;

  if (premier === undefined) {
    return (
      <div className={classes} data-test="case-jour">
        {contenu}
      </div>
    );
  }

  // Une seule chose ce jour-là : on y va directement. Plusieurs : on descend à
  // la liste du mois, qui les montre toutes plutôt que d'en choisir une.
  const href = evenements.length === 1 ? `/evenements/${premier.id}` : "#rendez-vous";

  return (
    <Link href={href} className={classes} data-test="case-jour">
      {contenu}
    </Link>
  );
}

/** La marque d'un événement dans une case : le score, ou une pastille. */
function Marque({ evenement }: { evenement: Evenement }) {
  if (evenement.annuleLe !== null) {
    return (
      <span className="text-[10px] text-erreur" data-test="marque-annule">
        {textes.evenements.annuleCourt}
      </span>
    );
  }

  if (evenement.type === "match") {
    const resultat = resultatDuMatch(evenement.scorePour, evenement.scoreContre);
    if (resultat !== null) {
      return (
        <span
          className={`text-[10px] font-semibold tabular-nums ${couleurDuResultat(resultat)}`}
          data-test="marque-score"
        >
          {formaterNombre(evenement.scorePour ?? 0)}-
          {formaterNombre(evenement.scoreContre ?? 0)}
        </span>
      );
    }
    // Match à venir : on dit au moins où il se joue, c'est ce qui change la
    // préparation. Sans l'information, on ne devine pas.
    return (
      <span className="text-[10px] font-semibold text-accent" data-test="marque-match">
        {evenement.domicile === null
          ? textes.evenements.matchCourt
          : evenement.domicile
            ? textes.evenements.domicileCourt
            : textes.evenements.exterieurCourt}
      </span>
    );
  }

  return (
    <span
      className="mt-1 block size-1.5 rounded-full bg-cyan"
      data-test="marque-seance"
      title={textes.evenements.seance}
    />
  );
}

function couleurDuResultat(resultat: Resultat): string {
  switch (resultat) {
    case "victoire":
      return "text-accent";
    case "nul":
      return "text-incertain";
    case "defaite":
      return "text-erreur";
  }
}
