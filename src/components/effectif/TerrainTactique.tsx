import type { CSSProperties } from "react";

import { Portrait } from "@/components/PortraitJoueur";
import { TraceTerrain } from "@/components/Terrain";
import type { JoueurEffectif } from "@/lib/effectif/depot";
import {
  COLONNES,
  LIGNES,
  type RolesTactique,
} from "@/lib/effectif/tactique";
import type { Case } from "@/lib/effectif/types";
import { textes } from "@/textes/fr";

type CleRole = keyof typeof textes.rolesTactiques;

/** Le nom d'un rôle qui tient dans une carte du terrain : abrégé seulement s'il est trop long. */
function nomCourtDuRole(role: string): string {
  const courts: Readonly<Record<string, string>> = textes.rolesTactiquesCourts;
  return courts[role] ?? textes.rolesTactiques[role as CleRole].nom;
}

/**
 * Le joueur choisi à l'ouverture (capture « Rôles » : il y a toujours un
 * joueur sélectionné, et son rôle est expliqué) : le plus proche du rond
 * central, en général un milieu.
 */
export function joueurCentral(positions: readonly Case[]): number {
  let meilleur = 0;
  let distance = Number.POSITIVE_INFINITY;
  positions.forEach((laCase, emplacement) => {
    const ecart = (laCase.x - 50) ** 2 + (laCase.y - 50) ** 2;
    if (ecart < distance) {
      distance = ecart;
      meilleur = emplacement;
    }
  });
  return meilleur;
}

/**
 * Le terrain des onglets Tactique et Consignes (captures « OM DÉFAUT » et
 * « Rôles ») : une carte par case, posée à sa position TACTIQUE (approche
 * défensive et consignes appliquées), avec le nom, le rôle, l'objectif et le
 * poste. En mode « zones », la grille du terrain s'affiche (4 × 5, 20 zones
 * fabriquées ici, jamais une image) et la zone d'activité du joueur choisi
 * s'allume en vert ; le joueur choisi est en cyan, carte pleine (D113).
 */
export function TerrainTactique({
  positions,
  joueurParCase,
  roles,
  zones,
  selection,
  onChoisir,
  compact = false,
  test,
}: {
  positions: readonly Case[];
  joueurParCase: ReadonlyMap<number, JoueurEffectif>;
  roles: RolesTactique;
  /** La zone d'activité à allumer (clés « colonne:ligne ») ; `null` = pas de grille. */
  zones: ReadonlySet<string> | null;
  selection: number | null;
  onChoisir?: (emplacement: number) => void;
  compact?: boolean;
  test: string;
}) {
  return (
    <div className="terrain-tactique pelouse" data-test={test}>
      <TraceTerrain />
      {/* Tout se place dans la surface de jeu : les zones et les joueurs partagent le même repère. */}
      <div className="surface-jeu">
      {zones === null ? null : (
        <div
          aria-hidden
          className="grille-zones"
          style={{ "--colonnes": COLONNES, "--lignes": LIGNES } as CSSProperties}
          data-test="grille-zones"
        >
          {Array.from({ length: COLONNES * LIGNES }, (_, index) => {
            const cle = `${index % COLONNES}:${Math.floor(index / COLONNES)}`;
            const active = zones.has(cle);
            return (
              <span
                key={cle}
                className="zone-jeu"
                data-active={active ? "oui" : undefined}
                data-test={active ? "zone-active" : undefined}
              />
            );
          })}
        </div>
      )}

      {positions.map((laCase, emplacement) => {
        const joueur = joueurParCase.get(emplacement);
        const role = roles[String(emplacement)];
        const choisi = selection === emplacement;
        const contenu = (
          <>
            {/* La photo de la fiche (D116), au-dessus de la carte : elle ne cache aucun mot. */}
            {joueur === undefined || joueur.photo === null ? null : (
              <span className="photo-tactique" data-test="photo-terrain">
                <Portrait
                  joueur={{ prenom: joueur.prenom, nom: joueur.nom, numero: null, nationalite: null, photo: joueur.photo }}
                  taille="petit"
                />
              </span>
            )}
            <span className="nom-tactique block truncate">
              {joueur?.nom ?? textes.tactique.caseLibre}
            </span>
            {compact ? null : (
              <>
                <span className="detail-tactique block truncate">
                  {role === undefined ? "" : nomCourtDuRole(role.role)}
                </span>
                <span className="detail-tactique block truncate">
                  {role === undefined ? "" : textes.objectifsRole[role.objectif].nom}
                </span>
              </>
            )}
            <span className="poste-tactique">{laCase.poste}</span>
          </>
        );
        const classes = `carte-tactique absolute flex -translate-x-1/2 -translate-y-1/2 flex-col px-1 pt-1.5 pb-1 text-center ${
          choisi ? "carte-tactique-choisie" : ""
        }`;
        // La carte reste entière dans le terrain : son centre ne s'approche pas
        // du bord de plus d'une demi-largeur de carte.
        const style = {
          left: `clamp(var(--demi-carte), ${laCase.x}%, calc(100% - var(--demi-carte)))`,
          // Plus de place en haut quand une photo dépasse de la carte.
          top: `clamp(${joueur === undefined || joueur.photo === null ? "2rem" : "3.4rem"}, ${laCase.y}%, calc(100% - 2rem))`,
          // Le plus bas passe devant : la photo du gardien reste entière entre ses défenseurs.
          zIndex: choisi ? 200 : Math.round(laCase.y) + 1,
        };
        return onChoisir === undefined ? (
          <span key={emplacement} className={classes} style={style} data-test="carte-tactique">
            {contenu}
          </span>
        ) : (
          <button
            key={emplacement}
            type="button"
            className={classes}
            style={style}
            // Choisi dès l'appui (pas au relâché) : la zone s'allume sous le
            // doigt, où qu'on touche la case. `onClick` reste pour le clavier.
            onPointerDown={(evenement) => {
              if (evenement.button === 0) onChoisir(emplacement);
            }}
            onClick={() => onChoisir(emplacement)}
            aria-pressed={choisi}
            aria-label={`${joueur === undefined ? textes.tactique.caseLibre : `${joueur.prenom} ${joueur.nom}`} · ${laCase.poste}`}
            data-test="carte-tactique"
          >
            {contenu}
          </button>
        );
      })}
      </div>
    </div>
  );
}
