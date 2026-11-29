import type { Disponibilite, StyleJeu } from "@/lib/effectif/types";
import { textes } from "@/textes/fr";

/**
 * Les petits pictogrammes des cartes : forme, moral, disponibilité, styles de
 * jeu. Tous dessinés en SVG, aux couleurs de la charte : rien à télécharger,
 * net à toutes les tailles. Un état « non renseigné » est dessiné en gris,
 * jamais remplacé par une valeur par défaut.
 */

const COULEUR_NIVEAU: Record<number, string> = {
  1: "text-erreur",
  2: "text-incertain",
  3: "text-secondaire",
  4: "text-accent",
  5: "text-accent",
};

/** La forme : une flèche, de la chute (1) à la montée franche (5). */
export function IconeForme({ niveau, taille = 14 }: { niveau: number | null; taille?: number }) {
  const angle = niveau === null ? 0 : [90, 45, 0, -45, -90][niveau - 1] ?? 0;
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 16 16"
      className={niveau === null ? "text-secondaire/50" : COULEUR_NIVEAU[niveau]}
      role="img"
      aria-label={
        niveau === null
          ? `${textes.module.forme} : ${textes.module.nonRenseigne}`
          : `${textes.module.forme} : ${textes.niveaux[niveau as 1 | 2 | 3 | 4 | 5]}`
      }
    >
      <g transform={`rotate(${angle} 8 8)`}>
        <path d="M2 8h10M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** Le moral : un visage, de la bouche tombante (1) au grand sourire (5). */
export function IconeMoral({ niveau, taille = 14 }: { niveau: number | null; taille?: number }) {
  const courbe = niveau === null ? 0 : (niveau - 3) * 1.6;
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 16 16"
      className={niveau === null ? "text-secondaire/50" : COULEUR_NIVEAU[niveau]}
      role="img"
      aria-label={
        niveau === null
          ? `${textes.module.moral} : ${textes.module.nonRenseigne}`
          : `${textes.module.moral} : ${textes.niveaux[niveau as 1 | 2 | 3 | 4 | 5]}`
      }
    >
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <circle cx="5.6" cy="6.3" r="1" fill="#050A09" />
      <circle cx="10.4" cy="6.3" r="1" fill="#050A09" />
      <path d={`M4.8 10 Q8 ${10 + courbe} 11.2 10`} fill="none" stroke="#050A09" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

const COULEUR_DISPO: Record<Disponibilite, string> = {
  disponible: "text-accent",
  reprise: "text-incertain",
  blesse: "text-erreur",
  malade: "text-erreur",
  suspendu: "text-erreur",
  absent: "text-incertain",
};

/** La disponibilité : une pastille cochée, une croix, ou une horloge (reprise). */
export function IconeDisponibilite({
  disponibilite,
  taille = 14,
}: {
  disponibilite: Disponibilite | null;
  taille?: number;
}) {
  const libelle =
    disponibilite === null ? textes.module.nonRenseigne : textes.disponibilites[disponibilite];
  const couleur = disponibilite === null ? "text-secondaire/50" : COULEUR_DISPO[disponibilite];
  return (
    <svg width={taille} height={taille} viewBox="0 0 16 16" className={couleur} role="img" aria-label={`${textes.module.disponibilite} : ${libelle}`}>
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      {disponibilite === "disponible" ? (
        <path d="M4.6 8.2 7 10.5l4.4-4.6" fill="none" stroke="#050A09" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      ) : disponibilite === "reprise" || disponibilite === "absent" ? (
        <path d="M8 4.5V8l2.4 1.6" fill="none" stroke="#050A09" strokeWidth="1.6" strokeLinecap="round" />
      ) : disponibilite === null ? (
        <path d="M5 8h6" stroke="#050A09" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <path d="m5.4 5.4 5.2 5.2m0-5.2-5.2 5.2" stroke="#050A09" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** Un dessin par style de jeu, dans un losange comme sur la capture. */
const DESSINS: Record<StyleJeu, string> = {
  frappe_puissante: "M7 15a3 3 0 1 0 0.01 0M10 13l5-5M12 8h3v3",
  frappe_de_loin: "M5 15a2 2 0 1 0 0.01 0M8 14h9M14 11l3 3-3 3",
  tir_enroule: "M6 15a2 2 0 1 0 0.01 0M8 13c3-6 7-6 9-2M15 9l2 2-2.5 1",
  jeu_de_tete: "M12 6a2.5 2.5 0 1 0 0.01 0M12 9v4M9 17l3-4 3 4M16 5a1.5 1.5 0 1 0 0.01 0",
  passe_longue: "M5 16c4-8 10-8 14 0M17 13l2 3-3.5 0",
  passe_en_profondeur: "M6 17 17 6M13 6h4v4M8 9l2 2",
  centre: "M5 7h4v10M9 17c3-3 6-5 10-6",
  premier_controle: "M12 14a3 3 0 1 0 0.01 0M7 9l3 2M17 9l-3 2",
  dribble_court: "M6 16c2-2 2-6 6-6s4 4 6 2M12 15a1.6 1.6 0 1 0 0.01 0",
  conduite_rapide: "M12 15a2.5 2.5 0 1 0 0.01 0M4 9h6M5 12h4M6 15h2",
  pressing: "M6 12h5M13 12h5M9 9l-3 3 3 3M15 9l3 3-3 3",
  tacle: "M5 16h9l4-3M8 10a2 2 0 1 0 0.01 0M10 12l3 4",
  interception: "M5 12h14M12 6v12M9 9l6 6",
  duel_aerien: "M9 7a2 2 0 1 0 0.01 0M15 7a2 2 0 1 0 0.01 0M12 4a1.4 1.4 0 1 0 0.01 0M9 10v6M15 10v6",
  endurance: "M12 6v12M8 10l4-4 4 4M8 18h8",
  puissance: "M8 18V9l4-3 4 3v9M10 12h4",
  vitesse: "M13 4 7 13h4l-1 7 6-9h-4z",
  relance: "M6 17a2 2 0 1 0 0.01 0M8 15 17 7M14 7h3v3",
  sortie_aerienne: "M12 8a2 2 0 1 0 0.01 0M7 6l3 4M17 6l-3 4M12 11v6",
  arret_reflexe: "M7 7h10v10H7zM12 9v3M10 14h4",
};

export function PictoStyle({ style, actif = true }: { style: StyleJeu; actif?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-full" aria-hidden>
      <path
        d="M12 1.5 22.5 12 12 22.5 1.5 12z"
        className={actif ? "fill-texte" : "fill-transparent"}
        stroke="currentColor"
        strokeWidth="1"
      />
      <path
        d={DESSINS[style]}
        fill="none"
        className={actif ? "stroke-fond" : "stroke-secondaire"}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(2.4 2.4) scale(0.8)"
      />
    </svg>
  );
}
