import { libellePoste } from "@/lib/affichage";
import { POSTES, type Poste } from "@/lib/joueurs/types";

/** La hauteur de chaque ligne sur un demi-terrain vu de face (attaque en haut). */
const HAUTEUR: Record<Poste, number> = {
  gardien: 112,
  defenseur: 86,
  milieu: 56,
  attaquant: 26,
};

/**
 * Les postes du joueur sur un petit terrain (D78), à la place du radar de la
 * maquette (interdit : CLAUDE.md). Une ligne allumée = un poste qu'il tient.
 */
export function TerrainPostes({ postes }: { postes: readonly Poste[] }) {
  return (
    <svg viewBox="0 0 120 128" className="w-full" aria-hidden="true" data-test="terrain-postes">
      <rect
        x="3"
        y="3"
        width="114"
        height="122"
        rx="6"
        className="fill-accent/5 stroke-texte/25"
        strokeWidth="1.2"
      />
      <line x1="3" y1="64" x2="117" y2="64" className="stroke-texte/20" strokeWidth="1" />
      <circle cx="60" cy="64" r="13" fill="none" className="stroke-texte/20" strokeWidth="1" />
      <rect x="32" y="3" width="56" height="18" fill="none" className="stroke-texte/20" />
      <rect x="32" y="107" width="56" height="18" fill="none" className="stroke-texte/20" />

      {POSTES.map((poste) => {
        const tenu = postes.includes(poste);
        const y = HAUTEUR[poste];
        return (
          <g key={poste}>
            {tenu ? (
              <ellipse cx="60" cy={y} rx="40" ry="9" className="fill-accent/20" />
            ) : null}
            <circle
              cx="60"
              cy={y}
              r={tenu ? 4 : 2.5}
              className={tenu ? "fill-accent" : "fill-secondaire/60"}
            />
            <text
              x="60"
              y={y - 7}
              textAnchor="middle"
              className={`text-[8px] ${tenu ? "fill-texte font-semibold" : "fill-secondaire/70"}`}
            >
              {libellePoste(poste)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
