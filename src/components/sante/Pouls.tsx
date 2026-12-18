"use client";

import { useEffect, useRef, useState } from "react";

import { HeartPulse, Lock } from "@/components/Pictos";

import { KpiInfo } from "@/components/KpiInfo";
import { TitrePanneau } from "@/components/TitrePanneau";
import { formaterHorodatage } from "@/lib/affichage";
import { analyserPouls, courbeRecente, doigtPose, type Echantillon, REGLES_POULS } from "@/lib/sante/pouls";
import type { Resultat, SuiviSante } from "@/lib/sante/telephone";
import { textes } from "@/textes/fr";

const T = textes.sante.pouls;

/** L'image est réduite à ce format avant d'en faire la moyenne (jamais gardée). */
const LARGEUR_ANALYSE = 40;
const HAUTEUR_ANALYSE = 30;

type Etat =
  | { phase: "repos"; avis: string | null }
  | { phase: "demarrage" }
  | { phase: "mesure"; resteS: number; doigt: boolean; courbe: number[]; flash: boolean }
  | { phase: "resultat"; bpm: number; marge: number; battements: number; flash: boolean };

type Capture = {
  flux: MediaStream;
  video: HTMLVideoElement;
  contexte: CanvasRenderingContext2D;
  echantillons: Echantillon[];
  debut: number;
  boucle: number | null;
  flash: boolean;
};

/** Le flash allumé ou éteint, sans jamais faire échouer la mesure (D137). */
async function changerFlash(flux: MediaStream, allume: boolean): Promise<boolean> {
  const piste = flux.getVideoTracks()[0];
  if (piste === undefined) return false;
  try {
    const capacites = typeof piste.getCapabilities === "function" ? piste.getCapabilities() : null;
    if (capacites !== null && !("torch" in capacites) && allume) return false;
    // `torch` n'est pas encore dans les types de TypeScript.
    await piste.applyConstraints({ advanced: [{ torch: allume } as MediaTrackConstraintSet] });
    return true;
  } catch {
    return false;
  }
}

function moyenneImage(contexte: CanvasRenderingContext2D, t: number): Echantillon {
  const pixels = contexte.getImageData(0, 0, LARGEUR_ANALYSE, HAUTEUR_ANALYSE).data;
  let rouge = 0;
  let vert = 0;
  let bleu = 0;
  const nombre = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) {
    rouge += pixels[i] ?? 0;
    vert += pixels[i + 1] ?? 0;
    bleu += pixels[i + 2] ?? 0;
  }
  return { t, rouge: rouge / nombre, vert: vert / nombre, bleu: bleu / nombre };
}

function Courbe({ points }: { points: readonly number[] }) {
  const largeur = 300;
  const hauteur = 60;
  const trace = points
    .map((v, i) => `${((i / Math.max(1, points.length - 1)) * largeur).toFixed(1)},${(4 + (1 - v) * (hauteur - 8)).toFixed(1)}`)
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${largeur} ${hauteur}`}
      className="h-16 w-full"
      role="img"
      aria-label={T.courbe}
      data-test="courbe-pouls"
    >
      {points.length > 1 ? (
        <polyline
          points={trace}
          fill="none"
          className="stroke-accent"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ) : (
        <line x1="0" x2={largeur} y1={hauteur / 2} y2={hauteur / 2} className="stroke-texte/15" strokeDasharray="3 4" />
      )}
    </svg>
  );
}

/**
 * Le pouls au doigt (D137) : la caméra arrière filme le bout du doigt, flash
 * allumé, pendant 30 secondes. Chaque image est réduite à 40 × 30 points, on
 * en garde la moyenne des couleurs, puis on l'oublie : rien ne quitte le
 * téléphone, et seul le chiffre est gardé, si le joueur l'enregistre.
 */
export function Pouls({
  suivi,
  faire,
  message,
  enregistrer,
}: {
  suivi: SuiviSante;
  faire: (operation: (suivi: SuiviSante) => Resultat) => void;
  message: React.ReactNode;
  enregistrer: (suivi: SuiviSante, mesure: { bpm: number; marge: number }) => Resultat;
}) {
  const [etat, setEtat] = useState<Etat>({ phase: "repos", avis: null });
  const capture = useRef<Capture | null>(null);
  const apercu = useRef<HTMLVideoElement | null>(null);
  /** Change à chaque arrêt : un démarrage encore en attente sait qu'il est annulé. */
  const generation = useRef(0);
  /** Vrai entre « Mesurer » et la première image : la caméra s'ouvre. */
  const ouverture = useRef(false);

  /** Tout éteindre : la boucle, le flash, la caméra. Toujours, quoi qu'il arrive. */
  function eteindre(): void {
    generation.current += 1;
    ouverture.current = false;
    const c = capture.current;
    capture.current = null;
    if (c === null) return;
    if (c.boucle !== null) cancelAnimationFrame(c.boucle);
    void changerFlash(c.flux, false).finally(() => {
      for (const piste of c.flux.getTracks()) piste.stop();
    });
    c.video.srcObject = null;
  }

  function arreter(avis: string | null): void {
    eteindre();
    setEtat({ phase: "repos", avis });
  }

  // Quitter la page ou masquer l'écran éteint la caméra et le flash.
  useEffect(() => {
    function auMasquage(): void {
      if (document.visibilityState === "hidden" && (capture.current !== null || ouverture.current)) arreter(T.arretee);
    }
    document.addEventListener("visibilitychange", auMasquage);
    return () => {
      document.removeEventListener("visibilitychange", auMasquage);
      eteindre();
    };
    // `arreter` et `eteindre` ne lisent que des références : une seule inscription suffit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function terminer(c: Capture): void {
    const resultat = analyserPouls(c.echantillons);
    eteindre();
    if (resultat.etat === "mesure") {
      setEtat({ phase: "resultat", bpm: resultat.bpm, marge: resultat.marge, battements: resultat.battements, flash: c.flash });
      return;
    }
    const avis = resultat.etat === "sans-doigt" ? T.sansDoigt : resultat.etat === "trop-court" ? T.tropCourt : T.incertaine;
    setEtat({ phase: "repos", avis });
  }

  async function demarrer(): Promise<void> {
    if (capture.current !== null || ouverture.current) return;
    const video = apercu.current;
    if (video === null || typeof navigator.mediaDevices?.getUserMedia !== "function") {
      setEtat({ phase: "repos", avis: T.cameraIndisponible });
      return;
    }
    const jeton = generation.current;
    ouverture.current = true;
    /** Arrêté pendant l'ouverture (bouton, écran masqué, page quittée) : on coupe tout et on sort. */
    const annule = (flux: MediaStream | null): boolean => {
      if (generation.current === jeton) return false;
      if (flux !== null) {
        for (const piste of flux.getTracks()) piste.stop();
        if (video.srcObject === flux) video.srcObject = null;
      }
      return true;
    };
    setEtat({ phase: "demarrage" });
    let flux: MediaStream;
    try {
      flux = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: REGLES_POULS.frequenceHz },
        },
      });
    } catch (erreur) {
      if (annule(null)) return;
      ouverture.current = false;
      const refus = erreur instanceof DOMException && (erreur.name === "NotAllowedError" || erreur.name === "SecurityError");
      setEtat({ phase: "repos", avis: refus ? T.cameraRefusee : T.cameraIndisponible });
      return;
    }
    if (annule(flux)) return;
    const toile = document.createElement("canvas");
    toile.width = LARGEUR_ANALYSE;
    toile.height = HAUTEUR_ANALYSE;
    const contexte = toile.getContext("2d", { willReadFrequently: true });
    if (contexte === null) {
      ouverture.current = false;
      for (const piste of flux.getTracks()) piste.stop();
      setEtat({ phase: "repos", avis: T.cameraIndisponible });
      return;
    }
    video.srcObject = flux;
    try {
      await video.play();
    } catch {
      // Lecture refusée : la boucle verra une image vide, et la mesure sera « sans doigt ».
    }
    if (annule(flux)) return;
    const flash = await changerFlash(flux, true);
    if (annule(flux)) return;
    ouverture.current = false;
    const c: Capture = { flux, video, contexte, echantillons: [], debut: performance.now(), boucle: null, flash };
    capture.current = c;
    let derniereMiseAJour = 0;

    const image = (): void => {
      if (capture.current !== c) return;
      const maintenant = performance.now();
      if (video.readyState >= 2) {
        contexte.drawImage(video, 0, 0, LARGEUR_ANALYSE, HAUTEUR_ANALYSE);
        c.echantillons.push(moyenneImage(contexte, maintenant));
      }
      const ecoule = maintenant - c.debut;
      if (ecoule >= REGLES_POULS.dureeMs) {
        terminer(c);
        return;
      }
      // L'écran se redessine 5 fois par seconde : assez pour la courbe, sans peser.
      if (maintenant - derniereMiseAJour >= 200) {
        derniereMiseAJour = maintenant;
        const dernier = c.echantillons.at(-1);
        setEtat({
          phase: "mesure",
          resteS: Math.ceil((REGLES_POULS.dureeMs - ecoule) / 1000),
          doigt: dernier !== undefined && doigtPose(dernier),
          courbe: courbeRecente(c.echantillons),
          flash,
        });
      }
      c.boucle = requestAnimationFrame(image);
    };
    c.boucle = requestAnimationFrame(image);
  }

  const dernieres = [...suivi.pouls].sort((a, b) => b.heure.localeCompare(a.heure)).slice(0, 7);
  const enCours = etat.phase === "mesure" || etat.phase === "demarrage";

  return (
    <section className="panneau" data-test="pouls">
      <TitrePanneau icone={HeartPulse}>{T.titre}</TitrePanneau>
      {message}
      <p className="mt-2 text-sm text-texte/85">{T.intro}</p>

      <div className={enCours ? "verre mt-3 space-y-3 p-3" : "hidden"} data-test="mesure-pouls">
        <div className="flex items-center gap-3">
          {/* L'aperçu : le doigt doit apparaître rouge. Jamais enregistré. */}
          <video
            ref={apercu}
            muted
            playsInline
            aria-label={T.apercu}
            className="size-12 shrink-0 rounded-full object-cover"
            data-test="apercu-pouls"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-texte">
              {etat.phase === "demarrage" ? T.demarrage : T.enCours}
              {etat.phase === "mesure" ? (
                <span className="ml-2 font-titre tabular-nums" data-test="reste-pouls">
                  {T.resteSecondes(etat.resteS)}
                </span>
              ) : null}
            </p>
            {etat.phase === "mesure" ? (
              <p className={etat.doigt ? "text-xs text-accent" : "text-xs text-secondaire"} data-test="doigt-pouls">
                {etat.doigt ? T.doigtOk : T.doigtAbsent}
              </p>
            ) : null}
          </div>
        </div>
        <Courbe points={etat.phase === "mesure" ? etat.courbe : []} />
        <p className="text-[0.7rem] text-secondaire">{T.consigne}</p>
        {etat.phase === "mesure" && !etat.flash ? (
          <p className="message-attention text-xs" role="status" data-test="pouls-sans-flash">
            {T.sansFlash}
          </p>
        ) : null}
        <button type="button" className="bouton-secondaire w-full" onClick={() => arreter(T.arretee)} data-test="arreter-pouls">
          {T.arreter}
        </button>
      </div>

      {etat.phase === "repos" ? (
        <div className="mt-3 space-y-3">
          {etat.avis === null ? null : (
            <p className="message-attention text-xs" role="status" data-test="avis-pouls">
              {etat.avis}
            </p>
          )}
          <button type="button" className="bouton-principal w-full" onClick={() => void demarrer()} data-test="mesurer-pouls">
            {T.mesurer}
          </button>
        </div>
      ) : null}

      {etat.phase === "resultat" ? (
        <div className="verre mt-3 space-y-3 p-3" data-test="resultat-pouls">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-texte/85">
              {T.resultat}
              <KpiInfo id="sante.pouls" />
            </span>
            <span className="text-right">
              <span className="font-titre text-3xl font-bold tracking-tight text-texte tabular-nums" data-test="bpm-pouls">
                {etat.bpm}
              </span>{" "}
              <span className="text-sm text-secondaire">
                {T.unite} {T.marge(etat.marge)}
              </span>
              <span className="block text-[0.7rem] text-secondaire">{T.battements(etat.battements)}</span>
            </span>
          </div>
          {etat.flash ? null : <p className="text-[0.7rem] text-secondaire">{T.sansFlash}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              className="bouton-principal flex-1"
              onClick={() => {
                faire((actuel) => enregistrer(actuel, { bpm: etat.bpm, marge: etat.marge }));
                setEtat({ phase: "repos", avis: null });
              }}
              data-test="enregistrer-pouls"
            >
              {T.enregistrer}
            </button>
            <button type="button" className="bouton-secondaire" onClick={() => void demarrer()} data-test="recommencer-pouls">
              {T.recommencer}
            </button>
          </div>
        </div>
      ) : null}

      <p className="mt-3 flex items-start gap-1.5 text-[0.7rem] text-secondaire" data-test="pouls-prive">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {T.prive}
      </p>
      <p className="mt-1 text-[0.7rem] text-secondaire" data-test="pouls-pas-medical">
        {T.pasMedical}
      </p>

      <h3 className="mt-5 text-sm font-bold text-texte">{T.dernieres}</h3>
      {dernieres.length === 0 ? (
        <p className="mt-2 text-xs text-secondaire">{T.aucune}</p>
      ) : (
        <ol className="mt-2 space-y-1.5" data-test="pouls-historique">
          {dernieres.map((mesure) => (
            <li key={mesure.id} className="flex items-baseline justify-between gap-3 text-xs" data-test="mesure-pouls-gardee">
              <span className="text-texte/85">{formaterHorodatage(mesure.heure)}</span>
              <span className="font-semibold text-texte tabular-nums">{T.ligne(mesure.bpm, mesure.marge)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
