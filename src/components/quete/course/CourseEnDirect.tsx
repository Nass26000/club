"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import {
  Arreter,
  ArrowLeft,
  Check,
  Coureur,
  Gauge,
  PauseCourse,
  Play,
  Recentrer,
  Timer,
  Trace,
} from "@/components/Pictos";
import {
  ajouterPoint,
  allureDuMoment,
  COUPURE_MS,
  dureeChronoMs,
  etatGps,
  formaterAllure,
  formaterDuree,
  mesurer,
  mettreEnPause,
  noterRetour,
  nouvelleCourse,
  type ObjectifCourse,
  type PointGps,
  reprendre,
} from "@/lib/quete/course/calculs";
import {
  abandonner,
  abonnerCourses,
  arreter,
  avecEnCours,
  bilanDe,
  ecrireCourses,
  effacerCourses,
  enregistrer,
  garderEnCours,
  jourAParis,
  lireCourses,
  lireCoursesServeur,
} from "@/lib/quete/course/telephone";
import { textes } from "@/textes/fr";

import { BilanCourse } from "./BilanCourse";
import { CarteCourse } from "./CarteCourse";
import { formaterKm, texteObjectif, traceDe } from "./mesures";
import { TuileCourse as Tuile } from "./TuileCourse";

const T = textes.quete.course;
/** Le téléphone n'est réécrit qu'une fois toutes les quatre secondes pendant la course. */
const ECRITURE_MS = 4000;
const APPUI_TERMINER_MS = 1000;

type ErreurGps = "refus" | "indisponible" | "sansGps";
type Verrou = "actif" | "indisponible" | null;

/**
 * La course à pied suivie au GPS (D131), écran 1 (avant et pendant la course)
 * puis écran 2 (le bilan). Tout se passe dans le téléphone : la position n'est
 * envoyée nulle part (seule la carte demande ses morceaux à son hébergeur).
 *
 * Sur iPhone, un site web perd le GPS quand le téléphone est verrouillé : on
 * garde l'écran allumé (Wake Lock), on le dit, et une coupure est repérée au
 * retour et comptée à part (distance estimée).
 */
export function CourseEnDirect({
  cle,
  numero,
  objectif,
  nom,
  retour,
}: {
  /** La clé du téléphone : un compte, un club. */
  cle: string;
  numero: number | null;
  objectif: ObjectifCourse | null;
  /** Le nom du footing de la quête, ou `null` pour une course libre. */
  nom: string | null;
  /** La page de la quête, où revenir. */
  retour: string;
}) {
  const donnees = useSyncExternalStore(
    abonnerCourses,
    () => lireCourses(cle),
    lireCoursesServeur
  );
  const enCours = donnees?.enCours ?? null;
  const enAttente = donnees?.enAttente ?? null;

  const [position, setPosition] = useState<{
    lat: number;
    lon: number;
    precision: number;
  } | null>(null);
  const [erreurGps, setErreurGps] = useState<ErreurGps | null>(null);
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [verrou, setVerrou] = useState<Verrou>(null);
  const [coupure, setCoupure] = useState<string | null>(null);
  const [appui, setAppui] = useState(false);
  const [demarreeIci, setDemarreeIci] = useState(false);
  const [recentrer, setRecentrer] = useState(0);
  const dernierPoint = useRef<PointGps | null>(null);
  const derniereEcriture = useRef(0);
  const minuteurAppui = useRef<number | null>(null);

  // Le GPS, du début à la fin : la position s'affiche dès l'ouverture.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      const id = window.setTimeout(() => setErreurGps("sansGps"), 0);
      return () => window.clearTimeout(id);
    }
    const suivi = navigator.geolocation.watchPosition(
      (lecture) => {
        const t =
          Number.isFinite(lecture.timestamp) &&
          Math.abs(lecture.timestamp - Date.now()) < 60_000
            ? lecture.timestamp
            : Date.now();
        const point: PointGps = {
          t,
          lat: lecture.coords.latitude,
          lon: lecture.coords.longitude,
          precision: lecture.coords.accuracy,
          altitude: lecture.coords.altitude,
        };
        dernierPoint.current = point;
        setErreurGps(null);
        setPosition({ lat: point.lat, lon: point.lon, precision: Math.round(point.precision) });
        const course = lireCourses(cle).enCours;
        if (course === null || course.pauseDepuis !== null) return;
        const persister = t - derniereEcriture.current >= ECRITURE_MS;
        if (persister) derniereEcriture.current = t;
        garderEnCours(cle, ajouterPoint(course, point), persister);
      },
      (erreur) =>
        setErreurGps(erreur.code === erreur.PERMISSION_DENIED ? "refus" : "indisponible"),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 }
    );
    return () => navigator.geolocation.clearWatch(suivi);
  }, [cle]);

  // Le chrono tourne tant qu'une course est en cours.
  const idCourse = enCours?.id ?? null;
  useEffect(() => {
    if (idCourse === null) return;
    const id = window.setInterval(() => setMaintenant(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [idCourse]);

  // L'écran reste allumé pendant la course ; au retour, le verrou est redemandé.
  useEffect(() => {
    if (idCourse === null) return;
    let verrouActif: WakeLockSentinel | null = null;
    let fini = false;
    const demander = () => {
      if (!("wakeLock" in navigator)) {
        setVerrou("indisponible");
        return;
      }
      navigator.wakeLock
        .request("screen")
        .then((obtenu) => {
          if (fini) void obtenu.release();
          else {
            verrouActif = obtenu;
            setVerrou("actif");
          }
        })
        .catch(() => setVerrou("indisponible"));
    };
    demander();
    const auRetour = () => {
      if (document.visibilityState === "visible") demander();
    };
    document.addEventListener("visibilitychange", auRetour);
    return () => {
      fini = true;
      document.removeEventListener("visibilitychange", auRetour);
      void verrouActif?.release();
    };
  }, [idCourse]);

  // Page cachée : on recopie la course ; page revenue : on repère la coupure.
  useEffect(() => {
    const changement = () => {
      const tout = lireCourses(cle);
      const course = tout.enCours;
      if (course === null) return;
      if (document.visibilityState === "hidden") {
        ecrireCourses(cle, tout);
        return;
      }
      const retourLe = Date.now();
      const silence = retourLe - course.vuLe;
      if (course.pauseDepuis === null && silence >= COUPURE_MS)
        setCoupure(formaterDuree(silence));
      ecrireCourses(cle, avecEnCours(tout, noterRetour(course, retourLe)));
      setMaintenant(retourLe);
    };
    const quitter = () => {
      const tout = lireCourses(cle);
      if (tout.enCours !== null) ecrireCourses(cle, tout);
    };
    document.addEventListener("visibilitychange", changement);
    window.addEventListener("pagehide", quitter);
    return () => {
      document.removeEventListener("visibilitychange", changement);
      window.removeEventListener("pagehide", quitter);
    };
  }, [cle]);

  const trace = useMemo(() => traceDe(enCours?.troncons ?? []), [enCours]);
  const mesures = useMemo(() => (enCours === null ? null : mesurer(enCours)), [enCours]);

  if (enAttente !== null) {
    return (
      <BilanCourse
        bilan={enAttente}
        retour={retour}
        enregistrer={() => {
          const tout = lireCourses(cle);
          if (tout.enAttente !== null) ecrireCourses(cle, enregistrer(tout, tout.enAttente));
          // Une page entière : la page de la quête referme la position (D131).
          window.location.assign(retour);
        }}
        supprimer={() => ecrireCourses(cle, abandonner(lireCourses(cle)))}
      />
    );
  }

  const gps = etatGps(position?.precision ?? null);
  const enPause = enCours?.pauseDepuis !== null && enCours !== null;
  const objectifTexte = texteObjectif(objectif);

  function demarrer() {
    const point = dernierPoint.current;
    if (point === null || etatGps(point.precision) !== "pret") return;
    const depart = Date.now();
    let course = nouvelleCourse(crypto.randomUUID(), depart, numero, objectif);
    course = ajouterPoint(course, { ...point, t: depart });
    derniereEcriture.current = depart;
    ecrireCourses(cle, avecEnCours(lireCourses(cle), course));
    setDemarreeIci(true);
    setCoupure(null);
    setMaintenant(depart);
  }

  function basculerPause() {
    const course = lireCourses(cle).enCours;
    if (course === null) return;
    const instant = Date.now();
    garderEnCours(
      cle,
      course.pauseDepuis === null ? mettreEnPause(course, instant) : reprendre(course, instant),
      true
    );
    setMaintenant(instant);
  }

  function terminer() {
    const tout = lireCourses(cle);
    if (tout.enCours === null) return;
    const fin = Date.now();
    ecrireCourses(cle, arreter(tout, bilanDe(tout.enCours, fin, jourAParis(fin))));
  }

  function commencerAppui() {
    setAppui(true);
    minuteurAppui.current = window.setTimeout(() => {
      setAppui(false);
      terminer();
    }, APPUI_TERMINER_MS);
  }

  function arreterAppui() {
    if (minuteurAppui.current !== null) window.clearTimeout(minuteurAppui.current);
    minuteurAppui.current = null;
    setAppui(false);
  }

  const duree = enCours === null ? 0 : dureeChronoMs(enCours, maintenant);
  const allure = enCours === null ? null : allureDuMoment(enCours);
  const courses = donnees?.courses ?? [];

  return (
    <div
      className="course-ecran"
      data-etat={enCours === null ? "pret" : "course"}
      data-test="course-ecran"
    >
      <div className="course-fond-carte">
        <CarteCourse trace={trace} position={position} mode="direct" recentrer={recentrer} />
      </div>
      <a
        href={retour}
        className="course-bouton-rond course-retour"
        aria-label={T.retour}
        data-test="course-retour"
      >
        <ArrowLeft className="size-6" aria-hidden="true" />
      </a>
      <section className="course-feuille">
        <button
          type="button"
          className="course-bouton-rond course-recentrer"
          aria-label={T.recentrer}
          onClick={() => setRecentrer((n) => n + 1)}
        >
          <Recentrer className="size-6" weight="fill" aria-hidden="true" />
        </button>
        <div className="course-poignee" aria-hidden="true" />
        <p className="course-module">
          <Coureur className="size-6" aria-hidden="true" />
          {T.module}
        </p>
        <div className="flex items-center justify-between gap-3">
          <h1 className="course-titre">{T.titre}</h1>
          <p className="course-gps" data-etat={gps} data-test="etat-gps" aria-live="polite">
            <span className="course-gps-barres" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {T.gps[gps]}
          </p>
        </div>
        <p className="mt-1 text-xs text-secondaire" data-test="course-objectif">
          {nom === null ? T.titreLibre : nom}
          {objectifTexte === null ? null : ` · ${T.objectif(objectifTexte)}`}
          {position === null ? null : ` · ${T.gpsPrecision(position.precision)}`}
        </p>

        <div className="course-tuiles mt-4">
          <Tuile
            icone={<Timer className="size-4 shrink-0" aria-hidden="true" />}
            titre={T.duree}
            kpi="course.duree"
          >
            <span data-test="course-duree">{formaterDuree(duree, true)}</span>
          </Tuile>
          <Tuile
            icone={<Trace className="size-4 shrink-0" aria-hidden="true" />}
            titre={T.distance}
            kpi="course.distance"
          >
            <span data-test="course-distance">{formaterKm(mesures?.distanceM ?? 0)}</span>
            <small>{T.km}</small>
          </Tuile>
          <Tuile
            icone={<Gauge className="size-4 shrink-0" aria-hidden="true" />}
            titre={T.allure}
            kpi="course.allure"
          >
            <span data-test="course-allure">{formaterAllure(allure)}</span>
            <small>{T.parKm}</small>
          </Tuile>
        </div>

        {enCours === null ? (
          <div className="course-commandes">
            <button
              type="button"
              className="course-lecture"
              disabled={gps !== "pret"}
              onClick={demarrer}
              aria-label={T.demarrer}
              data-test="demarrer-course"
            >
              <Play className="size-10" weight="fill" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="course-commandes">
            <div>
              <button
                type="button"
                className="course-lecture"
                data-role={enPause ? undefined : "pause"}
                onClick={basculerPause}
                aria-label={enPause ? T.reprendre : T.pause}
                data-test={enPause ? "reprendre-course" : "pause-course"}
              >
                {enPause ? (
                  <Play className="size-10" weight="fill" aria-hidden="true" />
                ) : (
                  <PauseCourse className="size-10" weight="fill" aria-hidden="true" />
                )}
              </button>
              <p className="course-commande-libelle">{enPause ? T.reprendre : T.pause}</p>
            </div>
            <div>
              <button
                type="button"
                className="course-terminer"
                data-appui={appui ? "oui" : undefined}
                onPointerDown={commencerAppui}
                onPointerUp={arreterAppui}
                onPointerLeave={arreterAppui}
                onPointerCancel={arreterAppui}
                onKeyDown={(evenement) => {
                  if (evenement.key === "Enter" || evenement.key === " ") terminer();
                }}
                onContextMenu={(evenement) => evenement.preventDefault()}
                aria-label={T.terminerAide}
                data-test="terminer-course"
              >
                <Arreter className="size-8" weight="fill" aria-hidden="true" />
              </button>
              <p className="course-commande-libelle">{T.terminer}</p>
            </div>
          </div>
        )}

        {enCours === null && gps !== "pret" && erreurGps === null ? (
          <p className="course-note">{T.demarrerAttente}</p>
        ) : null}
        {erreurGps === null ? null : (
          <p className="message-erreur mt-4 text-sm" role="alert" data-test="erreur-gps">
            {T[erreurGps]}
          </p>
        )}
        {enCours !== null && !demarreeIci ? (
          <p className="course-note" data-test="course-reprise">
            {T.reprise}
          </p>
        ) : null}
        {enPause ? <p className="course-note text-incertain">{T.enPause}</p> : null}
        {coupure === null || enCours === null ? null : (
          <p
            className="message-attention mt-4 text-xs"
            role="status"
            data-test="course-coupure"
          >
            {T.coupure(coupure)}
          </p>
        )}
        {enCours === null ? null : (
          <p className="course-note">
            {verrou === "indisponible"
              ? T.ecranSansVerrou
              : verrou === "actif"
                ? `${T.ecranAllume} ${T.garderOuvert}`
                : T.garderOuvert}
          </p>
        )}
        {enCours === null ? <p className="course-note">{T.garderOuvert}</p> : null}

        {enCours === null ? (
          <details className="course-liste" data-test="mes-courses">
            <summary>{T.dernieres}</summary>
            {courses.length === 0 ? (
              <p className="mt-2 text-xs text-secondaire">{T.aucune}</p>
            ) : (
              <>
                <ul className="mt-1">
                  {courses.slice(0, 5).map((course) => (
                    <li key={course.id} data-test="course-enregistree">
                      <span>
                        {T.ligneCourse(
                          new Intl.DateTimeFormat("fr-FR", {
                            day: "numeric",
                            month: "short",
                            timeZone: "Europe/Paris",
                          }).format(course.debut),
                          formaterKm(course.distanceM),
                          formaterAllure(
                            course.distanceM > 0
                              ? course.deplacementMs / 1000 / (course.distanceM / 1000)
                              : null
                          )
                        )}
                      </span>
                      {course.atteint ? (
                        <Check className="size-4 text-accent" aria-label={T.faite} role="img" />
                      ) : null}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="mt-3 text-xs text-secondaire underline"
                  onClick={() => {
                    if (window.confirm(T.effacerConfirmer)) effacerCourses(cle);
                  }}
                  data-test="effacer-courses"
                >
                  {T.effacerTout}
                </button>
              </>
            )}
            <p className="mt-3 text-[0.7rem] text-secondaire">{T.prive}</p>
          </details>
        ) : null}
      </section>
    </div>
  );
}
