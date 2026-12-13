"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { InfoIcon, X, type Icone } from "@/components/Pictos";
import { useFermeture } from "@/lib/interface/useFermeture";
import { textes } from "@/textes/fr";

/**
 * La bulle ⓘ (D106) : un tout petit bouton, et une bulle d'explication NON
 * modale qui s'ouvre à côté de lui. Générique : `KpiInfo` s'en sert pour les
 * indicateurs, la grille Autorisations pour la raison d'une case grisée.
 *
 * API :
 *   <BulleInfo titre="Points (Pts)">3 points par victoire…</BulleInfo>
 *   - `titre`      : le nom affiché en tête de la bulle ; il complète aussi
 *                    l'étiquette du bouton (« En savoir plus : <titre> ») ;
 *   - `children`   : l'explication (texte ou éléments EN LIGNE : la bulle est
 *                    faite de <span>, pour vivre dans un <p>, un <th>, un <h2>) ;
 *   - `etiquette`  : remplace l'étiquette du bouton (lecteur d'écran) ;
 *   - `icone`      : le dessin du bouton (ⓘ par défaut ; un cadenas, etc.) ;
 *   - `test`       : le `data-test` du bouton (`<test>-bulle` pour la bulle) ;
 *   - `repere`     : un `data-repere` sur le bouton (l'id d'un indicateur…) ;
 *   - `className`  : sur l'enveloppe (`ml-1`, etc.).
 *
 * À ne pas mettre dans un lien ni dans un <label> : un bouton dans un élément
 * cliquable est interdit en HTML.
 *
 * Comportement : le bouton porte `aria-expanded` et `aria-controls` ; la bulle
 * (`role="dialog"`, titrée par son nom) prend le focus à l'ouverture ; Échap la
 * referme et rend le focus au bouton ; un toucher dehors ou le focus qui sort
 * (Tab) la referme. Placement : `position: absolute` dans l'enveloppe
 * (`relative`, en ligne : rien ne bouge autour), centrée sous le bouton, puis
 * décalée pour rester dans l'écran et dans tout cadre qui défile autour d'elle
 * (tableau qui défile, faux téléphone) ; au-dessus s'il n'y a pas la place
 * dessous. Jamais `position: fixed` (`.appareil` porte un `transform`), jamais
 * l'API Popover (iOS 16). Style : `.kpi-info…` dans `design/fenetres.css`.
 */
export function BulleInfo({
  titre,
  children,
  etiquette,
  icone: Dessin = InfoIcon,
  test = "bulle-info",
  repere,
  className,
}: {
  titre: string;
  children: ReactNode;
  etiquette?: string | undefined;
  icone?: Icone | undefined;
  test?: string | undefined;
  repere?: string | undefined;
  className?: string | undefined;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const enveloppe = useRef<HTMLSpanElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const bulle = useRef<HTMLSpanElement>(null);
  const id = useId();
  const idBulle = `${id}-bulle`;
  const idTitre = `${id}-titre`;

  const fermer = useCallback(() => {
    setOuvert(false);
    setPlacement(null);
  }, []);
  useFermeture({ ouvert, fermer, conteneur: enveloppe, retour: bouton });

  // 1. Ouverte mais pas encore placée : la bulle est rendue invisible, on la
  //    mesure, puis on choisit sa place (avant que l'écran ne se dessine).
  useLayoutEffect(() => {
    if (!ouvert) return;
    function placer() {
      if (enveloppe.current !== null && bulle.current !== null) {
        setPlacement(calculerPlacement(enveloppe.current, bulle.current));
      }
    }
    placer();
    window.addEventListener("resize", placer);
    return () => window.removeEventListener("resize", placer);
  }, [ouvert]);

  // 2. Placée : elle prend le focus (une seule fois par ouverture).
  const dejaFocalisee = useRef(false);
  useEffect(() => {
    if (!ouvert) {
      dejaFocalisee.current = false;
      return;
    }
    if (placement !== null && !dejaFocalisee.current) {
      dejaFocalisee.current = true;
      bulle.current?.focus({ preventScroll: true });
    }
  }, [ouvert, placement]);

  return (
    <span ref={enveloppe} className={`kpi-info ${className ?? ""}`}>
      <button
        ref={bouton}
        type="button"
        className="kpi-info-bouton"
        aria-label={etiquette ?? `${textes.indicateurs.aide} : ${titre}`}
        aria-expanded={ouvert}
        aria-controls={ouvert ? idBulle : undefined}
        onClick={() => (ouvert ? fermer() : setOuvert(true))}
        data-test={test}
        data-repere={repere}
      >
        <Dessin
          className="kpi-info-icone"
          weight={ouvert ? "fill" : "bold"}
          aria-hidden="true"
        />
      </button>
      {ouvert ? (
        <span
          ref={bulle}
          id={idBulle}
          role="dialog"
          aria-labelledby={idTitre}
          tabIndex={-1}
          className="kpi-info-bulle"
          data-cote={placement?.dessus === true ? "haut" : "bas"}
          data-pret={placement === null ? undefined : "oui"}
          style={{
            left: placement === null ? 0 : `${placement.x}px`,
            maxHeight:
              placement === null || placement.hauteurMax === null
                ? undefined
                : `${placement.hauteurMax}px`,
          }}
          data-test={`${test}-bulle`}
        >
          <span className="kpi-info-entete">
            <span id={idTitre} className="kpi-info-titre">
              {titre}
            </span>
            <button
              type="button"
              className="kpi-info-fermer"
              aria-label={textes.indicateurs.fermer}
              onClick={() => {
                fermer();
                bouton.current?.focus();
              }}
              data-test={`${test}-fermer`}
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </span>
          <span className="kpi-info-texte">{children}</span>
        </span>
      ) : null}
    </span>
  );
}

/** Où poser la bulle, en px, par rapport à son enveloppe. */
type Placement = {
  /** Décalage horizontal du bord gauche de la bulle depuis celui de l'enveloppe. */
  x: number;
  /** Au-dessus du bouton (pas la place dessous). */
  dessus: boolean;
  /** Hauteur à ne pas dépasser (la bulle défile alors), ou `null`. */
  hauteurMax: number | null;
};

/** L'air laissé entre la bulle et le bord de ce qui la contient. */
const MARGE = 8;
/** L'écart entre le bouton et la bulle (comme `.kpi-info-bulle` en CSS). */
const ECART = 6;

type Cadre = { gauche: number; droite: number; haut: number; bas: number };

/**
 * Le cadre où la bulle doit tenir : l'écran, réduit par chaque ancêtre qui
 * coupe ce qui dépasse (tableau qui défile, faux téléphone) et par la barre
 * collée en haut.
 */
function cadreVisible(depart: HTMLElement): Cadre {
  const cadre: Cadre = {
    gauche: 0,
    // Pas `innerWidth` : sur un téléphone, il GRANDIT avec la bulle qui dépasse
    // pendant qu'on la mesure, et elle restait alors à moitié hors de l'écran.
    droite: document.documentElement.clientWidth,
    haut: 0,
    bas: window.innerHeight,
  };
  for (let element = depart.parentElement; element !== null; element = element.parentElement) {
    const style = getComputedStyle(element);
    if (style.overflowX === "visible" && style.overflowY === "visible") continue;
    const boite = element.getBoundingClientRect();
    cadre.gauche = Math.max(cadre.gauche, boite.left);
    cadre.droite = Math.min(cadre.droite, boite.right);
    cadre.haut = Math.max(cadre.haut, boite.top);
    cadre.bas = Math.min(cadre.bas, boite.bottom);
  }
  const barre = document.querySelector(".barre-application")?.getBoundingClientRect();
  if (
    barre !== undefined &&
    barre.height > 0 &&
    barre.bottom < depart.getBoundingClientRect().top
  ) {
    cadre.haut = Math.max(cadre.haut, barre.bottom);
  }
  return cadre;
}

function calculerPlacement(enveloppe: HTMLElement, bulle: HTMLElement): Placement {
  const ancre = enveloppe.getBoundingClientRect();
  const cadre = cadreVisible(enveloppe);
  // Un cadre plus étroit que la bulle (petit tableau qui défile) : elle s'y
  // resserre AVANT d'être mesurée, pour que sa hauteur soit la vraie.
  const largeurCadre = cadre.droite - cadre.gauche - 2 * MARGE;
  bulle.style.maxWidth = "";
  bulle.style.maxWidth =
    largeurCadre < bulle.offsetWidth ? `${Math.max(largeurCadre, 160)}px` : "";
  const boite = bulle.getBoundingClientRect();
  const largeur = boite.width;
  // `scrollHeight` : la hauteur entière, même si une place d'avant la limite.
  const hauteur = Math.max(boite.height, bulle.scrollHeight + 2);

  // Centrée sous le bouton, puis ramenée dans le cadre (à gauche ou à droite).
  const centree = ancre.left + ancre.width / 2 - largeur / 2;
  const auPlusADroite = cadre.droite - MARGE - largeur;
  const gauche = Math.max(cadre.gauche + MARGE, Math.min(centree, auPlusADroite));

  // Dessous si elle y tient, sinon du côté qui a le plus de place.
  const placeDessous = cadre.bas - ancre.bottom - ECART - MARGE;
  const placeDessus = ancre.top - cadre.haut - ECART - MARGE;
  const dessus = placeDessous < hauteur && placeDessus > placeDessous;
  const place = dessus ? placeDessus : placeDessous;

  return {
    x: Math.round(gauche - ancre.left),
    dessus,
    hauteurMax: place < hauteur ? Math.max(Math.floor(place), 96) : null,
  };
}
