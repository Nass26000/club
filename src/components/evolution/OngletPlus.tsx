import {
  Bot,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  Circle,
  Clock,
  Crosshair,
  Dumbbell,
  Flame,
  Gift,
  ListChecks,
  Lock,
  Map as IconeCarte,
  Star,
  Target,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { VignetteExercice } from "@/components/Icones";
import { TitrePanneau } from "@/components/TitrePanneau";
import { forcesEtAxes } from "@/lib/evolution/calculs";
import type { ConseilMaquette, EspaceJoueur, MaquetteHorsV1 } from "@/lib/evolution/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

import { OngletStatistiques } from "./OngletStatistiques";
import { libelleRang } from "./Reperes";
import { TerrainPostes } from "./TerrainPostes";

export const RUBRIQUES = ["defis", "conseils", "recommandations", "statistiques"] as const;
export type Rubrique = (typeof RUBRIQUES)[number];

const ICONES: Record<Rubrique, LucideIcon> = {
  defis: Trophy,
  conseils: Bot,
  recommandations: Target,
  statistiques: ChartNoAxesColumnIncreasing,
};

/** Les couleurs des défis spéciaux, prises dans la charte (ni violet ni magenta). */
const COULEURS_DEFI = {
  incertain: "border-incertain/60 text-incertain",
  cyan: "border-cyan/60 text-cyan",
  accent: "border-accent/60 text-accent",
} as const;

/**
 * Onglet « Plus » de la MAQUETTE (D78). Défis, conseils et recommandations
 * sont hors V1 (`docs/PRD.md` §5) : ils ne vivent qu'ici, avec des données
 * fictives et une pastille « Maquette ». Les statistiques, elles, existent
 * aussi dans la vraie page.
 */
export function OngletPlus({
  espace,
  maquette,
  rubrique,
  base,
}: {
  espace: EspaceJoueur;
  maquette: MaquetteHorsV1;
  rubrique: Rubrique;
  base: string;
}) {
  return (
    <div className="space-y-4">
      <nav className="grid grid-cols-2 gap-2" data-test="rubriques-plus">
        {RUBRIQUES.map((cle) => {
          const Icone = ICONES[cle];
          const contenu = (
            <>
              <Icone className="size-4" aria-hidden="true" />
              {textes.evolution.rubriques[cle]}
            </>
          );
          return cle === rubrique ? (
            <span
              key={cle}
              className="onglet-module onglet-module-actif justify-center py-2.5 text-sm"
              aria-current="page"
              data-test={`rubrique-${cle}`}
            >
              {contenu}
            </span>
          ) : (
            <Link
              key={cle}
              href={`${base}?onglet=plus&rubrique=${cle}`}
              className="onglet-module justify-center py-2.5 text-sm"
              data-test={`rubrique-${cle}`}
            >
              {contenu}
            </Link>
          );
        })}
      </nav>

      {rubrique === "statistiques" ? (
        <OngletStatistiques stats={espace.stats} />
      ) : (
        <p className="message-attention text-xs" data-test="avertissement-maquette">
          {textes.evolution.maquetteAide}
        </p>
      )}
      {rubrique === "defis" ? <Defis maquette={maquette} /> : null}
      {rubrique === "conseils" ? <Conseils espace={espace} maquette={maquette} /> : null}
      {rubrique === "recommandations" ? (
        <section className="panneau" data-test="recommandations">
          <div className="flex items-start justify-between gap-2">
            <TitrePanneau icone={Target}>{textes.evolution.recommandationsTitre}</TitrePanneau>
            <PastilleMaquette />
          </div>
          <p className="mt-1 text-xs text-secondaire">{textes.evolution.recommandationsAide}</p>
          <ul className="mt-3 space-y-2">
            {maquette.recommandations.map((conseil) => (
              <CarteConseil key={conseil.titre} conseil={conseil} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function PastilleMaquette() {
  return (
    <span className="pastille shrink-0" data-test="pastille-maquette">
      {textes.evolution.pastilleMaquette}
    </span>
  );
}

function Barre({ fait, objectif }: { fait: number; objectif: number }) {
  const part = objectif <= 0 ? 0 : Math.min(1, fait / objectif);
  return (
    <span className="block h-2 w-full overflow-hidden rounded-full bg-texte/15" aria-hidden="true">
      <span
        className="block h-full rounded-full bg-accent shadow-[0_0_8px] shadow-accent/60"
        style={{ width: `${Math.round(part * 100)}%` }}
      />
    </span>
  );
}

function Defis({ maquette }: { maquette: MaquetteHorsV1 }) {
  const { defiDuMoment: defi, quetesSemaine } = maquette;
  const faites = quetesSemaine.filter((quete) => quete.fait >= quete.objectif).length;

  return (
    <>
      <section className="panneau" data-test="defis">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <TitrePanneau icone={Trophy}>{textes.evolution.defisTitre}</TitrePanneau>
            <PastilleMaquette />
            <p className="mt-1 text-xs text-texte/80 italic">{textes.evolution.defisSousTitre}</p>
          </div>
          <span className="pastille-verte shrink-0 gap-1.5" data-test="total-points">
            <Star className="size-4" aria-hidden="true" />
            {formaterNombre(maquette.points)} {textes.evolution.points}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <p className="flex items-center gap-2 font-semibold text-texte">
            <Flame className="size-5 text-incertain" aria-hidden="true" />
            {textes.evolution.defiDuMoment}
          </p>
          <span className="rounded-lg border border-incertain/60 px-2 py-0.5 text-xs font-semibold text-incertain">
            {formaterNombre(defi.joursRestants)} {textes.evolution.joursRestants}
          </span>
        </div>
        <div className="verre mt-2 grid grid-cols-[auto_1fr] gap-3 p-3" data-test="defi-du-moment">
          <VignetteExercice categorie="physique" className="h-16 w-24" />
          <div className="min-w-0">
            <p className="font-semibold text-texte">{defi.titre}</p>
            <p className="text-xs text-texte/80">{defi.detail}</p>
            <div className="mt-2 flex items-center gap-2">
              <Barre fait={defi.fait} objectif={defi.objectif} />
              <span className="shrink-0 text-xs tabular-nums text-texte">
                {formaterNombre(defi.fait)} / {formaterNombre(defi.objectif)}
              </span>
            </div>
            <p className="mt-1 text-xs font-bold text-accent">
              +{formaterNombre(defi.points)} {textes.evolution.points}
            </p>
          </div>
        </div>
      </section>

      <section className="panneau" data-test="quetes">
        <div className="flex items-center justify-between gap-2">
          <TitrePanneau icone={ListChecks}>{textes.evolution.quetesTitre}</TitrePanneau>
          <span className="shrink-0 text-xs text-texte/80">
            {formaterNombre(faites)} / {formaterNombre(quetesSemaine.length)}{" "}
            {textes.evolution.completees}
          </span>
        </div>
        <ul className="mt-3 space-y-2">
          {quetesSemaine.map((quete) => {
            const finie = quete.fait >= quete.objectif;
            return (
              <li key={quete.titre} className="flex items-center gap-3 border-t border-texte/10 pt-2" data-test="quete">
                {finie ? (
                  <CircleCheck className="size-5 shrink-0 text-accent" aria-hidden="true" />
                ) : (
                  <Circle className="size-5 shrink-0 text-texte/50" aria-hidden="true" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-texte">{quete.titre}</span>
                  <span className="block text-xs text-secondaire">{quete.detail}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm font-bold text-accent">
                    +{formaterNombre(quete.points)} {textes.evolution.points}
                  </span>
                  <span className="block text-xs text-texte/75">
                    {finie
                      ? textes.evolution.termine
                      : `${formaterNombre(quete.fait)} / ${formaterNombre(quete.objectif)}`}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panneau" data-test="defis-speciaux">
        <TitrePanneau icone={Star}>{textes.evolution.defisSpeciauxTitre}</TitrePanneau>
        <ul className="mt-3 grid grid-cols-1 gap-2">
          {maquette.defisSpeciaux.map((special) => (
            <li
              key={special.titre}
              className={`verre border p-3 ${COULEURS_DEFI[special.couleur]}`}
              data-test="defi-special"
            >
              <p className="font-semibold">{special.titre}</p>
              <p className="text-xs text-texte/85">{special.detail}</p>
              <p className="mt-1 text-sm font-bold">
                +{formaterNombre(special.points)} {textes.evolution.points}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="panneau" data-test="recompenses">
        <TitrePanneau icone={Gift}>{textes.evolution.recompensesTitre}</TitrePanneau>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {maquette.recompenses.map((recompense) => (
            <li
              key={recompense.titre}
              className={`verre p-3 text-center ${recompense.obtenue ? "border-accent/50" : "opacity-75"}`}
              data-test="recompense"
            >
              {recompense.obtenue ? (
                <CircleCheck className="mx-auto size-6 text-accent" aria-hidden="true" />
              ) : (
                <Lock className="mx-auto size-6 text-texte/60" aria-hidden="true" />
              )}
              <p className="mt-1 text-sm font-semibold text-texte">{recompense.titre}</p>
              <p className="text-xs text-accent">
                {recompense.obtenue ? textes.evolution.obtenue : textes.evolution.aDebloquer} ·{" "}
                {formaterNombre(recompense.points)} {textes.evolution.points}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function Conseils({ espace, maquette }: { espace: EspaceJoueur; maquette: MaquetteHorsV1 }) {
  const { forces, axes } = forcesEtAxes(espace.tests);
  const incertains = espace.tests.filter((test) => test.progression === "incertain");
  const priorite = axes[0] ?? null;
  const exercice = maquette.recommandations[0] ?? null;

  return (
    <>
      <section className="panneau" data-test="assistant">
        <div className="flex items-start gap-3">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-accent/50 bg-accent/10 text-accent shadow-[0_0_18px] shadow-accent/30">
            <Bot className="size-8" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-titre text-xl font-black italic text-texte">
                {textes.evolution.assistantTitre}
              </p>
              <PastilleMaquette />
            </div>
            <p className="mt-1 text-xs text-texte/80">{textes.evolution.assistantAide}</p>
          </div>
        </div>
      </section>

      <section className="panneau" data-test="analyse">
        <TitrePanneau icone={Crosshair}>{textes.evolution.analyseTitre}</TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{textes.evolution.analyseAide}</p>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex gap-2">
            <dt className="shrink-0 font-semibold text-accent">{textes.evolution.forcesTitre} :</dt>
            <dd className="text-texte">
              {forces.length === 0
                ? textes.evolution.aucunRepere
                : forces.map((repere) => repere.test.nom).join(", ")}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="shrink-0 font-semibold text-incertain">
              {textes.evolution.aConsolider} :
            </dt>
            <dd className="text-texte">
              {incertains.length === 0
                ? textes.evolution.aucunRepere
                : incertains.map((test) => test.nom).join(", ")}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="shrink-0 font-semibold text-erreur">{textes.evolution.priorite} :</dt>
            <dd className="text-texte">
              {priorite === null
                ? textes.evolution.aucunRepere
                : `${priorite.test.nom}${
                    priorite.raison === "recul" || priorite.test.rang === null
                      ? ` (${textes.evolution.raisonRecul})`
                      : ` (${libelleRang(priorite.test.rang)})`
                  }`}
            </dd>
          </div>
        </dl>
      </section>

      <section className="panneau" data-test="conseils">
        <TitrePanneau icone={Target}>{textes.evolution.conseilsTitre}</TitrePanneau>
        <ul className="mt-3 space-y-2">
          {maquette.conseils.map((conseil) => (
            <CarteConseil key={conseil.titre} conseil={conseil} />
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <section className="panneau p-3" data-test="focus-tactique">
          <TitrePanneau icone={IconeCarte} className="gap-2 text-sm">{textes.evolution.focusTactique}</TitrePanneau>
          <div className="mx-auto mt-2 max-w-28">
            <TerrainPostes postes={espace.identite.postes} />
          </div>
          <p className="mt-2 text-xs text-texte/85">{maquette.focusTactique}</p>
        </section>
        {exercice === null ? null : (
          <section className="panneau p-3" data-test="exercice-conseille">
            <TitrePanneau icone={Dumbbell} className="gap-2 text-sm">{textes.evolution.exerciceConseille}</TitrePanneau>
            <VignetteExercice categorie={exercice.categorie} className="mt-2 h-20 w-full" />
            <p className="mt-2 text-sm font-semibold text-texte">{exercice.titre}</p>
            {exercice.dureeMin === null ? null : (
              <p className="mt-1 flex items-center gap-1 text-xs text-secondaire">
                <Clock className="size-3.5" aria-hidden="true" />
                {formaterNombre(exercice.dureeMin)} {textes.evolution.minutesCourt}
              </p>
            )}
          </section>
        )}
      </div>
    </>
  );
}

function CarteConseil({ conseil }: { conseil: ConseilMaquette }) {
  return (
    <li className="verre grid grid-cols-[auto_1fr] gap-3 p-3" data-test="conseil">
      <VignetteExercice categorie={conseil.categorie} className="h-14 w-20" />
      <span className="min-w-0">
        <span className="block font-semibold text-texte">{conseil.titre}</span>
        <span className="block text-xs text-texte/80">{conseil.detail}</span>
        <span className="mt-1 flex flex-wrap items-center gap-2 text-xs">
          <span className="pastille">
            {textes.evolution.testVise} {conseil.testVise}
          </span>
          {conseil.dureeMin === null ? null : (
            <span className="inline-flex items-center gap-1 text-secondaire">
              <Clock className="size-3.5" aria-hidden="true" />
              {formaterNombre(conseil.dureeMin)} {textes.evolution.minutesCourt}
            </span>
          )}
        </span>
      </span>
    </li>
  );
}
