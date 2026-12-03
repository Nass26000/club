"use client";

import { Heart, Play, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { aimerShortAction } from "@/lib/shorts/actions";
import { lienDuShort } from "@/lib/shorts/regles";
import type { ShortSupporter } from "@/lib/shorts/types";
import { textes } from "@/textes/fr";

const T = textes.supporter;

/**
 * Les Shorts du club dans l'espace supporter (D89) : une vidéo par écran, et
 * sur chacune DEUX boutons seulement (demande de Nassim) : J'aime et Partager.
 * Toucher la vidéo la lance ou la met en pause. On ne voit jamais qui a aimé.
 */
export function FilShorts({
  shorts,
  clubId,
  clubNom,
  demande,
}: {
  shorts: readonly ShortSupporter[];
  clubId: string;
  clubNom: string;
  /** Le Short d'un lien partagé : on le montre d'abord. */
  demande: string | null;
}) {
  useEffect(() => {
    if (demande === null) return;
    document.getElementById(`short-${demande}`)?.scrollIntoView({ block: "center" });
  }, [demande]);

  return (
    <ul className="space-y-6" data-test="fil-shorts">
      {shorts.map((short, index) => (
        <UnShort
          key={short.id}
          short={short}
          numero={index + 1}
          clubId={clubId}
          clubNom={clubNom}
        />
      ))}
    </ul>
  );
}

function UnShort({
  short,
  numero,
  clubId,
  clubNom,
}: {
  short: ShortSupporter;
  numero: number;
  clubId: string;
  clubNom: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [enPause, setEnPause] = useState(true);
  const [aime, setAime] = useState(short.moi);
  const [nombre, setNombre] = useState(short.jaime);
  const [copie, setCopie] = useState<"copie" | "impossible" | null>(null);

  function basculerLecture() {
    const element = video.current;
    if (element === null) return;
    if (element.paused) void element.play();
    else element.pause();
  }

  async function basculerJaime() {
    const voulu = !aime;
    // Mise à jour tout de suite ; on revient en arrière si la base refuse.
    setAime(voulu);
    setNombre((n) => Math.max(0, n + (voulu ? 1 : -1)));
    const resultat = await aimerShortAction(short.id, voulu);
    if (!resultat.ok) {
      setAime(!voulu);
      setNombre((n) => Math.max(0, n + (voulu ? -1 : 1)));
    }
  }

  async function partager() {
    const lien = lienDuShort(window.location.origin, clubId, short.id);
    if (lien === null) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: T.partageTexte(clubNom), url: lien });
      } catch {
        // Partage annulé par la personne : on ne fait rien de plus.
      }
      return;
    }
    // Pas de partage sur cet appareil (un ordinateur) : on copie le lien.
    try {
      await navigator.clipboard.writeText(lien);
      setCopie("copie");
    } catch {
      setCopie("impossible");
    }
    window.setTimeout(() => setCopie(null), 2500);
  }

  return (
    <li
      id={`short-${short.id}`}
      className="relative mx-auto aspect-[9/16] max-h-[75vh] w-full max-w-sm scroll-mt-24 overflow-hidden rounded-2xl border border-accent/30 bg-black"
      data-test="short"
    >
      {short.adresse === null ? null : (
        <video
          ref={video}
          src={short.adresse}
          className="size-full object-contain"
          playsInline
          loop
          preload="metadata"
          aria-label={T.shortVideo(numero)}
          onClick={basculerLecture}
          onPlay={() => setEnPause(false)}
          onPause={() => setEnPause(true)}
        />
      )}
      {enPause ? (
        <Play
          className="pointer-events-none absolute top-1/2 left-1/2 size-14 -translate-x-1/2 -translate-y-1/2 text-white/80"
          aria-hidden="true"
        />
      ) : null}
      <div className="absolute right-3 bottom-6 flex flex-col items-center gap-5">
        <button
          type="button"
          onClick={() => void basculerJaime()}
          aria-pressed={aime}
          aria-label={`${aime ? T.jaimeRetirer : T.jaime} · ${T.nombreJaime(nombre)}`}
          className="flex flex-col items-center gap-1 text-white"
          data-test="jaime-short"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-black/50">
            <Heart
              className={aime ? "size-6 fill-accent text-accent" : "size-6"}
              aria-hidden="true"
            />
          </span>
          <span className="text-xs font-semibold" data-test="nombre-jaime">
            {T.nombreJaime(nombre)}
          </span>
        </button>
        <button
          type="button"
          onClick={() => void partager()}
          aria-label={T.partager}
          className="flex flex-col items-center gap-1 text-white"
          data-test="partager-short"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-black/50">
            <Share2 className="size-6" aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold" role="status">
            {copie === "copie" ? T.lienCopie : copie === "impossible" ? T.lienNonCopie : T.partager}
          </span>
        </button>
      </div>
    </li>
  );
}
