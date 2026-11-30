/**
 * Le réglage du coach (nombre de joueurs, intensité) et l'entraînement qu'il
 * compose, gardés SUR LE TÉLÉPHONE (localStorage) : rien ne part au serveur,
 * tout répond au toucher. Rien de personnel n'y est écrit : des nombres et des
 * identifiants d'exercices.
 *
 * Branché sur `useSyncExternalStore` : le rendu serveur prend le réglage par
 * défaut, le téléphone prend le sien juste après, sans écart d'hydratation.
 */

import {
  CATEGORIES,
  estCategorie,
  estIntensite,
  JOUEURS_REGLAGE,
  type Categorie,
  type Intensite,
} from "./types";

export type Memoire = {
  joueurs: number;
  intensite: Intensite;
  /** Nombre de « Changer » par temps. */
  choix: Partial<Record<Categorie, number>>;
  /** Temps retirés par le coach. */
  retires: Categorie[];
  /** Exercices ajoutés en plus, dans l'ordre. */
  extras: string[];
};

export const CLE_MEMOIRE = "clubxi.entrainement.v1";
const EXTRAS_MAX = 20;

export const MEMOIRE_DEFAUT: Memoire = Object.freeze({
  joueurs: JOUEURS_REGLAGE.defaut,
  intensite: "moyenne",
  choix: {},
  retires: [],
  extras: [],
}) as Memoire;

/** Relit ce qui est stocké ; tout ce qui est douteux retombe sur le défaut. */
export function analyserMemoire(brut: string | null): Memoire {
  if (brut === null) return MEMOIRE_DEFAUT;
  let lu: unknown;
  try {
    lu = JSON.parse(brut);
  } catch {
    return MEMOIRE_DEFAUT;
  }
  if (typeof lu !== "object" || lu === null) return MEMOIRE_DEFAUT;
  const objet = lu as Record<string, unknown>;

  const joueurs =
    typeof objet.joueurs === "number" &&
    Number.isInteger(objet.joueurs) &&
    objet.joueurs >= JOUEURS_REGLAGE.min &&
    objet.joueurs <= JOUEURS_REGLAGE.max
      ? objet.joueurs
      : MEMOIRE_DEFAUT.joueurs;
  const intensite = estIntensite(objet.intensite) ? objet.intensite : MEMOIRE_DEFAUT.intensite;

  const choix: Partial<Record<Categorie, number>> = {};
  if (typeof objet.choix === "object" && objet.choix !== null) {
    for (const categorie of CATEGORIES) {
      const valeur = (objet.choix as Record<string, unknown>)[categorie];
      if (
        typeof valeur === "number" &&
        Number.isInteger(valeur) &&
        valeur >= 0 &&
        valeur < 1000
      ) {
        choix[categorie] = valeur;
      }
    }
  }
  const retires = Array.isArray(objet.retires)
    ? [...new Set(objet.retires.filter(estCategorie))]
    : [];
  const extras = Array.isArray(objet.extras)
    ? [
        ...new Set(
          objet.extras.filter(
            (id): id is string => typeof id === "string" && id.length > 0 && id.length <= 64
          )
        ),
      ].slice(0, EXTRAS_MAX)
    : [];

  return { joueurs, intensite, choix, retires, extras };
}

// --- Le magasin, côté téléphone --------------------------------------------

let enMemoire: Memoire | null = null;
const abonnes = new Set<() => void>();

export function lireMemoire(): Memoire {
  if (enMemoire === null) {
    let brut: string | null = null;
    try {
      brut = window.localStorage.getItem(CLE_MEMOIRE);
    } catch {
      // Navigation privée ou stockage refusé : on travaille en mémoire seulement.
    }
    enMemoire = analyserMemoire(brut);
  }
  return enMemoire;
}

export function lireMemoireServeur(): Memoire {
  return MEMOIRE_DEFAUT;
}

export function ecrireMemoire(changer: (actuelle: Memoire) => Memoire): void {
  const suivante = changer(lireMemoire());
  enMemoire = { ...suivante, extras: suivante.extras.slice(0, EXTRAS_MAX) };
  try {
    window.localStorage.setItem(CLE_MEMOIRE, JSON.stringify(enMemoire));
  } catch {
    // Pas de stockage : le réglage vit le temps de la page, c'est tout.
  }
  for (const abonne of abonnes) abonne();
}

export function abonnerMemoire(abonne: () => void): () => void {
  abonnes.add(abonne);
  return () => abonnes.delete(abonne);
}
