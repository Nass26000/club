/**
 * La composition d'une équipe (D68) : fonctions pures, testées sans base.
 *
 * Les mêmes contrôles que `enregistrer_composition()` dans la base, faits
 * d'abord ici pour dire tout de suite ce qui ne va pas. La base reste juge :
 * elle refait tout.
 */

import type { Poste } from "@/lib/joueurs/types";

import {
  CASES,
  FAMILLE,
  type Composition,
  type Formation,
  type LigneComposition,
  type StatutComposition,
} from "./types";

export const TITULAIRES_MAX = 11;

export type ProblemeComposition =
  | "JOUEUR_EN_DOUBLE"
  | "CASE_EN_DOUBLE"
  | "TROP_DE_TITULAIRES"
  | "CASE_INVALIDE"
  | "JOUEUR_INCONNU"
  | "CAPITAINE_HORS_DU_ONZE";

/** Ce qui empêche d'enregistrer, ou `null` si tout va bien. */
export function verifierComposition(
  composition: Pick<Composition, "capitaine" | "lignes">,
  eligibles: ReadonlySet<string>
): ProblemeComposition | null {
  const vus = new Set<string>();
  const cases = new Set<number>();
  let titulaires = 0;

  for (const ligne of composition.lignes) {
    if (vus.has(ligne.joueur)) return "JOUEUR_EN_DOUBLE";
    vus.add(ligne.joueur);
    if (!eligibles.has(ligne.joueur)) return "JOUEUR_INCONNU";

    if (ligne.statut === "titulaire") {
      titulaires += 1;
      const emplacement = ligne.emplacement;
      if (emplacement === null || !Number.isInteger(emplacement) || emplacement < 0 || emplacement > 10) {
        return "CASE_INVALIDE";
      }
      if (cases.has(emplacement)) return "CASE_EN_DOUBLE";
      cases.add(emplacement);
    } else if (ligne.emplacement !== null) {
      return "CASE_INVALIDE";
    }
  }

  if (titulaires > TITULAIRES_MAX) return "TROP_DE_TITULAIRES";
  if (
    composition.capitaine !== null &&
    !composition.lignes.some(
      (ligne) => ligne.joueur === composition.capitaine && ligne.statut === "titulaire"
    )
  ) {
    return "CAPITAINE_HORS_DU_ONZE";
  }
  return null;
}

/**
 * Complète une composition avec l'effectif réel de l'équipe : un joueur
 * rattaché mais absent de la composition enregistrée arrive en réserviste ;
 * un joueur qui a quitté l'équipe (ou archivé) en sort.
 */
export function reconcilier(
  lignes: readonly LigneComposition[],
  effectif: readonly string[]
): LigneComposition[] {
  const presents = new Set(effectif);
  const gardees = lignes.filter((ligne) => presents.has(ligne.joueur));
  const connus = new Set(gardees.map((ligne) => ligne.joueur));
  const nouveaux = effectif
    .filter((joueur) => !connus.has(joueur))
    .map((joueur) => ({ joueur, statut: "reserviste" as const, emplacement: null }));
  return [...gardees, ...nouveaux];
}

/**
 * Une proposition quand rien n'est enregistré : chaque case reçoit un joueur
 * dont le poste de fiche correspond, le premier poste d'abord. Les autres
 * sont remplaçants jusqu'à sept, puis réservistes. Marquée « non enregistrée »
 * à l'écran : c'est une aide, pas une décision.
 */
export function proposer(
  formation: Formation,
  joueurs: readonly { id: string; postes: readonly Poste[]; disponible: boolean }[]
): LigneComposition[] {
  const restants = joueurs.filter((joueur) => joueur.disponible);
  const lignes: LigneComposition[] = [];

  for (const [emplacement, laCase] of CASES[formation].entries()) {
    const famille = FAMILLE[laCase.poste];
    const index =
      restants.findIndex((joueur) => joueur.postes[0] === famille) >= 0
        ? restants.findIndex((joueur) => joueur.postes[0] === famille)
        : restants.findIndex((joueur) => joueur.postes.includes(famille));
    if (index >= 0) {
      const [choisi] = restants.splice(index, 1);
      if (choisi !== undefined) {
        lignes.push({ joueur: choisi.id, statut: "titulaire", emplacement });
      }
    }
  }

  const places = new Set(lignes.map((ligne) => ligne.joueur));
  let remplacants = 0;
  for (const joueur of joueurs) {
    if (places.has(joueur.id)) continue;
    const statut: StatutComposition =
      joueur.disponible && remplacants < 7 ? "remplacant" : "reserviste";
    if (statut === "remplacant") remplacants += 1;
    lignes.push({ joueur: joueur.id, statut, emplacement: null });
  }
  return lignes;
}

/**
 * Change de formation sans perdre personne : les titulaires gardent leur
 * case si elle existe encore (même numéro), sinon ils sont replacés dans une
 * case libre de leur famille de poste, sinon dans n'importe quelle case libre.
 */
export function changerFormation(
  lignes: readonly LigneComposition[],
  nouvelle: Formation,
  postesDe: (joueur: string) => readonly Poste[]
): LigneComposition[] {
  const cases = CASES[nouvelle];
  const libres = new Set(cases.map((_, index) => index));
  const titulaires = lignes.filter((ligne) => ligne.statut === "titulaire");
  const placement = new Map<string, number>();

  // Premier passage : la famille de la case correspond au poste du joueur.
  for (const ligne of titulaires) {
    const postes = postesDe(ligne.joueur);
    const ancienne = ligne.emplacement ?? -1;
    const memeCase =
      libres.has(ancienne) && postes.includes(FAMILLE[cases[ancienne]?.poste ?? "GB"]);
    const choix = memeCase
      ? ancienne
      : [...libres].find((index) => postes.includes(FAMILLE[cases[index]?.poste ?? "GB"]));
    if (choix !== undefined) {
      placement.set(ligne.joueur, choix);
      libres.delete(choix);
    }
  }
  // Second passage : ceux qui restent prennent une case libre.
  for (const ligne of titulaires) {
    if (placement.has(ligne.joueur)) continue;
    const choix = [...libres][0];
    if (choix !== undefined) {
      placement.set(ligne.joueur, choix);
      libres.delete(choix);
    }
  }

  return lignes.map((ligne) =>
    ligne.statut === "titulaire"
      ? { ...ligne, emplacement: placement.get(ligne.joueur) ?? null }
      : ligne
  );
}

/**
 * Échange deux joueurs, ou place un joueur dans une case vide. C'est le geste
 * unique de l'écran : toucher un joueur puis un autre (téléphone), ou glisser
 * l'un sur l'autre (ordinateur).
 */
export type Cible =
  | { type: "joueur"; joueur: string }
  | { type: "case"; emplacement: number }
  | { type: "groupe"; statut: Exclude<StatutComposition, "titulaire"> };

export function deplacer(
  lignes: readonly LigneComposition[],
  joueur: string,
  cible: Cible
): LigneComposition[] {
  const source = lignes.find((ligne) => ligne.joueur === joueur);
  if (source === undefined) return [...lignes];

  if (cible.type === "joueur") {
    if (cible.joueur === joueur) return [...lignes];
    const autre = lignes.find((ligne) => ligne.joueur === cible.joueur);
    if (autre === undefined) return [...lignes];
    return lignes.map((ligne) => {
      if (ligne.joueur === joueur) {
        return { ...ligne, statut: autre.statut, emplacement: autre.emplacement };
      }
      if (ligne.joueur === cible.joueur) {
        return { ...ligne, statut: source.statut, emplacement: source.emplacement };
      }
      return ligne;
    });
  }

  if (cible.type === "case") {
    const occupant = lignes.find(
      (ligne) => ligne.statut === "titulaire" && ligne.emplacement === cible.emplacement
    );
    if (occupant !== undefined) return deplacer(lignes, joueur, { type: "joueur", joueur: occupant.joueur });
    return lignes.map((ligne) =>
      ligne.joueur === joueur
        ? { ...ligne, statut: "titulaire", emplacement: cible.emplacement }
        : ligne
    );
  }

  return lignes.map((ligne) =>
    ligne.joueur === joueur ? { ...ligne, statut: cible.statut, emplacement: null } : ligne
  );
}

/** Deux compositions sont-elles identiques ? Sert à savoir s'il y a des changements à enregistrer. */
export function memeComposition(
  a: Pick<Composition, "formation" | "capitaine" | "lignes">,
  b: Pick<Composition, "formation" | "capitaine" | "lignes">
): boolean {
  if (a.formation !== b.formation || a.capitaine !== b.capitaine) return false;
  if (a.lignes.length !== b.lignes.length) return false;
  const parJoueur = new Map(b.lignes.map((ligne) => [ligne.joueur, ligne]));
  return a.lignes.every((ligne) => {
    const autre = parJoueur.get(ligne.joueur);
    return autre !== undefined && autre.statut === ligne.statut && autre.emplacement === ligne.emplacement;
  });
}
