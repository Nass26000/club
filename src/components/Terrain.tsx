/**
 * Le tracé d'un terrain de football (D113), une seule fois pour toute
 * l'application : composition, tactique, consignes, postes, vue par lignes.
 *
 * Terrain entier, vu de dessus, l'attaque en haut. Les proportions suivent un
 * vrai terrain de 105 × 68 m : surface de réparation 40,3 × 16,5 m, surface de
 * but 18,3 × 5,5 m, point de penalty à 11 m, rond central de 9,15 m de rayon.
 * Les cages sont un peu élargies, sinon on ne les verrait pas sur un téléphone.
 *
 * Décor seulement (`aria-hidden`) : les zones et les joueurs sont de vrais
 * éléments posés par-dessus, dans `.surface-jeu` (mêmes marges que ce tracé).
 */
const L = 750;
const H = 1000;
/** Les marges d'herbe autour des lignes : 4 % en largeur, 3,6 % en hauteur. */
const X = 30;
const Y = 36;
const LARGEUR = L - 2 * X;
const HAUTEUR = H - 2 * Y;
const largeur = (metres: number) => (metres / 68) * LARGEUR;
const hauteur = (metres: number) => (metres / 105) * HAUTEUR;
const MILIEU = L / 2;
const ROND = 88;

function MoitieDeTerrain() {
  const surface = { l: largeur(40.3), h: hauteur(16.5) };
  const but = { l: largeur(18.3), h: hauteur(5.5) };
  const penalty = Y + hauteur(11);
  // L'arc : la part du rond de 9,15 m autour du penalty qui dépasse de la surface.
  const depasse = Y + surface.h - penalty;
  const demiArc = Math.sqrt(ROND * ROND - depasse * depasse);
  const cage = { l: 112, h: 25 };
  return (
    <>
      <rect x={MILIEU - surface.l / 2} y={Y} width={surface.l} height={surface.h} />
      <rect x={MILIEU - but.l / 2} y={Y} width={but.l} height={but.h} />
      <path
        d={`M${MILIEU - demiArc} ${Y + surface.h}A${ROND} ${ROND} 0 0 0 ${MILIEU + demiArc} ${Y + surface.h}`}
      />
      <circle cx={MILIEU} cy={penalty} r="2.5" fill="currentColor" />
      <path d={`M${X} ${Y + 20}A20 20 0 0 0 ${X + 20} ${Y}`} />
      <path d={`M${L - X - 20} ${Y}A20 20 0 0 0 ${L - X} ${Y + 20}`} />
      {/* La cage et son filet. */}
      <g strokeWidth="1" opacity="0.7">
        {Array.from({ length: 11 }, (_, i) => (
          <path key={i} d={`M${MILIEU - cage.l / 2 + (i * cage.l) / 10} ${Y - cage.h}V${Y}`} />
        ))}
        {[8, 16].map((y) => (
          <path key={y} d={`M${MILIEU - cage.l / 2} ${Y - y}H${MILIEU + cage.l / 2}`} />
        ))}
      </g>
      <path
        d={`M${MILIEU - cage.l / 2} ${Y}v${-cage.h}h${cage.l}v${cage.h}`}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
    </>
  );
}

export function TraceTerrain({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${L} ${H}`}
      preserveAspectRatio="none"
      className={`trace-terrain ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      aria-hidden="true"
    >
      <rect x={X} y={Y} width={LARGEUR} height={HAUTEUR} />
      <path d={`M${X} ${H / 2}H${L - X}`} />
      <circle cx={MILIEU} cy={H / 2} r={ROND} />
      <circle cx={MILIEU} cy={H / 2} r="4" fill="currentColor" />
      <MoitieDeTerrain />
      <g transform={`rotate(180 ${MILIEU} ${H / 2})`}>
        <MoitieDeTerrain />
      </g>
    </svg>
  );
}
