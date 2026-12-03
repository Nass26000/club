import { formaterDateCourte } from "@/lib/affichage";
import { formaterNombre } from "@/lib/metier";
import { geometriePoids, type PointPoids } from "@/lib/sante/calculs";
import { textes } from "@/textes/fr";

const T = textes.sante.poids;

const LARGEUR = 320;
const GAUCHE = 44;
const DROITE = 18;
const HAUT = 22;
const BAS = 22;
const HAUTEUR = 170;

/**
 * La courbe du poids (D83) : une pesée par point, l'IMC de chaque pesée écrit
 * au-dessus (quand la taille est connue). Des mesures brutes : ni zone, ni
 * couleur de jugement.
 */
export function CourbePoids({ points }: { points: readonly PointPoids[] }) {
  const largeurUtile = LARGEUR - GAUCHE - DROITE;
  const hauteurUtile = HAUTEUR - HAUT - BAS;
  const { points: places, haut, bas } = geometriePoids(points, largeurUtile, hauteurUtile);
  if (places.length === 0) return null;
  const ligne = places.map((p) => `${p.x},${p.y}`).join(" ");
  // Pas plus de cinq dates sous l'axe : au-delà, elles se chevauchent.
  const ecartDates = Math.ceil(points.length / 5);

  return (
    <figure className="mt-3" data-test="courbe-poids">
      <svg viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} className="w-full" role="img" aria-label={T.courbe}>
        {[
          { y: 0, valeur: haut },
          { y: hauteurUtile, valeur: bas },
        ].map((repere) => (
          <g key={repere.y} transform={`translate(0 ${HAUT + repere.y})`}>
            <line x1={GAUCHE} x2={LARGEUR - DROITE} className="stroke-texte/15" strokeDasharray="3 4" />
            <text x={GAUCHE - 6} y={3} textAnchor="end" className="fill-secondaire text-[9px] tabular-nums">
              {formaterNombre(repere.valeur)} {T.kg}
            </text>
          </g>
        ))}
        <g transform={`translate(${GAUCHE} ${HAUT})`}>
          {places.length > 1 ? (
            <polyline
              points={ligne}
              fill="none"
              className="stroke-accent"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null}
          {places.map((place, index) => {
            const point = points[index];
            if (point === undefined) return null;
            const dernier = index === places.length - 1;
            return (
              <g key={point.jour} data-test="point-poids">
                <circle
                  cx={place.x}
                  cy={place.y}
                  r={dernier ? 4.5 : 3.2}
                  className={dernier ? "fill-accent stroke-fond" : "fill-accent"}
                  strokeWidth="1.5"
                />
                {point.imc === null ? null : (
                  <text
                    x={place.x}
                    y={place.y - 9}
                    textAnchor="middle"
                    className={`text-[9px] font-bold tabular-nums ${dernier ? "fill-accent" : "fill-texte/80"}`}
                    data-test="imc-point"
                  >
                    {formaterNombre(point.imc, 1)}
                  </text>
                )}
                {index % ecartDates === 0 || dernier ? (
                  <text
                    x={place.x}
                    y={hauteurUtile + 16}
                    textAnchor="middle"
                    className="fill-secondaire text-[9px]"
                  >
                    {formaterDateCourte(point.jour)}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      </svg>
    </figure>
  );
}
