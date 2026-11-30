"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";

import {
  abonnerMemoire,
  ecrireMemoire,
  lireMemoire,
  lireMemoireServeur,
  MEMOIRE_DEFAUT,
} from "@/lib/exercices/memoire";
import {
  dureeTotale,
  estAdapte,
  filtrerExercices,
  proposerEntrainement,
  type Filtre,
} from "@/lib/exercices/selection";
import {
  CATEGORIES,
  INTENSITES,
  JOUEURS_REGLAGE,
  type Categorie,
  type Exercice,
} from "@/lib/exercices/types";
import { CATALOGUE_EXERCICES } from "@/textes/exercices";
import { textes } from "@/textes/fr";

import { CarteExercice } from "./CarteExercice";

const T = textes.exercices;

/**
 * L'onglet Exercices (D75), entièrement dans le téléphone : réglage du groupe,
 * entraînement proposé, filtres et liste. Aucun toucher n'attend le réseau —
 * le catalogue est dans le code, le réglage en mémoire locale. Seuls « Créer »
 * et « Supprimer » parlent au serveur.
 */
export function BibliothequeExercices({
  mesExercices,
  tablePrete,
  filtreInitial,
}: {
  mesExercices: readonly Exercice[];
  tablePrete: boolean;
  filtreInitial: Filtre;
}) {
  const memoire = useSyncExternalStore(abonnerMemoire, lireMemoire, lireMemoireServeur);
  const [filtre, setFiltre] = useState<Filtre>(filtreInitial);
  const [toutAfficher, setToutAfficher] = useState(false);
  // L'entraînement proposé se lit d'abord en résumé, pour que les filtres
  // restent en haut de l'écran ; on l'ouvre pour changer un exercice.
  const [proposeOuvert, setProposeOuvert] = useState(false);

  const tous = useMemo(() => [...mesExercices, ...CATALOGUE_EXERCICES], [mesExercices]);
  const parId = useMemo(() => new Map(tous.map((exercice) => [exercice.id, exercice])), [tous]);

  const { joueurs, intensite } = memoire;
  const propose = useMemo(
    () => proposerEntrainement(tous, joueurs, intensite, memoire.choix),
    [tous, joueurs, intensite, memoire.choix]
  );
  const retires = useMemo(() => new Set(memoire.retires), [memoire.retires]);
  // Un exercice ajouté « en plus » que « Changer » ou « Remettre » a ramené dans
  // un temps n'est compté qu'une fois : le temps l'emporte.
  const extras = useMemo(() => {
    const dansUnTemps = new Set(
      propose
        .filter((temps) => !retires.has(temps.temps))
        .flatMap((temps) => (temps.exercice === null ? [] : [temps.exercice.id]))
    );
    return memoire.extras.flatMap((id) =>
      parId.has(id) && !dansUnTemps.has(id) ? [parId.get(id)!] : []
    );
  }, [memoire.extras, parId, propose, retires]);
  const total = dureeTotale([
    ...propose.filter((temps) => !retires.has(temps.temps)).map((temps) => temps.exercice),
    ...extras,
  ]);
  const dansLEntrainement = useMemo(
    () =>
      new Set([
        ...propose
          .filter((temps) => !retires.has(temps.temps))
          .flatMap((temps) => (temps.exercice === null ? [] : [temps.exercice.id])),
        ...memoire.extras,
      ]),
    [propose, retires, memoire.extras]
  );

  const { visibles, masques } = useMemo(
    () => filtrerExercices(tous, { filtre, joueurs, intensite, toutAfficher }),
    [tous, filtre, joueurs, intensite, toutAfficher]
  );

  const changerJoueurs = (ecart: number) =>
    ecrireMemoire((actuelle) => ({
      ...actuelle,
      joueurs: Math.min(
        JOUEURS_REGLAGE.max,
        Math.max(JOUEURS_REGLAGE.min, actuelle.joueurs + ecart)
      ),
    }));
  const basculerTemps = (temps: Categorie) =>
    ecrireMemoire((actuelle) => ({
      ...actuelle,
      retires: actuelle.retires.includes(temps)
        ? actuelle.retires.filter((autre) => autre !== temps)
        : [...actuelle.retires, temps],
    }));

  const puces: { cle: Filtre; libelle: string }[] = [
    { cle: "toutes", libelle: T.toutes },
    ...CATEGORIES.map((categorie) => ({ cle: categorie, libelle: T.categories[categorie] })),
    { cle: "mes", libelle: T.mes },
  ];

  return (
    <div>
      {/* 1. Le groupe du jour */}
      <section
        className="panneau p-4"
        aria-labelledby="titre-reglage"
        data-test="reglage-groupe"
      >
        <h2 id="titre-reglage" className="text-base">
          {T.reglageTitre}
        </h2>
        <p className="mt-1 text-xs text-secondaire">{T.reglageAide}</p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold" id="libelle-joueurs">
            {T.nombreJoueurs}
          </span>
          <div
            className="flex items-center gap-2"
            role="group"
            aria-labelledby="libelle-joueurs"
          >
            <button
              type="button"
              className="bouton-reglage size-11 px-0 text-xl"
              aria-label={T.unDeMoins}
              disabled={joueurs <= JOUEURS_REGLAGE.min}
              onClick={() => changerJoueurs(-1)}
              data-test="joueurs-moins"
            >
              −
            </button>
            <output
              className="w-10 text-center text-2xl font-black tabular-nums text-accent"
              aria-live="polite"
              data-test="nombre-joueurs"
            >
              {joueurs}
            </output>
            <button
              type="button"
              className="bouton-reglage size-11 px-0 text-xl"
              aria-label={T.unDePlus}
              disabled={joueurs >= JOUEURS_REGLAGE.max}
              onClick={() => changerJoueurs(1)}
              data-test="joueurs-plus"
            >
              +
            </button>
          </div>
        </div>

        <p className="mt-4 text-sm font-semibold" id="libelle-intensite">
          {T.intensite}
        </p>
        <div
          className="mt-2 grid grid-cols-3 gap-2"
          role="group"
          aria-labelledby="libelle-intensite"
        >
          {INTENSITES.map((niveau) => (
            <button
              key={niveau}
              type="button"
              className="bouton-reglage"
              aria-pressed={intensite === niveau}
              onClick={() => ecrireMemoire((actuelle) => ({ ...actuelle, intensite: niveau }))}
              data-test={`intensite-${niveau}`}
            >
              {T.intensites[niveau]}
            </button>
          ))}
        </div>
      </section>

      {/* 2. L'entraînement proposé */}
      <section
        className="mt-5"
        aria-labelledby="titre-propose"
        data-test="entrainement-propose"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="titre-propose" className="text-base">
            {T.proposeTitre}
          </h2>
          <p className="shrink-0 text-sm">
            <span className="text-secondaire">{T.dureeTotale} </span>
            <span className="font-black text-accent" data-test="duree-totale">
              {total} {T.minutes}
            </span>
          </p>
        </div>
        <p className="mt-1 text-xs text-secondaire">{T.proposeAide}</p>

        {proposeOuvert ? null : (
          <ol className="panneau mt-3 space-y-2 p-4" data-test="resume-propose">
            {propose
              .filter((temps) => !retires.has(temps.temps))
              .map((temps) => (
                <li
                  key={temps.temps}
                  className="flex items-baseline justify-between gap-3 text-sm"
                >
                  <span className="min-w-0">
                    <span className="text-xs font-semibold text-secondaire">
                      {T.categories[temps.temps]} ·{" "}
                    </span>
                    <span className="text-texte">
                      {temps.exercice?.titre ?? T.aucunPourCeTemps}
                    </span>
                    {temps.intensiteVoisine ? (
                      <span
                        className="text-xs text-incertain"
                        data-test="resume-intensite-voisine"
                      >
                        {" "}
                        · {T.intensiteVoisine}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 font-bold text-accent">
                    {temps.exercice === null ? "" : `${temps.exercice.dureeMin} ${T.minutes}`}
                  </span>
                </li>
              ))}
            {extras.map((exercice) => (
              <li
                key={exercice.id}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <span className="min-w-0">
                  <span className="text-xs font-semibold text-secondaire">{T.enPlus} · </span>
                  <span className="text-texte">{exercice.titre}</span>
                </span>
                <span className="shrink-0 font-bold text-accent">
                  {exercice.dureeMin} {T.minutes}
                </span>
              </li>
            ))}
          </ol>
        )}

        <button
          type="button"
          className="bouton-secondaire mt-3 w-full text-sm"
          aria-expanded={proposeOuvert}
          onClick={() => setProposeOuvert((valeur) => !valeur)}
          data-test="ouvrir-propose"
        >
          {proposeOuvert ? T.reduirePropose : T.voirPropose}
        </button>

        {proposeOuvert ? (
          <>
            <ol className="mt-3 space-y-3">
              {propose.map((temps) => {
                const etiquette = T.categories[temps.temps];
                if (retires.has(temps.temps)) {
                  return (
                    <li
                      key={temps.temps}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-secondaire/30 px-4 py-3"
                      data-test="temps-retire"
                    >
                      <span className="text-sm text-secondaire">
                        {etiquette} · {T.retire}
                      </span>
                      <button
                        type="button"
                        className="bouton-secondaire px-3 py-2 text-sm"
                        onClick={() => basculerTemps(temps.temps)}
                      >
                        {T.remettre}
                      </button>
                    </li>
                  );
                }
                if (temps.exercice === null) {
                  return (
                    <li
                      key={temps.temps}
                      className="panneau p-4 text-sm text-secondaire"
                      data-test="temps-vide"
                    >
                      <span className="font-semibold text-texte">{etiquette}</span> ·{" "}
                      {T.aucunPourCeTemps}
                    </li>
                  );
                }
                return (
                  <li key={temps.temps} data-test="temps-propose" data-temps={temps.temps}>
                    <CarteExercice
                      exercice={temps.exercice}
                      etiquette={
                        temps.intensiteVoisine
                          ? `${etiquette} · ${T.intensiteVoisine}`
                          : etiquette
                      }
                      dataTest="carte-proposee"
                      actions={
                        <>
                          {temps.candidats > 1 ? (
                            <button
                              type="button"
                              className="bouton-secondaire px-3 py-2 text-sm"
                              onClick={() =>
                                ecrireMemoire((actuelle) => ({
                                  ...actuelle,
                                  choix: {
                                    ...actuelle.choix,
                                    [temps.temps]:
                                      ((actuelle.choix[temps.temps] ?? 0) + 1) %
                                      temps.candidats,
                                  },
                                }))
                              }
                              data-test="changer-exercice"
                            >
                              {T.changer}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="bouton-secondaire px-3 py-2 text-sm"
                            onClick={() => basculerTemps(temps.temps)}
                            data-test="retirer-temps"
                          >
                            {T.retirer}
                          </button>
                        </>
                      }
                    />
                  </li>
                );
              })}
            </ol>

            {extras.length === 0 ? null : (
              <div className="mt-4" data-test="exercices-en-plus">
                <h3 className="text-sm font-bold text-secondaire">{T.enPlus}</h3>
                <ul className="mt-2 space-y-3">
                  {extras.map((exercice) => (
                    <li key={exercice.id}>
                      <CarteExercice
                        exercice={exercice}
                        etiquette={T.categories[exercice.categorie]}
                        dataTest="carte-en-plus"
                        actions={
                          <button
                            type="button"
                            className="bouton-secondaire px-3 py-2 text-sm"
                            onClick={() =>
                              ecrireMemoire((actuelle) => ({
                                ...actuelle,
                                extras: actuelle.extras.filter((id) => id !== exercice.id),
                              }))
                            }
                            data-test="retirer-en-plus"
                          >
                            {T.retirer}
                          </button>
                        }
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        ) : null}

        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs text-secondaire">{T.surCeTelephone}</p>
          <button
            type="button"
            className="text-xs font-semibold text-accent underline"
            onClick={() =>
              ecrireMemoire((actuelle) => ({
                ...MEMOIRE_DEFAUT,
                joueurs: actuelle.joueurs,
                intensite: actuelle.intensite,
              }))
            }
            data-test="recommencer"
          >
            {T.recommencer}
          </button>
        </div>
      </section>

      {/* 3. Tous les exercices, filtrés par catégorie */}
      <section className="mt-6" aria-label={T.filtres}>
        {/* Sans la migration 0012, pas de bouton : l'écran dit pourquoi, à sa place. */}
        {tablePrete ? (
          <Link
            href="/entrainement/exercices/nouveau"
            prefetch
            className="bouton-principal mb-4"
            data-test="creer-exercice"
          >
            + {T.creer}
          </Link>
        ) : (
          <p className="message-attention mb-4" data-test="exercices-table-pas-prete">
            {T.tablePasPrete}
          </p>
        )}
        <div
          className="rangee-defilante -mx-4 flex gap-2 overflow-x-auto px-4 pb-2"
          data-test="filtres-exercices"
        >
          {puces.map((puce) => (
            <button
              key={puce.cle}
              type="button"
              className="puce-filtre"
              aria-pressed={filtre === puce.cle}
              onClick={() => setFiltre(puce.cle)}
              data-test={`filtre-${puce.cle}`}
            >
              {puce.libelle}
            </button>
          ))}
        </div>

        {masques > 0 || toutAfficher ? (
          <p
            className="mt-3 flex items-center justify-between gap-3 text-xs text-secondaire"
            data-test="exercices-masques"
          >
            <span>{toutAfficher ? "" : `${T.masquesDebut} ${masques}`}</span>
            <button
              type="button"
              className="shrink-0 font-semibold text-accent underline"
              onClick={() => setToutAfficher((valeur) => !valeur)}
              data-test="tout-afficher"
            >
              {toutAfficher ? T.seulementAdaptes : T.toutAfficher}
            </button>
          </p>
        ) : null}

        {visibles.length === 0 && filtre === "mes" && !tablePrete ? null : visibles.length ===
          0 ? (
          <p className="panneau mt-3 text-sm text-secondaire" data-test="aucun-exercice">
            {filtre === "mes" ? T.aucunMes : T.aucunExercice}
          </p>
        ) : (
          <ul className="mt-3 space-y-3" data-test="liste-exercices">
            {visibles.map((exercice) => (
              <li key={exercice.id}>
                <CarteExercice
                  exercice={exercice}
                  etiquette={T.categories[exercice.categorie]}
                  nonAdapte={!estAdapte(exercice, joueurs, intensite)}
                  actions={
                    dansLEntrainement.has(exercice.id) ? (
                      <span
                        className="py-2 text-sm font-semibold text-accent"
                        data-test="deja-dans-entrainement"
                      >
                        ✓ {T.dejaAjoute}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="bouton-secondaire px-3 py-2 text-sm"
                        onClick={() =>
                          ecrireMemoire((actuelle) => ({
                            ...actuelle,
                            extras: [...actuelle.extras, exercice.id],
                          }))
                        }
                        data-test="ajouter-exercice"
                      >
                        + {T.ajouter}
                      </button>
                    )
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
