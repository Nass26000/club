"use client";

import {
  ArrowLeftRight,
  ChartNoAxesColumn,
  Check,
  Clock,
  Plus,
  TrafficCone,
  Users,
  UsersRound,
} from "@/components/Pictos";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";

import { VignetteExercice } from "@/components/Icones";
import { KpiInfo } from "@/components/KpiInfo";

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

import { CarteExercice, joueursDe } from "./CarteExercice";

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
  // Les temps que le coach garde, et les exercices qu'ils portent : calculés une fois.
  const gardes = useMemo(
    () => propose.filter((temps) => !retires.has(temps.temps)),
    [propose, retires]
  );
  const dansUnTemps = useMemo(
    () => gardes.flatMap((temps) => (temps.exercice === null ? [] : [temps.exercice.id])),
    [gardes]
  );
  // Un exercice ajouté « en plus » que « Changer » ou « Remettre » a ramené dans
  // un temps n'est compté qu'une fois : le temps l'emporte.
  const extras = useMemo(
    () =>
      memoire.extras.flatMap((id) =>
        parId.has(id) && !dansUnTemps.includes(id) ? [parId.get(id)!] : []
      ),
    [memoire.extras, parId, dansUnTemps]
  );
  const total = dureeTotale([...gardes.map((temps) => temps.exercice), ...extras]);
  const dansLEntrainement = useMemo(
    () => new Set([...dansUnTemps, ...memoire.extras]),
    [dansUnTemps, memoire.extras]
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
        <div className="flex gap-3">
          <span className="tuile-titre" aria-hidden="true">
            <Users className="size-6" weight="fill" />
          </span>
          <div>
            <h2 id="titre-reglage" className="text-lg leading-tight">
              {T.reglageTitre}
            </h2>
            <p className="mt-1 text-xs text-texte/75">{T.reglageAide}</p>
          </div>
        </div>

        <div className="verre mt-4 flex items-center justify-between gap-2 p-3">
          <span className="flex min-w-0 items-center gap-2 text-sm font-semibold" id="libelle-joueurs">
            <UsersRound className="size-5 shrink-0 max-[379px]:hidden" aria-hidden="true" />
            {T.nombreJoueurs}
          </span>
          <div
            className="flex shrink-0 items-center gap-2 max-[379px]:gap-0.5"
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
              className="w-10 text-center text-2xl font-bold tabular-nums text-accent"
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

        <div className="verre mt-3 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <ChartNoAxesColumn className="size-5" aria-hidden="true" />
            <span id="libelle-intensite">{T.intensite}</span>
            {/* Hors de l'étiquette du groupe : son nom reste « Intensité ». */}
            <KpiInfo id="entrainement.intensite" className="-ml-1.5" />
          </p>
          <div
            className="segments mt-2 grid grid-cols-3 gap-1 verre p-1"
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
        </div>
      </section>

      {/* 2. L'entraînement proposé */}
      <section
        className="panneau mt-5 p-4"
        aria-labelledby="titre-propose"
        data-test="entrainement-propose"
      >
        <div className="flex items-start justify-between gap-3 max-[379px]:flex-wrap">
          <div className="flex min-w-0 items-center gap-3">
            <span className="tuile-titre" aria-hidden="true">
              <TrafficCone className="size-6" weight="fill" />
            </span>
            <h2 id="titre-propose" className="text-lg leading-tight">
              {T.proposeTitre}
            </h2>
          </div>
          <p className="flex shrink-0 flex-col items-end gap-1 text-xs max-[379px]:flex-row max-[379px]:items-center max-[379px]:gap-2">
            <span className="text-texte/80">
              {T.dureeTotale}
              <KpiInfo id="entrainement.dureeTotale" />
            </span>
            <span className="pastille-verte text-sm" data-test="duree-totale">
              {total} {T.minutes}
            </span>
          </p>
        </div>
        <p className="mt-2 text-xs text-texte/75">{T.proposeAide}</p>

        {proposeOuvert ? null : (
          <ol className="mt-3 space-y-2" data-test="resume-propose">
            {gardes.map((temps) => (
              <li key={temps.temps} className="verre flex items-center gap-3 p-2">
                <VignetteExercice categorie={temps.temps} className="h-14 w-20" />
                <span className="min-w-0 flex-1">
                  <span className="pastille">{T.categories[temps.temps]}</span>
                  <span className="mt-1 block text-sm font-bold leading-snug text-texte">
                    {temps.exercice?.titre ?? T.aucunPourCeTemps}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-texte/80">
                    {temps.exercice === null ? null : (
                      <>
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5" aria-hidden="true" />
                          <span className="font-bold text-accent">
                            {temps.exercice.dureeMin} {T.minutes}
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          <UsersRound className="size-3.5" aria-hidden="true" />
                          {joueursDe(temps.exercice)}
                        </span>
                      </>
                    )}
                    {temps.intensiteVoisine ? (
                      <span className="text-incertain" data-test="resume-intensite-voisine">
                        {T.intensiteVoisine}
                      </span>
                    ) : null}
                  </span>
                </span>
              </li>
            ))}
            {extras.map((exercice) => (
              <li key={exercice.id} className="verre flex items-center gap-3 p-2">
                <VignetteExercice categorie={exercice.categorie} className="h-14 w-20" />
                <span className="min-w-0 flex-1">
                  <span className="pastille">{T.enPlus}</span>
                  <span className="mt-1 block text-sm font-bold leading-snug text-texte">
                    {exercice.titre}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1 text-xs">
                    <Clock className="size-3.5 text-texte/80" aria-hidden="true" />
                    <span className="font-bold text-accent">
                      {exercice.dureeMin} {T.minutes}
                    </span>
                  </span>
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
          <ArrowLeftRight className="size-4" aria-hidden="true" />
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
            <Plus className="size-5" aria-hidden="true" />
            {T.creer}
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
          <p className="panneau etat-vide mt-3" data-test="aucun-exercice">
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
                        className="flex items-center gap-1.5 py-2 text-sm font-semibold text-accent"
                        data-test="deja-dans-entrainement"
                      >
                        <Check className="size-4" aria-hidden="true" />
                        {T.dejaAjoute}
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
