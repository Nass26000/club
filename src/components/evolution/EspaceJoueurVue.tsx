import { OngletVisible } from "@/components/OngletVisible";
import {
  ChartColumn,
  ChartNoAxesColumnIncreasing,
  Dumbbell,
  Ellipsis,
  TrendingUp,
  UserRound,
  Users,
  type Icone,
} from "@/components/Pictos";
import Link from "next/link";

import { Portrait } from "@/components/PortraitJoueur";
import { accorder, formaterDate, libellePostes } from "@/lib/affichage";
import { bilanDesTests } from "@/lib/evolution/calculs";
import type { EspaceJoueur } from "@/lib/evolution/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

import { OngletEntrainement } from "./OngletEntrainement";
import { OngletEvaluations } from "./OngletEvaluations";
import { OngletPlus, type Rubrique } from "./OngletPlus";
import { OngletProfil } from "./OngletProfil";
import { OngletProgression } from "./OngletProgression";
import { OngletStatistiques } from "./OngletStatistiques";

export const ONGLETS_EVOLUTION = [
  "profil",
  "evaluations",
  "progression",
  "entrainement",
  "statistiques",
  "plus",
] as const;
export type OngletEvolution = (typeof ONGLETS_EVOLUTION)[number];

const ICONES: Record<OngletEvolution, Icone> = {
  profil: UserRound,
  evaluations: ChartColumn,
  progression: TrendingUp,
  entrainement: Dumbbell,
  statistiques: ChartNoAxesColumnIncreasing,
  plus: Ellipsis,
};

/**
 * Les onglets de la page : la vraie a « Statistiques » en cinquième ; la
 * maquette a « Plus », qui regroupe les statistiques et ce qui est hors V1.
 */
export function ongletsDe(espace: EspaceJoueur): OngletEvolution[] {
  return [
    "profil",
    "evaluations",
    "progression",
    "entrainement",
    espace.maquette === null ? "statistiques" : "plus",
  ];
}

/**
 * L'espace « XI Évolution » (D78), le même pour la vraie page et la maquette.
 * Tout est rendu par le serveur ; les onglets sont des liens (`?onglet=`).
 */
export function EspaceJoueurVue({
  espace,
  onglet,
  rubrique,
  testChoisi,
  base,
  programmeHref,
}: {
  espace: EspaceJoueur;
  onglet: OngletEvolution;
  rubrique: Rubrique;
  testChoisi: string | undefined;
  /** `/evolution` ou `/demo/evolution` : les onglets restent sur la même page. */
  base: string;
  /** Le programme complet des entraînements, ou `null` dans la maquette. */
  programmeHref: string | null;
}) {
  const onglets = ongletsDe(espace);
  const actif = onglets.includes(onglet) ? onglet : "profil";

  return (
    <div data-test="espace-joueur">
      <CarteIdentite espace={espace} />

      <nav
        className="panneau mt-4 flex gap-0.5 overflow-x-auto p-1 [scrollbar-width:none]"
        aria-label={textes.evolution.navigation}
        data-test="onglets-evolution"
      >
        {onglets.map((cle) => {
          const Icone = ICONES[cle];
          const contenu = (
            <>
              <Icone className="size-5 shrink-0" aria-hidden="true" />
              <span className="w-full text-[0.6875rem] leading-tight font-semibold">
                {textes.evolution.onglets[cle]}
              </span>
            </>
          );
          const classe =
            "onglet-module min-h-16 min-w-[4.75rem] flex-1 flex-col justify-center gap-1 px-1 py-2 text-center";
          return cle === actif ? (
            <span
              key={cle}
              className={`${classe} onglet-module-actif`}
              aria-current="page"
              data-test={`onglet-evolution-${cle}`}
            >
              {contenu}
            </span>
          ) : (
            <Link
              key={cle}
              href={`${base}?onglet=${cle}`}
              className={`${classe} border-transparent bg-transparent`}
              data-test={`onglet-evolution-${cle}`}
            >
              {contenu}
            </Link>
          );
        })}
        <OngletVisible cle={actif} />
      </nav>

      <div className="mt-4" data-test={`contenu-${actif}`}>
        {actif === "profil" ? <OngletProfil espace={espace} /> : null}
        {actif === "evaluations" ? <OngletEvaluations espace={espace} /> : null}
        {actif === "progression" ? (
          <OngletProgression espace={espace} testChoisi={testChoisi} base={base} />
        ) : null}
        {actif === "entrainement" ? (
          <OngletEntrainement espace={espace} programmeHref={programmeHref} />
        ) : null}
        {actif === "statistiques" ? <OngletStatistiques stats={espace.stats} /> : null}
        {actif === "plus" && espace.maquette !== null ? (
          <OngletPlus espace={espace} maquette={espace.maquette} rubrique={rubrique} base={base} />
        ) : null}
      </div>
    </div>
  );
}

/**
 * L'en-tête du joueur. À droite, le BILAN des tests (combien en progrès,
 * incertains, mesurés) remplace le « Niveau global 78/100 » de la maquette :
 * aucune note globale (CLAUDE.md, D5).
 */
function CarteIdentite({ espace }: { espace: EspaceJoueur }) {
  const { identite } = espace;
  const bilan = bilanDesTests(espace.tests);
  const details = [
    bilan.incertains > 0
      ? accorder(bilan.incertains, textes.evolution.incertain, textes.evolution.incertains)
      : null,
    bilan.reculs > 0 ? accorder(bilan.reculs, textes.evolution.recul, textes.evolution.reculs) : null,
    accorder(bilan.mesures, textes.evolution.testMesure, textes.evolution.testsMesures),
  ].filter((texte): texte is string => texte !== null);

  return (
    <>
      {identite.equipes.length === 0 ? null : (
        <p className="verre inline-flex items-center gap-2 px-3 py-1.5 text-sm font-semibold text-texte">
          <Users className="size-4 text-accent" aria-hidden="true" />
          <span data-test="equipe-joueur">{identite.equipes.join(" · ")}</span>
        </p>
      )}

      <section className="panneau mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-3" data-test="carte-identite">
        <Portrait
          joueur={{
            prenom: identite.prenom,
            nom: identite.nom,
            numero: identite.numero,
            nationalite: identite.nationalite,
            photo: identite.photo,
          }}
          taille="grand"
        />
        <div className="min-w-0 self-center">
          {identite.numero === null ? null : (
            <p className="text-sm text-texte/80">
              {textes.evolution.joueurNumero}
              {formaterNombre(identite.numero)}
            </p>
          )}
          <p className="font-titre text-2xl font-black italic text-texte" data-test="nom-joueur">
            {identite.prenom} {identite.nom}
          </p>
          <p className="text-sm text-texte/80">{libellePostes(identite.postes)}</p>
        </div>

        <div className="verre col-span-2 p-3" data-test="bilan-tests">
          <p className="text-sm font-semibold text-texte">{textes.evolution.bilanTitre}</p>
          {bilan.mesures === 0 ? (
            <p className="mt-1 text-sm text-secondaire" data-test="bilan-vide">
              {textes.evolution.aucuneMesure}
            </p>
          ) : (
            <>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-titre text-4xl font-black italic text-accent" data-test="bilan-progres">
                  {formaterNombre(bilan.progres)}
                </span>
                <span className="text-base text-texte">{textes.evolution.enProgres}</span>
              </p>
              <p className="mt-1 text-xs text-texte/75">{details.join(" · ")}</p>
              {bilan.derniereDate === null ? null : (
                <p className="mt-1 text-xs text-secondaire">
                  {textes.evolution.derniereJournee} {formaterDate(bilan.derniereDate)}
                </p>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
