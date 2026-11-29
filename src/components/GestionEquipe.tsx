"use client";

import { useCallback, useRef, useState } from "react";

import type { Poste } from "@/lib/joueurs/types";
import { lireApercuJoueur, noterOuverture, type ApercuJoueur } from "@/lib/joueurs/apercu";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

import { FenetreJoueur } from "./FenetreJoueur";
import { Portrait } from "./PortraitJoueur";

/** Tout ce que la page sait déjà d'un joueur : la fenêtre s'ouvre avec ça, sans attendre. */
export type CarteJoueur = {
  id: string;
  prenom: string;
  nom: string;
  numero: number | null;
  postes: Poste[];
  piedFort: "droit" | "gauche" | "les_deux";
  age: number;
  tailleCm: number | null;
  nationalite: string | null;
  photo: string | null;
  equipes: string[];
};

/**
 * L'onglet « Gestion d'équipe » (captures 1 et 36) : le terrain des titulaires,
 * puis les bandeaux Remplaçants et Réservistes. Un appui sur un joueur ouvre
 * sa fenêtre (capture 2).
 *
 * Pourquoi c'est fluide :
 *   · la fenêtre s'ouvre IMMÉDIATEMENT avec ce que la page connaît déjà
 *     (photo, nom, drapeau, postes, âge…) ;
 *   · le reste est demandé dès que le doigt TOUCHE la carte (`pointerdown`),
 *     avant même que le clic soit reconnu ; la réponse est gardée en mémoire,
 *     donc rouvrir un joueur ne redemande rien.
 */
export function GestionEquipe({
  titulaires,
  remplacants,
  reservistes,
  avecTerrain,
}: {
  titulaires: readonly CarteJoueur[];
  remplacants: readonly CarteJoueur[];
  reservistes: readonly CarteJoueur[];
  /** Faux quand aucune composition n'est saisie : pas de terrain vide. */
  avecTerrain: boolean;
}) {
  const memoire = useRef(new Map<string, Promise<ApercuJoueur | null>>());
  const [ouvert, setOuvert] = useState<{
    joueur: CarteJoueur;
    apercu: Promise<ApercuJoueur | null>;
  } | null>(null);

  const precharger = useCallback((joueurId: string) => {
    if (!memoire.current.has(joueurId)) {
      const demande = lireApercuJoueur(joueurId).catch(() => null);
      memoire.current.set(joueurId, demande);
      // Une demande ratée ne doit pas rester en mémoire : on réessaiera.
      void demande.then((resultat) => {
        if (resultat === null) memoire.current.delete(joueurId);
      });
    }
    return memoire.current.get(joueurId) as Promise<ApercuJoueur | null>;
  }, []);

  const ouvrir = useCallback(
    (joueur: CarteJoueur) => {
      setOuvert({ joueur, apercu: precharger(joueur.id) });
      // Le journal, lui, attend l'ouverture réelle (pas le simple toucher).
      void noterOuverture(joueur.id).catch(() => undefined);
    },
    [precharger]
  );

  const fermer = useCallback(() => setOuvert(null), []);

  const proprietes = { onPrecharger: precharger, onOuvrir: ouvrir };

  return (
    <>
      {avecTerrain ? <Terrain joueurs={titulaires} {...proprietes} /> : null}

      <Bandeau
        titre={textes.equipe.remplacants}
        vide={textes.equipe.aucunRemplacant}
        joueurs={remplacants}
        test="bandeau-remplacants"
        {...proprietes}
      />
      <Bandeau
        titre={textes.equipe.reservistes}
        vide={textes.equipe.aucunReserviste}
        joueurs={reservistes}
        test="bandeau-reservistes"
        {...proprietes}
      />

      {ouvert === null ? null : (
        <FenetreJoueur
          key={ouvert.joueur.id}
          joueur={ouvert.joueur}
          apercu={ouvert.apercu}
          onFermer={fermer}
        />
      )}
    </>
  );
}

type ProprietesCarte = {
  onPrecharger: (joueurId: string) => unknown;
  onOuvrir: (joueur: CarteJoueur) => void;
};

/** De haut en bas, comme sur la capture : l'attaque en haut, le but en bas. */
const LIGNES = ["attaquant", "milieu", "defenseur", "gardien"] as const;

function premierPoste(postes: readonly Poste[]): Poste | null {
  for (const poste of ["gardien", "defenseur", "milieu", "attaquant"] as const) {
    if (postes.includes(poste)) return poste;
  }
  return null;
}

function Terrain({ joueurs, ...proprietes }: { joueurs: readonly CarteJoueur[] } & ProprietesCarte) {
  const sansPoste = joueurs.filter((joueur) => premierPoste(joueur.postes) === null);
  return (
    <section className="mb-4" data-test="terrain-titulaires" aria-label={textes.equipe.titulaires}>
      <div className="terrain-equipe rounded-2xl border border-secondaire/20 p-3">
        <div className="relative space-y-4 rounded-xl border border-secondaire/25 px-1 py-4">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-secondaire/20"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 size-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-secondaire/20"
          />
          {LIGNES.map((poste) => {
            const ligne = joueurs.filter((joueur) => premierPoste(joueur.postes) === poste);
            if (ligne.length === 0) return null;
            return (
              <div
                key={poste}
                className="relative flex flex-wrap justify-center gap-x-1 gap-y-3"
                data-test={`ligne-${poste}`}
              >
                {ligne.map((joueur) => (
                  <CarteSurLeTerrain key={joueur.id} joueur={joueur} {...proprietes} />
                ))}
              </div>
            );
          })}
          {sansPoste.length === 0 ? null : (
            <div className="relative flex flex-wrap justify-center gap-x-1 gap-y-3">
              {sansPoste.map((joueur) => (
                <CarteSurLeTerrain key={joueur.id} joueur={joueur} {...proprietes} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function CarteSurLeTerrain({ joueur, onPrecharger, onOuvrir }: { joueur: CarteJoueur } & ProprietesCarte) {
  return (
    <button
      type="button"
      className="carte-joueur flex w-[4.6rem] flex-col items-center gap-1 rounded-xl px-0.5 py-1"
      onPointerDown={() => onPrecharger(joueur.id)}
      onClick={() => onOuvrir(joueur)}
      data-test="carte-joueur"
    >
      <Portrait joueur={joueur} taille="moyen" />
      <span className="block w-full truncate text-center text-[11px] font-semibold leading-tight text-texte">
        <span data-test="nom-sur-terrain">{joueur.nom}</span>
      </span>
    </button>
  );
}

function Bandeau({
  titre,
  vide,
  joueurs,
  test,
  onPrecharger,
  onOuvrir,
}: {
  titre: string;
  vide: string;
  joueurs: readonly CarteJoueur[];
  test: string;
} & ProprietesCarte) {
  return (
    <section className="mb-4" data-test={test}>
      <h2 className="mb-2 flex items-baseline justify-between text-sm text-texte">
        <span>{titre}</span>
        <span className="font-texte text-xs font-normal not-italic text-secondaire">
          {formaterNombre(joueurs.length)}
        </span>
      </h2>
      {joueurs.length === 0 ? (
        <p className="panneau text-sm text-secondaire">{vide}</p>
      ) : (
        <ul className="bandeau-joueurs -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {joueurs.map((joueur) => (
            <li key={joueur.id} className="shrink-0">
              <button
                type="button"
                className="carte-joueur flex w-[5.5rem] flex-col items-center gap-1 rounded-2xl border border-secondaire/20 bg-carte px-1 pt-2 pb-2"
                onPointerDown={() => onPrecharger(joueur.id)}
                onClick={() => onOuvrir(joueur)}
                data-test="carte-joueur"
              >
                <Portrait joueur={joueur} taille="moyen" />
                <span className="block w-full truncate text-center text-xs font-semibold text-texte">
                  {joueur.nom}
                </span>
                <span className="block w-full truncate text-center text-[11px] text-secondaire">
                  {joueur.postes.map((poste) => textes.postesCourts[poste]).join(" · ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
