"use client";

import "leaflet/dist/leaflet.css";

import type * as Leaflet from "leaflet";
import { useEffect, useRef } from "react";

import type { Raccord } from "@/lib/quete/course/calculs";
import { textes } from "@/textes/fr";

const T = textes.quete.course;

/**
 * La carte de la course (D131) : Leaflet, chargé seulement dans le téléphone.
 *
 * Le fond vient de MapTiler (Suisse, données OpenStreetMap) si une clé est
 * posée (`NEXT_PUBLIC_MAPTILER_CLE`, publique par nature, limitée au domaine) ;
 * l'hébergeur voit les morceaux de carte demandés (le quartier), jamais qui
 * court. Sans clé, le tracé s'affiche seul sur le fond de l'application.
 * Les couleurs du tracé et des repères sont dans `src/app/design/course.css`.
 */
const CLE_CARTE = process.env.NEXT_PUBLIC_MAPTILER_CLE ?? "";
const TUILES = "https://api.maptiler.com/maps/dataviz-dark/256/{z}/{x}/{y}.png?key=";

export type TraceCarte = readonly {
  raccord: Raccord;
  points: readonly (readonly [number, number])[];
}[];

export function CarteCourse({
  trace,
  position,
  mode,
  recentrer,
}: {
  trace: TraceCarte;
  /** La position du joueur et son cercle de précision (mètres), pendant la course. */
  position: { lat: number; lon: number; precision: number } | null;
  /** « direct » : la carte suit le joueur ; « bilan » : elle montre toute la course. */
  mode: "direct" | "bilan";
  /** Change de valeur quand le joueur appuie sur « recentrer ». */
  recentrer: number;
}) {
  const boite = useRef<HTMLDivElement>(null);
  const carte = useRef<{
    L: typeof Leaflet;
    map: Leaflet.Map;
    calque: Leaflet.LayerGroup;
  } | null>(null);
  const derniers = useRef({ trace, position, mode });
  const centree = useRef(false);

  // La carte se crée une fois, Leaflet n'existe que dans le navigateur.
  useEffect(() => {
    let annule = false;
    void import("leaflet").then((module) => {
      const L = (module as { default?: typeof Leaflet }).default ?? module;
      if (annule || boite.current === null || carte.current !== null) return;
      const map = L.map(boite.current, {
        zoomControl: false,
        attributionControl: CLE_CARTE !== "",
        center: [46.6, 2.4],
        zoom: 5,
      });
      if (CLE_CARTE !== "") {
        map.attributionControl.setPrefix(false);
        L.tileLayer(`${TUILES}${encodeURIComponent(CLE_CARTE)}`, {
          maxZoom: 19,
          attribution: T.attributionCarte,
          crossOrigin: true,
        }).addTo(map);
      }
      const calque = L.layerGroup().addTo(map);
      carte.current = { L, map, calque };
      dessiner(carte.current, derniers.current, centree);
    });
    return () => {
      annule = true;
      carte.current?.map.remove();
      carte.current = null;
      centree.current = false;
    };
  }, []);

  useEffect(() => {
    derniers.current = { trace, position, mode };
    if (carte.current !== null) dessiner(carte.current, { trace, position, mode }, centree);
  }, [trace, position, mode]);

  useEffect(() => {
    const actuelle = carte.current;
    if (actuelle === null || recentrer === 0) return;
    centree.current = false;
    dessiner(actuelle, derniers.current, centree);
  }, [recentrer]);

  return (
    <div
      ref={boite}
      className="course-carte"
      data-fond={CLE_CARTE === "" ? "sans" : "maptiler"}
      role="img"
      aria-label={mode === "bilan" ? T.carteBilan : T.carteDirect}
      data-test="carte-course"
    />
  );
}

function dessiner(
  { L, map, calque }: { L: typeof Leaflet; map: Leaflet.Map; calque: Leaflet.LayerGroup },
  {
    trace,
    position,
    mode,
  }: {
    trace: TraceCarte;
    position: { lat: number; lon: number; precision: number } | null;
    mode: "direct" | "bilan";
  },
  centree: { current: boolean }
): void {
  calque.clearLayers();
  const tous: [number, number][] = [];
  let precedent: readonly [number, number] | undefined;
  for (const troncon of trace) {
    const points = troncon.points.map(([lat, lon]): [number, number] => [lat, lon]);
    const premier = points[0];
    if (premier !== undefined && precedent !== undefined && troncon.raccord === "coupure") {
      // La partie sans GPS : comptée en ligne droite, dessinée en pointillé.
      L.polyline([[precedent[0], precedent[1]], premier], {
        className: "course-trace-estimee",
        interactive: false,
      }).addTo(calque);
    }
    if (points.length > 1)
      L.polyline(points, { className: "course-trace", interactive: false }).addTo(calque);
    tous.push(...points);
    const dernier = points[points.length - 1];
    if (dernier !== undefined) precedent = dernier;
  }

  if (mode === "bilan") {
    const depart = tous[0];
    const arrivee = tous[tous.length - 1];
    if (depart !== undefined)
      L.circleMarker(depart, { radius: 6, className: "course-repere-depart" }).addTo(calque);
    if (arrivee !== undefined)
      L.circleMarker(arrivee, { radius: 8, className: "course-repere-arrivee" }).addTo(calque);
    if (tous.length > 1)
      map.fitBounds(L.latLngBounds(tous), { padding: [36, 36], maxZoom: 17 });
    else if (depart !== undefined) map.setView(depart, 16);
    return;
  }

  if (position !== null) {
    const ici: [number, number] = [position.lat, position.lon];
    L.circle(ici, {
      radius: position.precision,
      className: "course-precision",
      interactive: false,
    }).addTo(calque);
    L.circleMarker(ici, { radius: 8, className: "course-position", interactive: false }).addTo(
      calque
    );
    const zoom = centree.current ? map.getZoom() : 16;
    // La feuille du bas couvre la moitié basse : le joueur est placé au tiers haut.
    const decale = map.project(ici, zoom).add([0, map.getSize().y * 0.2]);
    map.setView(map.unproject(decale, zoom), zoom, { animate: centree.current });
    centree.current = true;
  }
}
