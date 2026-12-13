import Link from "next/link";

import { RangeeOnglets } from "@/components/EnTeteModule";
import { Ballon } from "@/components/Icones";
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
 *    on y met un ballon pour un match (et son score s'il est joué), une
 *    pastille verte pour un entraînement (D77, violet pour les matchs : D113). Le détail, domicile ou
 *    extérieur compris, est juste en dessous, en liste ;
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
      <div className="panneau panneau-phare px-2.5 pt-3 pb-0">
        <div className="mx-auto w-fit max-w-full capitalize">
      <RangeeOnglets
        marge="mb-3"
        tests={{ rangee: "onglets-mois", actif: "mois-actif", lien: "onglet-mois" }}
        onglets={moisProposes.map((candidat) => ({
          libelle: libelleMoisCourt(candidat),
          href: lienDuMois(candidat),
          actif: candidat === mois,
        }))}
      />
        </div>
        <div className="grid grid-cols-7 gap-1">
          {JOURS_COURTS.map((jour, index) => (
            <div
              key={`${jour}-${index}`}
              className="mb-1 border-b border-texte/10 pb-2 text-center text-sm text-texte/80"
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

        {/* La légende dessinée, au pied de la grille, comme sur la maquette. */}
        <div className="mt-2 border-t border-texte/10 py-3" data-test="legende">
          <p className="flex items-center justify-center gap-4 text-sm text-texte">
            <span className="flex items-center gap-2">
              <span className="pastille-entrainement" aria-hidden="true" />
              {textes.evenements.legendeEntrainement}
            </span>
            <span className="h-5 w-px bg-texte/20" aria-hidden="true" />
            <span className="flex items-center gap-2">
              <Ballon className="size-5 text-violet" />
              {textes.evenements.legendeMatch}
            </span>
          </p>
          <p className="mt-1 text-center text-xs text-secondaire">
            {textes.evenements.legendeScore}
          </p>
        </div>
      </div>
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
        className={`block text-center text-sm font-semibold ${
          cEstAujourdhui ? "text-fond" : "text-texte"
        }`}
      >
        {formaterNombre(numero)}
      </span>
      <span className="mt-1 flex flex-wrap items-center justify-center gap-0.5">
        {evenements.map((evenement) => (
          <Marque key={evenement.id} evenement={evenement} />
        ))}
      </span>
    </>
  );

  const classes = `min-h-14 rounded-xl px-0.5 py-1.5 ${
    cEstAujourdhui ? "case-aujourdhui" : ""
  }`;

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
      <span className="text-[0.6875rem] text-erreur" data-test="marque-annule">
        {textes.evenements.annuleCourt}
      </span>
    );
  }

  if (evenement.type === "match") {
    const resultat = resultatDuMatch(evenement.scorePour, evenement.scoreContre);
    if (resultat !== null) {
      return (
        <span className="flex flex-col items-center" data-test="marque-score">
          <Ballon className="size-4 text-violet" />
          <span
            className={`text-[0.6875rem] font-semibold tabular-nums ${COULEUR_DU_RESULTAT[resultat]}`}
          >
            {formaterNombre(evenement.scorePour ?? 0)}-
            {formaterNombre(evenement.scoreContre ?? 0)}
          </span>
        </span>
      );
    }
    // Match à venir : un ballon. Domicile ou extérieur est écrit dans la liste
    // du mois, juste en dessous (D77).
    return (
      <span data-test="marque-match" title={textes.evenements.legendeMatch}>
        <Ballon className="size-4 text-violet" />
        <span className="sr-only">{textes.evenements.legendeMatch}</span>
      </span>
    );
  }

  return (
    <span
      className="pastille-entrainement mt-1"
      data-test="marque-seance"
      title={textes.evenements.legendeEntrainement}
    >
      <span className="sr-only">{textes.evenements.legendeEntrainement}</span>
    </span>
  );
}

const COULEUR_DU_RESULTAT: Record<Resultat, string> = {
  victoire: "text-accent",
  nul: "text-incertain",
  defaite: "text-erreur",
};
