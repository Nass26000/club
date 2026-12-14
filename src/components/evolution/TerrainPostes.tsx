import { Portrait } from "@/components/PortraitJoueur";
import { TraceTerrain } from "@/components/Terrain";
import { libellePoste } from "@/lib/affichage";
import { POSTES, type Poste } from "@/lib/joueurs/types";

/** La hauteur de chaque ligne sur un demi-terrain vu de face (attaque en haut). */
const HAUTEUR: Record<Poste, number> = {
  gardien: 143,
  defenseur: 112,
  milieu: 74,
  attaquant: 34,
};

/**
 * Les postes du joueur sur un petit terrain (D78), à la place du radar de la
 * maquette (interdit : CLAUDE.md). Une ligne allumée = un poste qu'il tient.
 * Sa photo, s'il en a une, est posée sur son premier poste (D116).
 */
export function TerrainPostes({
  joueur,
}: {
  joueur: { prenom: string; nom: string; photo: string | null; postes: readonly Poste[] };
}) {
  const { postes } = joueur;
  const principal = joueur.photo === null ? undefined : postes[0];
  return (
    <div className="pelouse mx-auto aspect-[3/4] w-full max-w-64" aria-hidden="true" data-test="terrain-postes">
    <TraceTerrain className="opacity-60" />
    <svg viewBox="0 0 120 160" className="absolute inset-0 z-1 size-full">
      {POSTES.map((poste) => {
        const tenu = postes.includes(poste);
        const y = HAUTEUR[poste];
        return (
          <g key={poste}>
            {tenu ? (
              <ellipse cx="60" cy={y} rx="46" ry="13" className="fill-accent/50" />
            ) : null}
            <circle
              cx="60"
              cy={y}
              r={tenu ? 4.5 : 3}
              className={tenu ? "fill-texte" : "fill-texte/55"}
            />
            <text
              x="60"
              y={poste === principal ? y - 18 : y - 8}
              textAnchor="middle"
              className={`text-[10px] ${tenu ? "fill-texte font-bold" : "fill-texte/75 font-medium"}`}
            >
              {libellePoste(poste)}
            </text>
          </g>
        );
      })}
    </svg>
    {principal === undefined ? null : (
      <span
        className="photo-poste"
        style={{ top: `${(HAUTEUR[principal] / 160) * 100}%` }}
        data-test="photo-terrain"
      >
        <Portrait joueur={{ ...joueur, numero: null, nationalite: null }} taille="petit" />
      </span>
    )}
    </div>
  );
}
