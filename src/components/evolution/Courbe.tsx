import { useId } from "react";

import { formaterDateCourte } from "@/lib/affichage";
import { geometrieCourbe } from "@/lib/evolution/calculs";
import type { TestSuivi } from "@/lib/evolution/types";
import { formaterNombre } from "@/lib/metier";

const LARGEUR = 320;
const GAUCHE = 50;
const HAUT = 12;
const DROITE = 14;
const BAS = 24;

/**
 * La courbe d'UN test (D78) : des mesures brutes, chacune avec sa barre
 * d'erreur (± l'erreur type). Meilleur en haut : pour un temps, l'axe est
 * retourné. Jamais de note, jamais deux versions sur la même courbe (la courbe
 * reçoit un seul test, donc une seule version).
 */
export function Courbe({
  test,
  hauteur = 150,
}: {
  test: Pick<TestSuivi, "mesures" | "sens" | "erreurType" | "decimales" | "unite">;
  hauteur?: number;
}) {
  const degrade = `aire${useId().replaceAll(":", "")}`;
  const largeurUtile = LARGEUR - GAUCHE - DROITE;
  const hauteurUtile = hauteur - HAUT - BAS;
  const { points, valeurEnHaut, valeurEnBas } = geometrieCourbe(
    test,
    largeurUtile,
    hauteurUtile
  );
  if (points.length === 0) return null;

  const ligne = points.map((point) => `${point.x},${point.y}`).join(" ");
  const premier = points[0];
  const dernier = points.at(-1);
  const aire =
    premier === undefined || dernier === undefined
      ? ""
      : `M${premier.x},${hauteurUtile} L${ligne.replaceAll(" ", " L")} L${dernier.x},${hauteurUtile} Z`;
  const milieu = (valeurEnHaut + valeurEnBas) / 2;

  return (
    <svg
      viewBox={`0 0 ${LARGEUR} ${hauteur}`}
      className="w-full"
      aria-hidden="true"
      data-test="courbe"
    >
      <defs>
        <linearGradient id={degrade} x1="0" y1="0" x2="0" y2="1" className="text-accent">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.45" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Les repères de l'axe : haut, milieu, bas. */}
      {[
        { y: 0, valeur: valeurEnHaut },
        { y: hauteurUtile / 2, valeur: milieu },
        { y: hauteurUtile, valeur: valeurEnBas },
      ].map((repere) => (
        <g key={repere.y} transform={`translate(0 ${HAUT + repere.y})`}>
          <line
            x1={GAUCHE}
            x2={LARGEUR - DROITE}
            className="stroke-texte/15"
            strokeDasharray="3 4"
          />
          <text
            x={GAUCHE - 6}
            y={3}
            textAnchor="end"
            className="fill-secondaire text-[9px] tabular-nums"
          >
            {formaterNombre(repere.valeur, test.decimales)} {test.unite}
          </text>
        </g>
      ))}

      <g transform={`translate(${GAUCHE} ${HAUT})`}>
        {points.length > 1 ? <path d={aire} fill={`url(#${degrade})`} /> : null}
        {points.map((point, index) => (
          <line
            key={`barre-${index}`}
            x1={point.x}
            x2={point.x}
            y1={point.yHaut}
            y2={point.yBas}
            className="stroke-texte/55"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        ))}
        {points.length > 1 ? (
          <polyline
            points={ligne}
            fill="none"
            className="stroke-accent"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ) : null}
        {points.map((point, index) => (
          <circle
            key={`point-${index}`}
            cx={point.x}
            cy={point.y}
            r={index === points.length - 1 ? 4.5 : 3.2}
            className={index === points.length - 1 ? "fill-accent stroke-fond" : "fill-accent"}
            strokeWidth="1.5"
          />
        ))}
        {points.map((point, index) => (
          <text
            key={`date-${index}`}
            x={point.x}
            y={hauteurUtile + 17}
            textAnchor="middle"
            className="fill-secondaire text-[9px]"
          >
            {formaterDateCourte(point.date)}
          </text>
        ))}
      </g>
    </svg>
  );
}

/** Une petite courbe sans axe, pour les cartes « en un coup d'œil ». */
export function MiniCourbe({
  test,
}: {
  test: Pick<TestSuivi, "mesures" | "sens" | "erreurType">;
}) {
  const { points } = geometrieCourbe(test, 96, 26);
  if (points.length < 2) return null;
  const ligne = points.map((point) => `${point.x},${point.y}`).join(" ");
  const dernier = points.at(-1);
  return (
    <svg viewBox="-3 -3 102 32" className="h-8 w-full" aria-hidden="true" data-test="mini-courbe">
      <polyline
        points={ligne}
        fill="none"
        className="stroke-accent"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {dernier === undefined ? null : (
        <circle cx={dernier.x} cy={dernier.y} r="2.8" className="fill-accent" />
      )}
    </svg>
  );
}
