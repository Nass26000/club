import { CalendarClock, ChartLine, Gauge, History, MapPin, Shirt, Sparkles } from "@/components/Pictos";

import { MarqueEvenement } from "@/components/Icones";
import { KpiInfo } from "@/components/KpiInfo";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterDate, formaterDateCourte, libellePied, titreEvenement } from "@/lib/affichage";
import { historique, testPrincipal } from "@/lib/evolution/calculs";
import type { EspaceJoueur, TestSuivi } from "@/lib/evolution/types";
import { formaterMesure } from "@/lib/metier";
import { textes } from "@/textes/fr";

import { Courbe, MiniCourbe } from "./Courbe";
import { derniereMesure, LECTURE, Lecture, libelleRang } from "./Reperes";
import { TerrainPostes } from "./TerrainPostes";

/** Au-delà, l'historique se lit dans l'onglet Progression. */
const LIGNES_HISTORIQUE = 6;

/** Onglet « Mon profil » (D78), sur le modèle de la maquette, sans note ni radar. */
export function OngletProfil({ espace }: { espace: EspaceJoueur }) {
  const principal = testPrincipal(espace.tests);
  const prochain = espace.aVenir[0] ?? null;
  const lignes = historique(espace.tests).slice(0, LIGNES_HISTORIQUE);

  return (
    <div className="space-y-4">
      <section className="panneau" data-test="mes-mesures">
        <TitrePanneau icone={Gauge}>
          {textes.evolution.mesuresTitre}
          <KpiInfo id="evaluation.mesure" />
        </TitrePanneau>
        <p className="mt-1 text-xs text-secondaire">{textes.evolution.mesuresAide}</p>
        {espace.tests.length === 0 ? (
          <p className="mt-3 text-lg text-secondaire" data-test="non-evalue">
            {textes.rapport.nonEvalue}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {espace.tests.map((test) => (
              <LigneMesure key={test.cle} test={test} />
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <section className="panneau p-3" data-test="mes-postes">
          <TitrePanneau icone={Shirt} className="gap-2 text-sm">{textes.evolution.postesTitre}</TitrePanneau>
          <div className="mx-auto mt-2 max-w-32">
            <TerrainPostes postes={espace.identite.postes} />
          </div>
          <p className="mt-1 text-center text-xs text-secondaire">
            {textes.evolution.piedFort} {libellePied(espace.identite.piedFort)}
          </p>
        </section>

        <section className="panneau p-3" data-test="prochain-rendez-vous">
          <TitrePanneau icone={CalendarClock} className="gap-2 text-sm">{textes.evolution.prochainTitre}</TitrePanneau>
          {prochain === null ? (
            <p className="mt-2 text-sm text-secondaire">{textes.evolution.aucunRendezVous}</p>
          ) : (
            <div className="mt-3 space-y-1.5">
              <p className="flex items-start gap-2 font-semibold text-texte">
                <MarqueEvenement type={prochain.type} />
                <span>{titreEvenement(prochain)}</span>
              </p>
              <p className="text-sm text-accent">
                {formaterDate(prochain.date)}
                {prochain.heure === null ? "" : ` · ${prochain.heure}`}
              </p>
              {prochain.objectif === null ? null : (
                <p className="text-xs text-texte/80">{prochain.objectif}</p>
              )}
              {prochain.lieu === null ? null : (
                <p className="flex items-center gap-1 text-xs text-secondaire">
                  <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                  {prochain.lieu}
                </p>
              )}
            </div>
          )}
        </section>
      </div>

      {principal === null ? null : (
        <section className="panneau" data-test="ma-courbe">
          <TitrePanneau icone={ChartLine}>
            {textes.evolution.courbeTitre} · {principal.nom}
            <KpiInfo id="evolution.courbe" />
          </TitrePanneau>
          <p className="mt-1 text-xs text-secondaire">{textes.evolution.courbeAide}</p>
          <div className="mt-3">
            <Courbe test={principal} />
          </div>
        </section>
      )}

      {espace.tests.length === 0 ? null : (
        <section className="panneau" data-test="coup-d-oeil">
          <TitrePanneau icone={Sparkles}>{textes.evolution.coupDOeilTitre}</TitrePanneau>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {espace.tests.map((test) => (
              <li key={test.cle} className="verre p-3" data-test="carte-test">
                <p className="truncate text-xs font-semibold text-texte">{test.nom}</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-texte">
                  {derniereMesure(test)}
                </p>
                <p
                  className={`text-lg font-bold ${
                    test.progression === null ? "text-secondaire" : LECTURE[test.progression].classe
                  }`}
                >
                  {test.progression !== null
                    ? LECTURE[test.progression].texte
                    : test.mesures.length < 2
                      ? textes.evolution.premiereMesure
                      : textes.evolution.sansLecture}
                </p>
                <MiniCourbe test={test} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {lignes.length === 0 ? null : (
        <section className="panneau" data-test="historique-evaluations">
          <TitrePanneau icone={History}>{textes.evolution.historiqueTitre}</TitrePanneau>
          <TableHistorique lignes={lignes} info />
        </section>
      )}
    </div>
  );
}

function LigneMesure({ test }: { test: TestSuivi }) {
  return (
    <li className="verre flex items-center justify-between gap-3 px-3 py-2.5" data-test="ligne-mesure">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-texte">{test.dimension}</span>
        <span className="block text-xs text-secondaire">
          {test.nom}
          {test.rang === null ? "" : ` · ${libelleRang(test.rang)}`}
        </span>
      </span>
      <span className="shrink-0 text-right font-texte text-lg font-bold tabular-nums text-accent">
        {derniereMesure(test)}
      </span>
    </li>
  );
}

/**
 * Le tableau « Date · Test · Mesure · Évolution », commun au profil et à la
 * progression. `info` pose le ⓘ de la lecture sur l'en-tête : une fois par
 * écran, pas sur la suite dépliée de l'historique.
 */
export function TableHistorique({
  lignes,
  info = false,
}: {
  lignes: ReturnType<typeof historique>;
  info?: boolean;
}) {
  return (
    <table className="mt-3 w-full text-left text-xs" data-test="table-historique">
      <thead>
        <tr className="text-secondaire">
          <th className="pb-2 font-medium">{textes.evolution.colonneDate}</th>
          <th className="pb-2 font-medium">{textes.evolution.colonneTest}</th>
          <th className="pb-2 font-medium">{textes.evolution.colonneMesure}</th>
          <th className="pb-2 text-right font-medium">
            {textes.evolution.colonneLecture}
            {info ? <KpiInfo id="evaluation.lecture" /> : null}
          </th>
        </tr>
      </thead>
      <tbody>
        {lignes.map((ligne) => (
          <tr
            key={`${ligne.test.cle}-${ligne.date}`}
            className="border-t border-texte/10"
            data-test="ligne-historique"
          >
            <td className="py-2 pr-2 whitespace-nowrap text-texte/80">
              {formaterDateCourte(ligne.date)}
            </td>
            <td className="py-2 pr-2 text-texte">{ligne.test.nom}</td>
            <td className="py-2 pr-2 whitespace-nowrap tabular-nums text-texte">
              {formaterMesure(
                ligne.valeur,
                ligne.test.unite,
                ligne.test.erreurType,
                ligne.test.decimales
              )}
            </td>
            <td className="py-2 text-right">
              <Lecture
                lecture={ligne.lecture}
                ecart={null}
                test={ligne.test}
                premiere={ligne.ecart === null}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
