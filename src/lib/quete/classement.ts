/**
 * Le classement de XI Quête (D80). Fonctions pures, testées
 * (`tests/unit/quete-classement.test.ts`).
 *
 * Les totaux arrivent de la base, déjà calculés (`quete_totaux`, la même règle
 * que `rejouer`, vérifiée des deux côtés) : aucune journée d'un autre joueur ne
 * quitte la base. Rien n'est stocké. Un joueur qui n'a pas accepté d'apparaître
 * garde sa place et ses points, sans nom ni photo.
 */

import { dansLaListe } from "@/lib/forme";

import { type JourResume, lundiDe, rangDuPalier, rejouer } from "./calculs";
import type { ProfilQuete, RangQuete } from "./types";

export const CATEGORIES_CLASSEMENT = ["points", "semaine", "serie", "validees"] as const;
export type CategorieClassement = (typeof CATEGORIES_CLASSEMENT)[number];
export const estCategorieClassement = dansLaListe(CATEGORIES_CLASSEMENT);

/** Les totaux d'un joueur, recalculés par la base (`quete_totaux`, 0014) ou par `totauxDe`. */
export type TotauxQuete = {
  points: number;
  semaine: number;
  serie: number;
  validees: number;
  palier: number;
};

/** Une ligne telle que la base la rend (fonction `classement_quete`, migration 0014). */
export type LigneBrute = {
  estMoi: boolean;
  visible: boolean;
  /** `null` pour un joueur masqué (jamais son identifiant). */
  joueurId: string | null;
  prenom: string | null;
  nom: string | null;
  photoLe: string | null;
  totaux: TotauxQuete;
};

export type LigneClassee = {
  place: number;
  exAequo: boolean;
  estMoi: boolean;
  /** Il a accepté d'apparaître nommé. */
  visible: boolean;
  /** Nommé à l'écran : il a accepté, ou c'est moi. */
  nomme: boolean;
  joueurId: string | null;
  prenom: string | null;
  nom: string | null;
  photoLe: string | null;
  rang: RangQuete;
  palier: number;
  valeur: number;
};

/**
 * Les totaux d'un historique, avec le cœur `rejouer` : la même règle que la base
 * (`quete_totaux`), vérifiée des deux côtés. Sert à la maquette et aux tests.
 */
export function totauxDe(
  profil: ProfilQuete,
  journees: readonly JourResume[],
  aujourdhui: string
): TotauxQuete {
  const rejeu = rejouer(profil, journees, aujourdhui);
  const lundi = lundiDe(aujourdhui);
  return {
    points: rejeu.xpTotal,
    semaine: rejeu.xpParJour.filter((jour) => jour.jour >= lundi).reduce((total, jour) => total + jour.xp, 0),
    serie: rejeu.serie,
    validees: rejeu.validees,
    palier: rejeu.palier,
  };
}

export function valeurDans(totaux: TotauxQuete, categorie: CategorieClassement): number {
  const valeurs: Record<CategorieClassement, number> = {
    points: totaux.points,
    semaine: totaux.semaine,
    serie: totaux.serie,
    validees: totaux.validees,
  };
  return valeurs[categorie];
}

const ORDRE_ALPHABETIQUE = new Intl.Collator("fr-FR", { sensitivity: "base" });

/**
 * Classe les lignes : la valeur d'abord, puis le palier ; à valeur égale, même
 * place (« ex æquo »), et la place suivante saute d'autant (1, 2, 2, 4).
 * Le reste se départage sans jamais s'appuyer sur l'ordre de la base : les
 * joueurs nommés par ordre alphabétique, puis les masqués.
 */
export function classer(lignes: readonly LigneBrute[], categorie: CategorieClassement): LigneClassee[] {
  const evaluees = lignes.map((ligne) => ({
    ligne,
    nomme: ligne.visible || ligne.estMoi,
    valeur: valeurDans(ligne.totaux, categorie),
    palier: ligne.totaux.palier,
  }));
  evaluees.sort(
    (a, b) =>
      b.valeur - a.valeur ||
      b.palier - a.palier ||
      Number(b.nomme) - Number(a.nomme) ||
      ORDRE_ALPHABETIQUE.compare(
        `${a.ligne.nom ?? ""} ${a.ligne.prenom ?? ""}`,
        `${b.ligne.nom ?? ""} ${b.ligne.prenom ?? ""}`
      )
  );

  return evaluees.map((evaluee) => {
    const premiereEgale = evaluees.findIndex((autre) => autre.valeur === evaluee.valeur);
    const egales = evaluees.filter((autre) => autre.valeur === evaluee.valeur).length;
    const { ligne, nomme } = evaluee;
    return {
      place: premiereEgale + 1,
      exAequo: egales > 1,
      estMoi: ligne.estMoi,
      visible: ligne.visible,
      nomme,
      joueurId: nomme ? ligne.joueurId : null,
      prenom: nomme ? ligne.prenom : null,
      nom: nomme ? ligne.nom : null,
      photoLe: nomme ? ligne.photoLe : null,
      rang: rangDuPalier(evaluee.palier),
      palier: evaluee.palier,
      valeur: evaluee.valeur,
    };
  });
}
