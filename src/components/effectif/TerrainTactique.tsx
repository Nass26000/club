import type { JoueurEffectif } from "@/lib/effectif/depot";
import {
  COLONNES,
  LIGNES,
  type RolesTactique,
} from "@/lib/effectif/tactique";
import type { Case } from "@/lib/effectif/types";
import { textes } from "@/textes/fr";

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
 * poste. En mode « zones », la grille du terrain s'affiche et la zone
 * d'activité du joueur choisi s'allume en vert ; le joueur choisi est en bleu
 * (le cyan de la charte), carte pleine.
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
    <div className="terrain-tactique relative overflow-hidden rounded-2xl border border-secondaire/25" data-test={test}>
      {zones === null ? null : (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 grid"
          style={{ gridTemplateColumns: `repeat(${COLONNES}, 1fr)`, gridTemplateRows: `repeat(${LIGNES}, 1fr)` }}
        >
          {Array.from({ length: COLONNES * LIGNES }, (_, index) => {
            const cle = `${index % COLONNES}:${Math.floor(index / COLONNES)}`;
            return (
              <span
                key={cle}
                // Sans fondu : la zone s'allume dès que le joueur est touché.
                className={`border border-texte/10 ${zones.has(cle) ? "bg-accent/45" : ""}`}
                data-test={zones.has(cle) ? "zone-active" : undefined}
              />
            );
          })}
        </div>
      )}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-texte/15" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-[14%] w-[52%] -translate-x-1/2 border border-t-0 border-texte/15" />
      <div aria-hidden className="pointer-events-none absolute bottom-0 left-1/2 h-[14%] w-[52%] -translate-x-1/2 border border-b-0 border-texte/15" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-[20%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-texte/15" />

      {positions.map((laCase, emplacement) => {
        const joueur = joueurParCase.get(emplacement);
        const role = roles[String(emplacement)];
        const choisi = selection === emplacement;
        const contenu = (
          <>
            <span className={`block truncate text-[11px] font-bold ${choisi ? "text-fond" : "text-texte"}`}>
              {joueur?.nom ?? textes.tactique.caseLibre}
            </span>
            {compact ? null : (
              <>
                <span className={`block truncate text-[10px] leading-tight ${choisi ? "text-fond" : "text-texte/85"}`}>
                  {role === undefined ? "" : textes.rolesTactiques[role.role as keyof typeof textes.rolesTactiques].nom}
                </span>
                <span className={`block truncate text-[10px] leading-tight ${choisi ? "text-fond/80" : "text-secondaire"}`}>
                  {role === undefined ? "" : textes.objectifsRole[role.objectif].nom}
                </span>
              </>
            )}
            <span className={`mt-0.5 block rounded-sm text-[10px] font-bold ${choisi ? "bg-fond text-cyan" : "bg-fond/70 text-accent"}`}>
              {laCase.poste}
            </span>
          </>
        );
        // Le joueur choisi : carte pleine, en bleu (le cyan de la charte), comme
        // sur la capture « Rôles ».
        const classes = `carte-tactique absolute flex -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg border px-1 py-1 text-center ${
          choisi ? "carte-tactique-choisie border-cyan bg-cyan ring-2 ring-cyan/50" : "border-texte/25 bg-carte/90"
        }`;
        // La carte reste entière dans le terrain : son centre ne s'approche pas
        // du bord de plus d'une demi-largeur de carte.
        const style = {
          left: `clamp(calc(var(--demi-carte) + 2px), ${laCase.x}%, calc(100% - var(--demi-carte) - 2px))`,
          top: `clamp(2.2rem, ${laCase.y}%, calc(100% - 2.2rem))`,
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
  );
}
