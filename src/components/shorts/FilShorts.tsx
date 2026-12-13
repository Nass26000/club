"use client";

import { ArrowLeft, Heart, Play, Share2, Shorts, VolumeX } from "@/components/Pictos";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { PublierShort } from "@/components/shorts/PublierShort";
import { aimerShortAction } from "@/lib/shorts/actions";
import { FILS_SHORTS, lienDuShort, type OngletShorts } from "@/lib/shorts/regles";
import type { ShortVisible } from "@/lib/shorts/types";
import { textes } from "@/textes/fr";

const T = textes.supporter;
const P = textes.pageShorts;
const LIBELLES: Record<OngletShorts, string> = { club: P.filClub, tous: P.filTous };

/** Une ombre pour que les boutons restent lisibles sur une vidéo claire. */
const OMBRE = "drop-shadow-[0_1px_3px_var(--fond)]";

/**
 * La page Shorts (D89, D92), façon TikTok : en plein écran sur fond noir, une
 * vidéo par écran, on glisse vers le haut pour la suivante. La vidéo visible
 * se lance seule, en boucle ; les autres se mettent en pause.
 *
 * En haut, deux pilules : « Club » (les Shorts de mon club) et « Shorts »
 * (ceux de tous les clubs publiés). En bas au centre, le « + » du responsable
 * pour publier (D92).
 *
 * Le son, comme TikTok (choix de Nassim) : on lance avec le son ; si le
 * téléphone le refuse (il exige qu'on touche l'écran), la vidéo part sans son
 * et « Touchez pour le son » s'affiche. Toucher la vidéo met alors le son ;
 * ensuite, toucher la met en pause ou la relance.
 *
 * Sur chaque vidéo, DEUX boutons seulement (demande de Nassim) : J'aime et
 * Partager. La flèche du haut ramène à l'écran d'avant, ce n'est pas un bouton
 * de la vidéo. On ne voit jamais qui a aimé.
 *
 * Sur ordinateur, le plein écran reste dans le faux téléphone (D64) : le cadre
 * porte un `transform`, et un élément `fixed` se place par rapport à lui.
 */
export function FilShorts({
  shorts,
  fil,
  demande,
  retour,
  peutPublier,
  vide,
}: {
  shorts: readonly ShortVisible[];
  fil: OngletShorts;
  /** Le Short d'un lien partagé : on le montre d'abord. */
  demande: string | null;
  /** Où ramène la flèche du haut si l'on est arrivé directement (lien partagé). */
  retour: string;
  /** Le responsable : le « + » pour publier. */
  peutPublier: boolean;
  /** Ce qu'on montre s'il n'y a aucun Short. */
  vide: ReactNode;
}) {
  const routeur = useRouter();
  const defilement = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<string | null>(demande ?? shorts[0]?.id ?? null);
  // `true` tant que le téléphone accepte le son ; il passe à `false` au premier refus.
  const [sonVoulu, setSonVoulu] = useState(true);
  const sonRefuse = useCallback(() => setSonVoulu(false), []);
  const sonMis = useCallback(() => setSonVoulu(true), []);

  useEffect(() => {
    if (demande === null) return;
    document.getElementById(`short-${demande}`)?.scrollIntoView({ block: "start" });
  }, [demande]);

  // La vidéo visible aux trois cinquièmes est celle qui joue.
  useEffect(() => {
    const racine = defilement.current;
    if (racine === null) return;
    const observateur = new IntersectionObserver(
      (entrees) => {
        for (const entree of entrees) {
          if (entree.isIntersecting) {
            setVisible((entree.target as HTMLElement).dataset.short ?? null);
          }
        }
      },
      { root: racine, threshold: 0.6 }
    );
    racine.querySelectorAll("[data-short]").forEach((element) => observateur.observe(element));
    return () => observateur.disconnect();
  }, [shorts]);

  // Revenir à l'écran d'avant ; arrivé par un lien partagé, il n'y en a pas.
  function revenir() {
    if (window.history.length > 1) routeur.back();
    else routeur.push(retour);
  }

  return (
    <div className="fixed inset-0 z-40 bg-fond" data-test="plein-ecran-shorts">
      <h1 className="sr-only">{P.titre}</h1>
      <div
        className="absolute inset-x-0 top-0 z-10 grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2 bg-gradient-to-b from-fond/70 to-transparent px-3 pb-6 text-texte"
        style={{ paddingTop: "max(0.75rem, var(--zone-haut))" }}
      >
        <button
          type="button"
          onClick={revenir}
          aria-label={P.retour}
          className={`flex size-11 items-center justify-center rounded-full bg-fond/50 ${OMBRE}`}
          data-test="fermer-shorts"
        >
          <ArrowLeft className="size-6" aria-hidden="true" />
        </button>
        <nav
          className="flex items-center justify-center gap-2"
          aria-label={P.onglets}
          data-test="onglets-shorts"
        >
          {FILS_SHORTS.map((cle) => (
            <Link
              key={cle}
              href={`/shorts?fil=${cle}`}
              replace
              className="pilule-shorts"
              aria-current={cle === fil ? "page" : undefined}
              data-test={`onglet-shorts-${cle}`}
            >
              {LIBELLES[cle]}
            </Link>
          ))}
        </nav>
      </div>
      {shorts.length === 0 ? (
        <div
          className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center text-sm text-secondaire"
          data-test="aucun-short"
        >
          <span className="tuile-titre size-16 rounded-3xl" aria-hidden="true">
            <Shorts className="size-8" weight="fill" />
          </span>
          {vide}
        </div>
      ) : (
        <div
          ref={defilement}
          className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none]"
          role="region"
          aria-label={LIBELLES[fil]}
          data-test="fil-shorts"
        >
          {shorts.map((short, index) => (
            <UnShort
              key={short.id}
              short={short}
              numero={index + 1}
              fil={fil}
              visible={short.id === visible}
              sonVoulu={sonVoulu}
              surSonRefuse={sonRefuse}
              surSonMis={sonMis}
            />
          ))}
        </div>
      )}
      {peutPublier ? (
        // Pas de `translate` ici : il enfermerait le panneau `fixed` du « + ».
        <div
          className="pointer-events-none absolute inset-x-0 z-10 flex justify-center [&>*]:pointer-events-auto"
          style={{ bottom: "max(1.25rem, calc(var(--zone-bas) + 0.5rem))" }}
        >
          <PublierShort fil={fil} />
        </div>
      ) : null}
    </div>
  );
}

function UnShort({
  short,
  numero,
  fil,
  visible,
  sonVoulu,
  surSonRefuse,
  surSonMis,
}: {
  short: ShortVisible;
  numero: number;
  fil: OngletShorts;
  visible: boolean;
  sonVoulu: boolean;
  surSonRefuse: () => void;
  surSonMis: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [enPause, setEnPause] = useState(true);
  const [muet, setMuet] = useState(false);
  // Une vidéo verticale remplit l'écran ; une horizontale est montrée entière.
  const [verticale, setVerticale] = useState(false);
  const [aime, setAime] = useState(short.moi);
  const [nombre, setNombre] = useState(short.jaime);
  const [copie, setCopie] = useState<"copie" | "impossible" | null>(null);

  // Lancer la vidéo quand elle devient visible, l'arrêter quand on la quitte.
  useEffect(() => {
    const element = video.current;
    if (element === null) return;
    if (!visible) {
      element.pause();
      return;
    }
    // « Réduire les animations » : pas de lecture automatique, on touche pour lancer.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let abandon = false;
    async function lancer(lecteur: HTMLVideoElement) {
      lecteur.muted = !sonVoulu;
      try {
        await lecteur.play();
        if (!abandon) setMuet(lecteur.muted);
      } catch (souci) {
        // Le téléphone refuse le son tant qu'on n'a pas touché l'écran : on
        // recommence sans le son. (Une pause pendant le lancement n'est pas un refus.)
        const refus = souci instanceof DOMException && souci.name === "NotAllowedError";
        if (abandon || !refus || lecteur.muted) return;
        lecteur.muted = true;
        try {
          await lecteur.play();
          if (!abandon) {
            setMuet(true);
            surSonRefuse();
          }
        } catch {
          // Même sans le son, le téléphone refuse : on attend que la personne touche.
        }
      }
    }
    void lancer(element);
    return () => {
      abandon = true;
    };
  }, [visible, sonVoulu, surSonRefuse]);

  function toucherVideo() {
    const element = video.current;
    if (element === null) return;
    if (element.muted) {
      // Le premier toucher met le son (et le garde pour les vidéos suivantes).
      element.muted = false;
      setMuet(false);
      surSonMis();
      if (element.paused) void element.play();
      return;
    }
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
    const lien = lienDuShort(window.location.origin, fil, short.id);
    if (lien === null) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: T.partageTexte(short.clubNom), url: lien });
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
    <section
      id={`short-${short.id}`}
      data-short={short.id}
      className="relative h-full w-full snap-start snap-always overflow-hidden bg-fond"
      data-test="short"
    >
      {short.adresse === null ? null : (
        <video
          ref={video}
          // `#t=0.1` : sans cela, Safari (iPhone) montre un rectangle noir avant la lecture.
          src={`${short.adresse}#t=0.1`}
          className={`absolute inset-0 size-full ${verticale ? "object-cover" : "object-contain"}`}
          playsInline
          loop
          preload="metadata"
          aria-label={P.shortVideo(numero, short.clubNom)}
          onClick={toucherVideo}
          // Au clavier aussi : Espace ou Entrée met le son, puis pause et lecture.
          tabIndex={0}
          onKeyDown={(evenement) => {
            if (evenement.key === " " || evenement.key === "Enter") {
              evenement.preventDefault();
              toucherVideo();
            }
          }}
          onLoadedMetadata={(evenement) => {
            const lecteur = evenement.currentTarget;
            setVerticale(lecteur.videoHeight > lecteur.videoWidth);
          }}
          onPlay={() => setEnPause(false)}
          onPause={() => setEnPause(true)}
        />
      )}
      {enPause ? (
        <Play
          className={`pointer-events-none absolute top-1/2 left-1/2 size-16 -translate-x-1/2 -translate-y-1/2 text-texte/80 ${OMBRE}`}
          weight="fill"
          aria-hidden="true"
        />
      ) : null}
      <span className="sr-only" role="status">
        {enPause ? T.enPause : ""}
      </span>
      {muet && !enPause ? (
        <p
          className="pointer-events-none absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-fond/70 px-3 py-1.5 text-xs font-semibold text-texte"
          // Sous la rangée d'onglets, elle-même sous l'encoche.
          style={{ top: "calc(max(0.75rem, var(--zone-haut)) + 3.5rem)" }}
          data-test="toucher-pour-le-son"
        >
          <VolumeX className="size-4" aria-hidden="true" />
          {T.toucherPourLeSon}
        </p>
      ) : null}
      <p
        className={`pointer-events-none absolute left-3 max-w-[60%] truncate text-sm font-semibold text-texte ${OMBRE}`}
        style={{ bottom: "max(5.5rem, calc(var(--zone-bas) + 4.5rem))" }}
        data-test="club-du-short"
      >
        {short.clubNom}
      </p>
      <div
        className="absolute right-3 flex flex-col items-center gap-5"
        style={{ bottom: "max(5.5rem, calc(var(--zone-bas) + 4.5rem))" }}
      >
        <button
          type="button"
          onClick={() => void basculerJaime()}
          aria-pressed={aime}
          aria-label={`${aime ? T.jaimeRetirer : T.jaime} · ${T.nombreJaime(nombre)}`}
          className={`flex flex-col items-center gap-1 text-texte ${OMBRE}`}
          data-test="jaime-short"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-fond/50">
            <Heart
              className={aime ? "size-7 text-accent" : "size-7"}
              weight={aime ? "fill" : "bold"}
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
          className={`flex flex-col items-center gap-1 text-texte ${OMBRE}`}
          data-test="partager-short"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-fond/50">
            <Share2 className="size-7" weight="bold" aria-hidden="true" />
          </span>
          <span className="text-xs font-semibold" role="status">
            {copie === "copie" ? T.lienCopie : copie === "impossible" ? T.lienNonCopie : T.partager}
          </span>
        </button>
      </div>
    </section>
  );
}
