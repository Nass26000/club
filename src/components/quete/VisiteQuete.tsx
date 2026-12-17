"use client";

import { useEffect, useRef, useState } from "react";

import { InfoIcon, X } from "@/components/Pictos";
import { textes } from "@/textes/fr";

const T = textes.quete.visite;

/** Les repères de l'écran, dans l'ordre des bulles (`data-visite="…"`). */
const REPERES = ["carte", "cartes", "objectifs", "objectif", "anneau", "decompte"] as const;

type Cadre = { haut: number; gauche: number; largeur: number; hauteur: number; grand: boolean };

const MARGE = 6;
/** Sous l'en-tête de l'application : ce qui est plus haut n'est pas montré. */
const HAUT_LIBRE = 120;

/**
 * La visite guidée de la quête du jour (D126) : l'écran s'assombrit, un
 * projecteur entoure l'élément expliqué, une bulle dit à quoi il sert. Un
 * appui n'importe où passe à la suivante ; « Passer l'explication » ferme.
 * Rien n'est envoyé : la quête est seulement montrée, pas modifiée.
 */
export function VisiteQuete({ fermer }: { fermer: () => void }) {
  const [index, setIndex] = useState(0);
  const [cadre, setCadre] = useState<Cadre | null>(null);
  // La page finit de se poser (elle remonte en haut au chargement) : la visite
  // attend un instant avant d'amener la première carte à l'écran.
  const [prete, setPrete] = useState(false);
  const suivantRef = useRef<HTMLButtonElement>(null);
  const derniere = index === REPERES.length - 1;
  const mesure = cadre !== null;
  const etape = T.etapes[index];

  useEffect(() => {
    const attente = setTimeout(() => setPrete(true), 400);
    return () => clearTimeout(attente);
  }, []);

  // Amène l'élément expliqué à l'écran, puis le mesure (et le suit si l'écran bouge).
  useEffect(() => {
    if (!prete) return undefined;
    const cible = document.querySelector<HTMLElement>(`[data-visite="${REPERES[index]}"]`);
    if (cible === null) return undefined;
    // Sans glissement : un défilement doux peut être interrompu par la page qui se
    // termine de charger, et la bulle montrerait un endroit vide. Un élément plus
    // haut que la moitié de l'écran (la liste des exercices) montre son début.
    const depart = cible.getBoundingClientRect();
    const grand = depart.height > window.innerHeight * 0.5;
    if (grand)
      window.scrollTo({
        top: window.scrollY + depart.top - HAUT_LIBRE - 20,
        behavior: "instant",
      });
    else cible.scrollIntoView({ block: "center", behavior: "instant" });
    let image = 0;
    const mesurer = () => {
      cancelAnimationFrame(image);
      image = requestAnimationFrame(() => {
        const rect = cible.getBoundingClientRect();
        // Le projecteur s'arrête aux bords de l'écran.
        const haut = Math.max(rect.top - MARGE, HAUT_LIBRE);
        const bas = Math.min(rect.bottom + MARGE, window.innerHeight - 12);
        setCadre({
          haut,
          gauche: rect.left - MARGE,
          largeur: rect.width + 2 * MARGE,
          hauteur: Math.max(bas - haut, 0),
          grand,
        });
      });
    };
    mesurer();
    window.addEventListener("scroll", mesurer, true);
    window.addEventListener("resize", mesurer);
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener("scroll", mesurer, true);
      window.removeEventListener("resize", mesurer);
    };
  }, [index, prete]);

  useEffect(() => {
    suivantRef.current?.focus({ preventScroll: true });
  }, [index, mesure]);

  useEffect(() => {
    const touche = (evenement: KeyboardEvent) => {
      if (evenement.key === "Escape") fermer();
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [fermer]);

  function avancer() {
    if (derniere) fermer();
    else setIndex((avant) => avant + 1);
  }

  if (etape === undefined || !prete) return null;

  // La bulle va sous l'élément s'il est dans le haut de l'écran, au-dessus sinon.
  const hauteurEcran = typeof window === "undefined" ? 852 : window.innerHeight;
  // Un grand élément garde sa bulle en bas de l'écran, posée sur lui, sans flèche.
  const cote =
    cadre?.grand === true
      ? "dedans"
      : cadre === null || cadre.haut + cadre.hauteur / 2 < hauteurEcran / 2
        ? "dessous"
        : "dessus";
  const centre = cadre === null ? 50 : cadre.gauche + cadre.largeur / 2;

  return (
    <div
      className="visite-voile"
      role="dialog"
      aria-modal="true"
      aria-label={T.titre}
      data-test="visite-quete"
      onClick={avancer}
    >
      {cadre === null ? null : (
        <div
          className="visite-projecteur"
          aria-hidden="true"
          style={{
            top: cadre.haut,
            left: cadre.gauche,
            width: cadre.largeur,
            height: cadre.hauteur,
          }}
        />
      )}

      <button
        type="button"
        className="visite-passer"
        data-test="visite-passer"
        onClick={(evenement) => {
          evenement.stopPropagation();
          fermer();
        }}
      >
        <X className="size-4" aria-hidden="true" />
        {T.passer}
      </button>

      {cadre === null ? null : (
        <div
          className="visite-bulle"
          data-cote={cote}
          data-test="visite-bulle"
          style={{
            ...(cote === "dessous"
              ? { top: cadre.haut + cadre.hauteur + 14 }
              : cote === "dessus"
                ? { bottom: hauteurEcran - cadre.haut + 14 }
                : { bottom: "calc(var(--zone-bas) + 28px)" }),
            ["--fleche" as string]: `${Math.round(centre)}px`,
          }}
          onClick={(evenement) => evenement.stopPropagation()}
        >
          <InfoIcon className="visite-bulle-icone" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="visite-bulle-titre" data-test="visite-titre">
              {etape.titre}
            </p>
            <p className="visite-bulle-texte">{etape.texte}</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-xs text-secondaire">
                {T.etape(index + 1, REPERES.length)}
              </span>
              <button
                ref={suivantRef}
                type="button"
                className="visite-suivant"
                data-test="visite-suivant"
                onClick={avancer}
              >
                {derniere ? T.terminer : T.suivant}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
