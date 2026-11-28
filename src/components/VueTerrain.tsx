import Link from "next/link";

import type { Poste } from "@/lib/joueurs/types";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

export type JoueurSurLeTerrain = {
  id: string;
  nom: string;
  numero: number | null;
  postes: readonly string[];
  /** Une ligne sous le nom : une mesure, un taux de présence, des minutes… */
  detail?: string;
  /** Met la carte en avant : le joueur dont c'est la fiche, par exemple. */
  enAvant?: boolean;
};

/**
 * La vue terrain : les joueurs posés sur un terrain, par ligne.
 *
 * Reprise de la mise en page des captures du 27 novembre. Une différence de
 * fond, et elle est volontaire : **la position vient du POSTE du joueur, pas
 * d'un dispositif tactique**. CLUB XI ne gère pas de tactique (hors périmètre,
 * PRD §5), et faire semblant d'en gérer une avec un 4-3-3 figé donnerait une
 * fausse idée de ce que l'application sait.
 *
 * Un joueur sans poste renseigné n'est pas placé au hasard au milieu : il est
 * listé à part, sous le terrain, pour qu'on voie qu'il manque une information.
 */
export function VueTerrain({
  joueurs,
  lien,
}: {
  joueurs: readonly JoueurSurLeTerrain[];
  /** Où mène une carte. Sans lien, les cartes ne sont pas cliquables. */
  lien?: (joueurId: string) => string;
}) {
  // De haut en bas, comme sur la capture : l'attaque en haut, le but en bas.
  const lignes: { poste: Poste; joueurs: JoueurSurLeTerrain[] }[] = (
    ["attaquant", "milieu", "defenseur", "gardien"] as const
  ).map((poste) => ({
    poste,
    joueurs: joueurs.filter((joueur) => premierPoste(joueur.postes) === poste),
  }));

  const sansPoste = joueurs.filter((joueur) => premierPoste(joueur.postes) === null);

  return (
    <div data-test="vue-terrain">
      {/* Le terrain : des lignes blanches discrètes, rien de décoratif. */}
      <div className="rounded-2xl border border-secondaire/20 bg-carte p-3">
        <div className="relative space-y-3 rounded-xl border border-secondaire/25 px-2 py-4">
          {/* Rond central et surface, en très discret. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-secondaire/20"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 size-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-secondaire/20"
          />

          {lignes.map((ligne) =>
            ligne.joueurs.length === 0 ? null : (
              <div
                key={ligne.poste}
                className="relative flex flex-wrap items-stretch justify-center gap-2"
                data-test={`ligne-${ligne.poste}`}
              >
                {ligne.joueurs.map((joueur) => (
                  <CarteTerrain
                    key={joueur.id}
                    joueur={joueur}
                    href={lien?.(joueur.id)}
                  />
                ))}
              </div>
            )
          )}
        </div>
      </div>

      {sansPoste.length === 0 ? null : (
        <section className="panneau mt-3" data-test="sans-poste">
          <h3 className="text-sm font-semibold text-texte">{textes.terrain.sansPoste}</h3>
          <p className="mt-1 text-xs text-secondaire">{textes.terrain.sansPosteAide}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {sansPoste.map((joueur) => (
              <CarteTerrain key={joueur.id} joueur={joueur} href={lien?.(joueur.id)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function CarteTerrain({
  joueur,
  href,
}: {
  joueur: JoueurSurLeTerrain;
  href: string | undefined;
}) {
  const contenu = (
    <>
      <span
        className="block truncate text-xs font-semibold text-texte"
        data-test="nom-sur-terrain"
      >
        {joueur.numero === null ? "" : `${formaterNombre(joueur.numero)} · `}
        {joueur.nom}
      </span>
      {joueur.detail === undefined ? null : (
        <span className="mt-0.5 block truncate text-[11px] text-secondaire">
          {joueur.detail}
        </span>
      )}
    </>
  );

  const classes = `w-[7.5rem] rounded-xl border px-2 py-2 text-center ${
    joueur.enAvant === true
      ? "border-accent bg-accent/10"
      : "border-secondaire/30 bg-fond"
  }`;

  if (href === undefined) {
    return (
      <span className={classes} data-test="carte-terrain">
        {contenu}
      </span>
    );
  }
  return (
    <Link href={href} className={classes} data-test="carte-terrain">
      {contenu}
    </Link>
  );
}

/**
 * Le poste qui décide de la ligne : le premier dans l'ordre canonique.
 *
 * Un défenseur-milieu se place en défense, pas entre les deux. `creer_joueur()`
 * range déjà les postes dans l'ordre gardien → défenseur → milieu → attaquant,
 * donc « le premier » veut dire « le plus reculé », et c'est le bon choix : on
 * place un joueur là où on l'attend en priorité.
 */
function premierPoste(postes: readonly string[]): Poste | null {
  for (const poste of ["gardien", "defenseur", "milieu", "attaquant"] as const) {
    if (postes.includes(poste)) return poste;
  }
  return null;
}
