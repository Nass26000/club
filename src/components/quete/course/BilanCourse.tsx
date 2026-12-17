"use client";

import { useState } from "react";

import {
  ArrowLeft,
  Check,
  CircleCheckBig,
  Coureur,
  Denivele,
  Gauge,
  Timer,
  Trace,
  Trash2,
  TriangleAlert,
} from "@/components/Pictos";
import {
  formaterAllure,
  formaterDuree,
  momentDeLaJournee,
  PART_ESTIMEE_MAX,
} from "@/lib/quete/course/calculs";
import type { CourseEnregistree } from "@/lib/quete/course/telephone";
import { textes } from "@/textes/fr";

import { CarteCourse } from "./CarteCourse";
import { formaterKm, texteObjectif } from "./mesures";
import { TuileCourse } from "./TuileCourse";

const T = textes.quete.course;

/**
 * Écran 2 de la course (D131, capture 2 de Nassim) : la course arrêtée, son
 * tracé et ses mesures, « Enregistrer » ou « Supprimer ». Ni calories, ni
 * fréquence cardiaque, ni records (D127, choix de Nassim du 17 décembre).
 */
export function BilanCourse({
  bilan,
  retour,
  enregistrer,
  supprimer,
}: {
  bilan: CourseEnregistree;
  retour: string;
  enregistrer: () => void;
  supprimer: () => void;
}) {
  const [confirmer, setConfirmer] = useState(false);
  const objectif = texteObjectif(bilan.objectif);
  const allure =
    bilan.distanceM > 0 ? bilan.deplacementMs / 1000 / (bilan.distanceM / 1000) : null;
  const tropEstimee =
    bilan.distanceM > 0 && bilan.estimeeM / bilan.distanceM > PART_ESTIMEE_MAX;

  return (
    <div className="course-ecran" data-etat="bilan" data-test="bilan-course">
      <div className="course-fond-carte">
        <CarteCourse trace={bilan.trace} position={null} mode="bilan" recentrer={0} />
      </div>
      <a href={retour} className="course-bouton-rond course-retour" aria-label={T.retour}>
        <ArrowLeft className="size-6" aria-hidden="true" />
      </a>

      <section className="course-feuille">
        <div className="course-poignee" aria-hidden="true" />
        <p className="course-module">
          <Coureur className="size-6" aria-hidden="true" />
          {T.module}
        </p>
        <h1 className="course-titre" data-test="titre-bilan">
          {T.titreBilan[momentDeLaJournee(bilan.debut)]}
        </h1>

        <div className="course-tuiles mt-4" data-disposition="bilan">
          <TuileCourse
            icone={<Trace className="size-6" aria-hidden="true" />}
            titre={T.distance}
            kpi="course.distance"
          >
            <span data-test="bilan-distance">{formaterKm(bilan.distanceM)}</span>
            <small>{T.km}</small>
          </TuileCourse>
          <TuileCourse
            icone={<Gauge className="size-6" aria-hidden="true" />}
            titre={T.allureMoyenne}
            kpi="course.allure"
          >
            <span data-test="bilan-allure">{formaterAllure(allure)}</span>
            <small>{T.parKm}</small>
          </TuileCourse>
          <TuileCourse
            icone={<Timer className="size-6" aria-hidden="true" />}
            titre={T.deplacement}
            kpi="course.deplacement"
          >
            <span data-test="bilan-deplacement">{formaterDuree(bilan.deplacementMs)}</span>
          </TuileCourse>
          <TuileCourse
            icone={<Denivele className="size-6" aria-hidden="true" />}
            titre={T.denivele}
            kpi="course.denivele"
          >
            {bilan.deniveleM === null ? (
              <span data-test="bilan-denivele">{T.sansValeur}</span>
            ) : (
              <>
                <span data-test="bilan-denivele">{bilan.deniveleM}</span>
                <small>{T.metres}</small>
              </>
            )}
          </TuileCourse>
        </div>

        {bilan.estimeeM > 0 ? (
          <p className="course-note" data-test="bilan-estimee">
            {T.estimee(formaterKm(bilan.estimeeM), formaterDuree(bilan.sansGpsMs))}
          </p>
        ) : null}

        {objectif === null ? null : (
          <p
            className="course-resultat"
            data-etat={bilan.atteint ? "reussi" : "rate"}
            data-test="bilan-objectif"
          >
            {bilan.atteint ? (
              <CircleCheckBig className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            ) : (
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {bilan.atteint
                ? T.reussi(objectif)
                : tropEstimee
                  ? T.tropEstimee
                  : T.rate(objectif)}
            </span>
          </p>
        )}

        <div className="mt-5 space-y-3">
          <button
            type="button"
            className="bouton-principal"
            onClick={enregistrer}
            data-test="enregistrer-course"
          >
            <Check className="size-5" aria-hidden="true" />
            {T.enregistrer}
          </button>
          {confirmer ? (
            <div className="verre p-3" role="alertdialog" aria-label={T.supprimerConfirmer}>
              <p className="text-sm text-texte">{T.supprimerConfirmer}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className="bouton-secondaire text-erreur"
                  onClick={supprimer}
                  data-test="confirmer-supprimer-course"
                >
                  {T.supprimerOui}
                </button>
                <button
                  type="button"
                  className="bouton-secondaire"
                  onClick={() => setConfirmer(false)}
                >
                  {T.supprimerNon}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="bouton-secondaire"
              onClick={() => setConfirmer(true)}
              data-test="supprimer-course"
            >
              <Trash2 className="size-5" aria-hidden="true" />
              {T.supprimer}
            </button>
          )}
        </div>
        <p className="course-note">{T.prive}</p>
      </section>
    </div>
  );
}
