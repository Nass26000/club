import {
  BookOpen,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Flame,
  Footprints,
  HeartPulse,
  Layers,
  ListOrdered,
  Scale,
  ShieldCheck,
  Siren,
  Sparkles,
  Target,
} from "@/components/Pictos";
import type { ReactNode } from "react";

import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterNombre } from "@/lib/metier";
import { exerciceQuete } from "@/lib/quete/calculs";
import {
  COEFFICIENTS,
  DUREE_PAR_RANG,
  PALIERS_DU_RANG,
  PLACEMENT,
  REPOS_PAR_RANG,
  SECTIONS_DE_L_AXE,
  SERIES_PAR_RANG,
} from "@/lib/quete/regles";
import { AXES_QUETE, RANGS_QUETE, TESTS_ENTREE, type VolumeQuete } from "@/lib/quete/types";
import { textes } from "@/textes/fr";

/** §03 : les six exercices du tableau « ce que ça donne concrètement ». */
const EXEMPLES_DU_MOTEUR = [1, 31, 22, 41, 30, 13] as const;

function volumeCourt(volume: VolumeQuete): string {
  if (typeof volume === "number") return formaterNombre(volume);
  if ("km" in volume)
    return `${formaterNombre(volume.km, Number.isInteger(volume.km) ? 0 : 1)}/${formaterNombre(volume.minutes)}`;
  return `${formaterNombre(volume.series)}${textes.quete.fois}${formaterNombre(volume.repetitions)}`;
}

/** §08 : les tranches d'un test, « < 12 », « 12 – 20 »… « 43 + ». */
function tranches(bornes: readonly number[]): string[] {
  const [b0 = 0, b1 = 0, b2 = 0, b3 = 0] = bornes;
  return [
    `${textes.quete.guide.moinsDe} ${formaterNombre(b0)}`,
    `${formaterNombre(b0)} – ${formaterNombre(b1 - 1)}`,
    `${formaterNombre(b1)} – ${formaterNombre(b2 - 1)}`,
    `${formaterNombre(b2)} – ${formaterNombre(b3 - 1)}`,
    `${formaterNombre(b3)} ${textes.quete.guide.ouPlus}`,
  ];
}

const T = textes.quete;
const G = textes.quete.guide;

/** Onglet « Guide » (D79) : les règles du protocole, ses annexes A et B. */
export function OngletGuide() {
  return (
    <div className="space-y-4" data-test="guide-quete">
      <Panneau icone={BookOpen} titre={G.principeTitre} test="guide-principe">
        <p className="text-sm text-texte/90">{G.principe}</p>
      </Panneau>

      <Panneau icone={Scale} titre={G.loisTitre} test="guide-lois">
        <ol className="space-y-2">
          {G.lois.map((loi, index) => (
            <li key={loi.titre} className="verre p-3">
              <p className="text-sm font-bold text-texte">
                {index + 1} · {loi.titre}
              </p>
              <p className="mt-1 text-xs text-texte/80">{loi.texte}</p>
            </li>
          ))}
        </ol>
      </Panneau>

      <Panneau icone={Target} titre={G.objectifTitre}>
        <Tableau
          colonnes={[
            G.objectifColonnes.qualite,
            G.objectifColonnes.depart,
            G.objectifColonnes.arrivee,
          ]}
          lignes={G.objectif.map((ligne) => [ligne.qualite, ligne.depart, ligne.arrivee])}
        />
        <p className="mt-2 text-xs text-texte/80">{G.objectifConclusion}</p>
      </Panneau>

      <Panneau icone={Layers} titre={G.rangsTitre} test="guide-rangs">
        <ul className="space-y-1.5">
          {RANGS_QUETE.map((rang) => (
            <li key={rang} className="verre flex items-start gap-3 px-3 py-2">
              <span className="font-titre w-6 text-xl font-bold tracking-tight text-accent">
                {rang}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-texte">
                  {T.titresRangs[rang]}
                </span>
                <span className="block text-xs text-texte/80">{T.sensRangs[rang]}</span>
              </span>
              <span className="shrink-0 text-xs font-bold text-accent">
                {PALIERS_DU_RANG[rang].map((palier) => `${T.palierCourt}${palier}`).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-sm font-bold text-texte">{G.monteeTitre}</h3>
        <p className="mt-1 text-xs text-texte/80">{G.montee}</p>
        <Tableau
          colonnes={[
            G.paliersColonnes.palier,
            G.paliersColonnes.quetes,
            G.paliersColonnes.cumul,
            G.paliersColonnes.duree,
          ]}
          lignes={G.paliers.map((ligne) => [
            ligne.palier,
            ligne.quetes,
            ligne.cumul,
            ligne.duree,
          ])}
        />
        <p className="mt-2 text-xs text-texte/80">{G.deblocage}</p>
      </Panneau>

      <Panneau icone={Sparkles} titre={G.moteurTitre}>
        <p className="text-xs text-texte/80">{G.moteur}</p>
        <h3 className="mt-3 text-sm font-bold text-texte">{G.coefficientsTitre}</h3>
        <ol className="mt-2 grid grid-cols-5 gap-1 text-center" data-test="guide-coefficients">
          {COEFFICIENTS.map((coefficient, index) => (
            <li key={`c${index + 1}`} className="rounded-md border border-texte/15 px-1 py-1">
              <span className="block text-[0.6rem] text-texte/70">
                {T.palierCourt}
                {index + 1}
              </span>
              <span className="block text-xs font-bold text-accent">
                {T.fois}
                {formaterNombre(coefficient, 1)}
              </span>
            </li>
          ))}
        </ol>
        <h3 className="mt-3 text-sm font-bold text-texte">{G.concretTitre}</h3>
        <Tableau
          colonnes={[
            G.exercice,
            `${T.palierCourt}1`,
            `${T.palierCourt}5`,
            `${T.palierCourt}10`,
          ]}
          lignes={EXEMPLES_DU_MOTEUR.flatMap((numero) => {
            const exercice = exerciceQuete(numero);
            if (exercice === undefined) return [];
            const [p1, , , , p5, , , , , p10] = exercice.echelle;
            return [
              [
                exercice.nom,
                ...[p1, p5, p10].map((v) => (v === undefined ? "" : volumeCourt(v))),
              ],
            ];
          })}
        />
        <p className="mt-1 text-[0.7rem] text-secondaire">{G.concretNote}</p>
        <h3 className="mt-3 text-sm font-bold text-texte">{G.seriesTitre}</h3>
        <Tableau
          colonnes={[
            G.seriesColonnes.rang,
            G.seriesColonnes.series,
            G.seriesColonnes.repos,
            G.seriesColonnes.duree,
          ]}
          lignes={RANGS_QUETE.map((rang) => [
            rang,
            formaterNombre(SERIES_PAR_RANG[rang]),
            `${formaterNombre(REPOS_PAR_RANG[rang])} ${T.unitesCourtes.sec}`,
            `${formaterNombre(DUREE_PAR_RANG[rang][0])}–${formaterNombre(DUREE_PAR_RANG[rang][1])} ${T.dureeMinutes}`,
          ])}
        />
        <p className="mt-2 text-xs text-incertain">{G.explosifRepos}</p>
      </Panneau>

      <Panneau icone={Footprints} titre={G.structureTitre} test="guide-structure">
        <ol className="space-y-1.5">
          {G.structure.map((ligne, index) => (
            <li key={ligne.bloc} className="verre px-3 py-2 text-xs">
              <span className="flex justify-between gap-2">
                <span className="font-bold text-accent">
                  {index + 1} · {ligne.bloc}
                </span>
                <span className="text-texte/70">{ligne.duree}</span>
              </span>
              <span className="mt-0.5 block text-texte/85">{ligne.contenu}</span>
            </li>
          ))}
        </ol>
        <h3 className="mt-4 text-sm font-bold text-texte">{G.parRangTitre}</h3>
        <Tableau
          colonnes={[
            G.parRangColonnes.rang,
            G.parRangColonnes.exercices,
            G.parRangColonnes.footings,
            G.parRangColonnes.intenses,
          ]}
          lignes={G.parRang.map((ligne) => [
            ligne.rang,
            ligne.exercices,
            ligne.footings,
            ligne.intenses,
          ])}
        />
        <p className="mt-2 text-xs text-secondaire">{G.parRangNote}</p>
      </Panneau>

      <Panneau icone={ChartColumn} titre={G.statsTitre} test="guide-axes">
        <p className="text-xs text-texte/80">{G.statsAide}</p>
        <Tableau
          colonnes={[G.statsColonnes.axe, G.statsColonnes.mesure, G.statsColonnes.sections]}
          lignes={AXES_QUETE.map((axe) => [
            T.axes[axe],
            G.sensAxes[axe],
            SECTIONS_DE_L_AXE[axe].join(", "),
          ])}
        />
        <h3 className="mt-4 text-sm font-bold text-texte">{G.ruptureTitre}</h3>
        <p className="mt-1 text-xs text-texte/80">{G.rupture}</p>
        <Tableau
          colonnes={[G.ruptureColonnes.profil, G.ruptureColonnes.axe, G.ruptureColonnes.impose]}
          lignes={G.ruptures.map((ligne) => [ligne.profil, T.axes[ligne.axe], ligne.impose])}
        />
      </Panneau>

      <Panneau icone={ListOrdered} titre={G.exempleTitre} test="guide-exemple">
        <Tableau
          colonnes={[
            G.exempleColonnes.exercice,
            G.exempleColonnes.volume,
            G.exempleColonnes.series,
          ]}
          lignes={G.exemple.map((ligne) => [
            `${ligne.numero} · ${exerciceQuete(ligne.numero)?.nom ?? ""}`,
            ligne.volume,
            ligne.series,
          ])}
        />
        <p className="mt-2 text-xs font-bold text-accent">{G.exempleXp}</p>
      </Panneau>

      <Panneau icone={ClipboardList} titre={G.entreeTitre} test="guide-entree">
        <p className="text-xs text-texte/80">{G.entreeAide}</p>
        <Tableau
          colonnes={[]}
          lignes={TESTS_ENTREE.map((test) => [T.tests[test], T.protocolesTests[test]])}
        />
        <h3 className="mt-4 text-sm font-bold text-texte">{G.placementTableTitre}</h3>
        <Tableau
          colonnes={[
            G.placementColonnes.test,
            G.placementColonnes.p1,
            G.placementColonnes.p3,
            G.placementColonnes.p5,
            G.placementColonnes.p7,
            G.placementColonnes.p9,
          ]}
          lignes={TESTS_ENTREE.map((test) => [
            `${T.tests[test]} (${T.unitesTests[test]})`,
            ...tranches(PLACEMENT[test]),
          ])}
        />
        <p className="mt-2 text-xs text-texte/80">{T.departLecture}</p>
        <h3 className="mt-4 text-sm font-bold text-texte">{G.reperesTitre}</h3>
        <p className="mt-1 text-xs text-texte/80">{G.reperes}</p>
      </Panneau>

      <Panneau icone={Flame} titre={G.xpTitre}>
        <p className="verre px-3 py-2 text-center text-xs font-bold text-accent">
          {G.xpFormule}
        </p>
        <ul className="mt-3 space-y-1.5">
          {G.bonus.map((ligne) => (
            <li key={ligne.serie} className="flex items-start justify-between gap-3 text-xs">
              <span className="w-20 shrink-0 font-bold text-texte">{ligne.serie}</span>
              <span className="w-12 shrink-0 font-bold text-accent">{ligne.bonus}</span>
              <span className="min-w-0 flex-1 text-texte/80">{ligne.effet}</span>
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-sm font-bold text-texte">{G.reposTitre}</h3>
        <p className="mt-1 text-xs text-texte/80">{G.repos}</p>
      </Panneau>

      <Panneau icone={Siren} titre={G.penaliteTitre}>
        <p className="text-xs text-texte/80">{G.penalite}</p>
        <ul className="mt-2 space-y-1.5">
          {(["manque_1", "manque_2", "gel", "reprise"] as const).map((cle) => (
            <li key={cle} className="message-attention text-xs">
              {T.penalites[cle]}
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-sm font-bold text-texte">{T.defisTitre}</h3>
        <ul className="mt-1 space-y-1.5">
          {(["centurion", "mur", "pied_faible", "sans_faille"] as const).map((defi) => (
            <li key={defi} className="text-xs text-texte/85">
              <span className="font-bold text-texte">{T.defis[defi].titre}</span> ·{" "}
              {T.defis[defi].detail}
            </li>
          ))}
        </ul>
      </Panneau>

      <Panneau icone={CalendarDays} titre={G.semaineTitre} test="guide-semaine">
        <ul className="space-y-1.5">
          {G.semaine.map((ligne) => (
            <li key={ligne.jour} className="verre px-3 py-2 text-xs">
              <span className="flex justify-between gap-2">
                <span className="font-bold text-texte">
                  {ligne.jour} · <span className="text-accent">{ligne.dominante}</span>
                </span>
                <span className="shrink-0 text-texte/70">{ligne.duree}</span>
              </span>
              <span className="mt-0.5 block text-texte/85">{ligne.contenu}</span>
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-sm font-bold text-texte">{G.varianteTitre}</h3>
        <Tableau
          colonnes={[]}
          lignes={G.variante.map((ligne) => [ligne.jour, ligne.contenu])}
        />
        <h3 className="mt-4 text-sm font-bold text-texte">{G.placementTitre}</h3>
        <Regles regles={G.placement} />
      </Panneau>

      <Panneau icone={Footprints} titre={G.cardioTitre} test="guide-cardio">
        <Regles regles={G.cardioRegles} />
        <h3 className="mt-4 text-sm font-bold text-texte">{G.allureTitre}</h3>
        <Tableau
          colonnes={[]}
          lignes={G.allures.map((ligne) => [ligne.effort, ligne.repere])}
        />
      </Panneau>

      <Panneau icone={ShieldCheck} titre={G.preventionTitre} test="guide-prevention">
        <p className="text-xs text-texte/80">{G.prevention}</p>
        {G.verrous.map((verrou) => (
          <div key={verrou.titre} className="mt-3">
            <h3 className="text-sm font-bold text-texte">{verrou.titre}</h3>
            <p className="mt-0.5 text-xs text-texte/80">{verrou.texte}</p>
            <Tableau
              colonnes={[
                G.versionColonnes.rang,
                G.versionColonnes.version,
                G.versionColonnes.volume,
              ]}
              lignes={verrou.versions.map((ligne) => [ligne.rang, ligne.version, ligne.volume])}
            />
          </div>
        ))}
      </Panneau>

      <Panneau icone={HeartPulse} titre={G.signauxTitre} test="guide-signaux">
        <Tableau
          colonnes={[]}
          lignes={G.signaux.map((ligne) => [ligne.signal, ligne.conduite])}
        />
        <p className="mt-2 text-xs text-secondaire">{G.signauxPrive}</p>
        <h3 className="mt-4 text-sm font-bold text-texte">{T.checklistTitre}</h3>
        <ul className="mt-1 space-y-1 text-xs">
          {(["sommeil", "jambes", "douleur", "temps"] as const).map((question) => (
            <li key={question} className="text-texte/85">
              <span className="font-bold text-texte">{T.checklist[question]}</span>{" "}
              {T.checklistSi[question]}
            </li>
          ))}
        </ul>
        <h3 className="mt-4 text-sm font-bold text-texte">{G.neRemplacePasTitre}</h3>
        <p className="mt-1 text-xs text-texte/80">{G.neRemplacePas}</p>
        <h3 className="mt-4 text-sm font-bold text-texte">{G.notesTitre}</h3>
        <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-texte/80">
          {G.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <p className="mt-4 font-titre text-base font-bold tracking-tight text-accent">
          {G.fin}
        </p>
      </Panneau>
    </div>
  );
}

function Panneau({
  icone,
  titre,
  test,
  children,
}: {
  icone: Parameters<typeof TitrePanneau>[0]["icone"];
  titre: string;
  test?: string;
  children: ReactNode;
}) {
  return (
    <section className="panneau" data-test={test}>
      <TitrePanneau icone={icone}>{titre}</TitrePanneau>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Regles({ regles }: { regles: readonly { titre: string; texte: string }[] }) {
  return (
    <ul className="mt-1 space-y-1.5">
      {regles.map((regle) => (
        <li key={regle.titre} className="verre p-3">
          <p className="text-xs font-bold text-texte">{regle.titre}</p>
          <p className="mt-0.5 text-xs text-texte/80">{regle.texte}</p>
        </li>
      ))}
    </ul>
  );
}

function Tableau({
  colonnes,
  lignes,
}: {
  colonnes: readonly string[];
  lignes: readonly (readonly string[])[];
}) {
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        {colonnes.length === 0 ? null : (
          <thead>
            <tr>
              {colonnes.map((colonne, index) => (
                <th
                  key={`${colonne}-${index}`}
                  className="border-b border-texte/15 px-2 py-1.5 font-bold text-texte/80"
                >
                  {colonne}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {lignes.map((ligne, index) => (
            <tr
              key={`${ligne[0] ?? ""}-${index}`}
              className="border-b border-texte/10 last:border-0"
            >
              {ligne.map((cellule, colonne) => (
                <td
                  key={`${colonne}-${cellule}`}
                  className={`px-2 py-1.5 align-top ${colonne === 0 ? "font-semibold text-texte" : "text-texte/80"}`}
                >
                  {cellule}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
