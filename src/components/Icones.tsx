import { useId } from "react";

import type { Categorie } from "@/lib/exercices/types";
import { textes } from "@/textes/fr";

/**
 * Les dessins propres à CLUB XI (D77) : le ballon, le trait lumineux du logo et
 * les vignettes des exercices. Les autres icônes viennent de `Pictos.tsx` (Phosphor, D90).
 *
 * Tous les dessins sont en `currentColor` : leur couleur vient de la classe
 * Tailwind posée dessus, donc de la charte. Ils sont décoratifs (aria-hidden) :
 * le texte à côté dit déjà ce qu'ils montrent.
 */

/** Un ballon de football, au trait, à la taille du texte. */
export function Ballon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7.2l4 2.9-1.5 4.7h-5L8 10.1z" fill="currentColor" />
      <path
        d="M12 7.2V2.6M16 10.1l4.4-1.4M14.5 14.8l2.8 3.8M9.5 14.8l-2.8 3.8M8 10.1L3.6 8.7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** La marque d'un rendez-vous : un ballon violet pour un match, une pastille verte sinon (D113). */
export function MarqueEvenement({ type }: { type: "match" | "seance" }) {
  return (
    <span className={`tuile-titre ${type === "match" ? "tuile-violette" : ""}`} aria-hidden="true">
      {type === "match" ? (
        <Ballon className="size-6" />
      ) : (
        <span className="pastille-entrainement" />
      )}
    </span>
  );
}

/**
 * Le logo de l'application (D82, d'après le modèle de Nassim) : « CLUB XI » en
 * blanc, italique très gras, et une virgule verte qui entoure « XI » — un arc
 * au-dessus à droite, un arc en dessous à gauche. Le texte vient de `fr.ts`.
 */
export function LogoClubXI() {
  return (
    <span className="logo-club-xi">
      <span>{textes.application.marque}</span>
      <span className="logo-xi">
        <svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true" className="text-accent">
          {/* L'arc du haut : fin au-dessus du X, épais en haut à droite, fin le long du I. */}
          <path
            d="M32 14C55 2 84-4 95 6c7 7 2 18-9 32 7-13 8-23 3-27-9-7-31-5-57 3z"
            fill="currentColor"
          />
          {/* L'arc du bas : fin à gauche du X, épais dessous, fin vers la droite. */}
          <path
            d="M24 27C8 38 6 58 26 64c20 6 48-2 70-14-24 8-50 12-64 8-14-4-16-16-8-31z"
            fill="currentColor"
          />
        </svg>
        <span className="relative">{textes.application.marqueAccent}</span>
      </span>
    </span>
  );
}

/**
 * Le cercle XI (D81, redessiné par D113) : un anneau de métal, un disque de
 * verre noir, « XI » en blanc, une virgule orange au-dessus et une verte en
 * dessous. Le modèle de Nassim, avec le relief et la lumière des maquettes.
 */
export function LogoCercle() {
  const id = useId();
  const metal = `${id}-metal`;
  const verre = `${id}-verre`;
  const halo = `${id}-halo`;
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full">
      <defs>
        <linearGradient id={metal} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="var(--texte)" />
          <stop offset="0.3" stopColor="var(--secondaire)" />
          <stop offset="0.5" stopColor="var(--texte)" />
          <stop offset="0.74" stopColor="var(--secondaire)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--texte)" />
        </linearGradient>
        <radialGradient id={verre} cx="0.5" cy="0.12" r="1">
          <stop offset="0" stopColor="var(--texte)" stopOpacity="0.26" />
          <stop offset="0.4" stopColor="var(--carte)" />
          <stop offset="1" stopColor="var(--fond)" />
        </radialGradient>
        <radialGradient id={halo}>
          <stop offset="0.55" stopColor="var(--accent)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0.36" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="49" fill={`url(#${metal})`} />
      <circle cx="50" cy="50" r="44.6" fill="var(--fond)" />
      <circle cx="50" cy="50" r="42.6" fill={`url(#${verre})`} />
      <circle cx="50" cy="50" r="42.6" fill={`url(#${halo})`} />
      <circle cx="50" cy="50" r="42.6" fill="none" className="stroke-accent" strokeWidth="1.5" />
      {/* Les deux virgules : fines aux bouts, épaisses au milieu. */}
      <path className="fill-incertain" d="M19 43C31 25 57 17 77 25c8 3 10 10 5 18 1-8-2-11-8-13-19-6-39 0-55 13z" />
      <path className="fill-accent" d="M22 56c-2 13 8 22 24 21 15-1 27-9 34-20-9 8-21 14-34 15-13 1-21-5-24-16z" />
      <text
        x="49"
        y="61"
        textAnchor="middle"
        className="fill-texte"
        fontFamily="var(--police-titre)"
        fontSize="32"
        fontWeight="900"
        fontStyle="italic"
      >
        {textes.application.marqueAccent}
      </text>
    </svg>
  );
}

/* ---- Les vignettes d'exercice : un dessin de terrain par catégorie. ---- */

function Plot({ x, y }: { x: number; y: number }) {
  return <path d={`M${x} ${y - 9}l5 11h-10z`} fill="currentColor" />;
}

function Joueur({ x, y, plein = true }: { x: number; y: number; plein?: boolean }) {
  return (
    <circle
      cx={x}
      cy={y}
      r="4"
      fill={plein ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.6"
    />
  );
}

function PetitBallon({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r="3" fill="none" stroke="currentColor" strokeWidth="1.6" />;
}

function Fleche({ d, pointe }: { d: string; pointe: string }) {
  return (
    <path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeDasharray="4 3"
      strokeLinecap="round"
      markerEnd={`url(#${pointe})`}
    />
  );
}

function But({ x, y, largeur = 34 }: { x: number; y: number; largeur?: number }) {
  return (
    <path
      d={`M${x} ${y + 12}V${y}h${largeur}v12`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  );
}

/** `p` : l'identifiant de la pointe de flèche, propre à chaque vignette. */
const DESSINS: Record<Categorie, (p: string) => React.ReactNode> = {
  echauffement: (p) => (
    <>
      <Plot x={22} y={56} />
      <Plot x={46} y={40} />
      <Plot x={70} y={56} />
      <Plot x={94} y={40} />
      <Fleche d="M12 66C30 30 40 70 58 46s28 4 50-14" pointe={p} />
    </>
  ),
  technique: (p) => (
    <>
      <Plot x={40} y={34} />
      <Plot x={62} y={58} />
      <Plot x={84} y={34} />
      <Joueur x={18} y={50} />
      <PetitBallon x={27} y={56} />
      <Fleche d="M30 58c10 0 14-22 22-16s8 24 20 18 10-24 22-20" pointe={p} />
    </>
  ),
  tactique: (p) => (
    <>
      <Joueur x={28} y={26} />
      <Joueur x={28} y={56} />
      <Joueur x={60} y={40} />
      <Joueur x={46} y={40} plein={false} />
      <Joueur x={80} y={26} plein={false} />
      <Joueur x={92} y={54} />
      <Fleche d="M32 28l24 10" pointe={p} />
      <Fleche d="M64 42l24 10" pointe={p} />
    </>
  ),
  physique: (p) => (
    <>
      <path
        d="M20 30h80M20 50h80M20 30v20M36 30v20M52 30v20M68 30v20M84 30v20M100 30v20"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="none"
      />
      <Fleche d="M14 62h92" pointe={p} />
    </>
  ),
  jeux_reduits: () => (
    <>
      <rect x="14" y="14" width="92" height="52" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.7" />
      <path d="M60 14v52" stroke="currentColor" strokeWidth="1.2" opacity="0.6" />
      <Joueur x={34} y={30} />
      <Joueur x={40} y={52} />
      <Joueur x={78} y={30} plein={false} />
      <Joueur x={84} y={50} plein={false} />
      <PetitBallon x={60} y={40} />
    </>
  ),
  finition: (p) => (
    <>
      <But x={43} y={12} />
      <Joueur x={44} y={60} />
      <PetitBallon x={54} y={56} />
      <Fleche d="M56 52l6-30" pointe={p} />
    </>
  ),
  gardiens: (p) => (
    <>
      <But x={35} y={22} largeur={50} />
      <Joueur x={60} y={30} />
      <path d="M44 22c4-8 28-8 32 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="4 3" />
      <PetitBallon x={88} y={60} />
      <Fleche d="M86 57L66 36" pointe={p} />
    </>
  ),
  recuperation: () => (
    <>
      <path
        d="M10 44h22l6-12 8 24 8-18 6 6h50"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="60" cy="40" r="22" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.5" />
    </>
  ),
};

/** La vignette dessinée d'un exercice, selon sa catégorie. */
export function VignetteExercice({
  categorie,
  className = "h-20 w-28",
}: {
  categorie: Categorie;
  className?: string;
}) {
  // Un identifiant par vignette : des dizaines de cartes sur la même page.
  const pointe = `pointe${useId().replaceAll(":", "")}`;
  return (
    <div className={`vignette-exercice shrink-0 ${className}`} aria-hidden="true">
      <svg viewBox="0 0 120 80" className="size-full text-accent" preserveAspectRatio="xMidYMid meet">
        <defs>
          <marker id={pointe} viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0 0l8 4-8 4z" fill="currentColor" />
          </marker>
        </defs>
        {/* Les lignes du terrain, à peine visibles. */}
        <g stroke="currentColor" strokeWidth="1" fill="none" opacity="0.18">
          <path d="M60 0v80" />
          <circle cx="60" cy="40" r="14" />
        </g>
        <g style={{ filter: "drop-shadow(0 0 3px currentColor)" }}>{DESSINS[categorie](pointe)}</g>
      </svg>
    </div>
  );
}
