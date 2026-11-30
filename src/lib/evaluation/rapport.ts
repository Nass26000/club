/**
 * Le rapport d'évaluation (EVAL-F05, XI-01) : du calcul pur, sans base, donc
 * testable au caractère près.
 *
 * Deux règles qui ne se négocient pas :
 *  - aucune note, aucun score : une mesure brute, son unité, sa marge ;
 *  - rien de calculé n'est stocké — ni le rang, ni la progression.
 */

import {
  classer,
  formaterMesure,
  lireProgression,
  type LectureProgression,
} from "@/lib/metier";

import type { Atelier, Sens } from "./types";

/** Le minimum pour qu'un rang veuille dire quelque chose (spec du module). */
export const MINIMUM_POUR_CLASSER = 2;

export type MesureBrute = {
  joueurId: string;
  valeur: number;
  valide: boolean;
};

export type MesureHistorique = {
  joueurId: string;
  valeur: number;
  journeeId: string;
  date: string;
};

export type LigneRapport = {
  joueurId: string;
  nom: string;
  numero: number | null;
  /** `null` = non évalué. C'est un état, pas un trou dans les données (T07). */
  valeur: number | null;
  /** `null` quand moins de deux joueurs sont mesurés : un rang sur un ne dit rien. */
  rang: number | null;
  effectif: number;
  exAequo: boolean;
  /** `null` à la première mesure : il n'y a rien à comparer, et ce n'est pas un manque. */
  progression: LectureProgression | null;
  /** L'écart avec la fois d'avant, dans l'unité du test. */
  ecart: number | null;
  /** La date de la mesure à laquelle on compare. */
  dateComparaison: string | null;
};

/**
 * Laquelle des tentatives compte : la MEILLEURE des tentatives valides.
 *
 * Un protocole à trois essais se lit sur le meilleur — c'est l'usage du terrain.
 * Une tentative écartée ne compte pas du tout : elle porte son motif, et elle
 * reste visible de l'éducateur, mais elle ne classe personne.
 *
 * `rang_du_joueur()` dans la base applique la même règle, mot pour mot. Si les
 * deux divergeaient, le joueur et son éducateur ne liraient pas le même rang —
 * et ce serait le genre d'écart que personne ne remarque avant six mois.
 */
export function mesureRetenue(
  tentatives: readonly MesureBrute[],
  sens: Sens
): number | null {
  const valeurs = tentatives
    .filter((tentative) => tentative.valide)
    .map((tentative) => tentative.valeur);
  if (valeurs.length === 0) return null;
  return sens === "plus_haut" ? Math.max(...valeurs) : Math.min(...valeurs);
}

/** Range les éléments par clé, dans leur ordre d'arrivée. */
export function grouperPar<T>(
  elements: Iterable<T>,
  cle: (element: T) => string
): Map<string, T[]> {
  const groupes = new Map<string, T[]>();
  for (const element of elements) {
    const deja = groupes.get(cle(element));
    if (deja === undefined) groupes.set(cle(element), [element]);
    else deja.push(element);
  }
  return groupes;
}

/** Une mesure dans l'unité de l'atelier, avec sa marge : jamais l'une sans l'autre. */
export function mesureDeLAtelier(
  valeur: number,
  atelier: Pick<Atelier, "unite" | "erreurType" | "decimales">
): string {
  return formaterMesure(valeur, atelier.unite, atelier.erreurType, atelier.decimales);
}

/**
 * La mesure à laquelle comparer : la plus récente des journées ANTÉRIEURES à
 * celle-ci, pour le même protocole — donc la même version, puisqu'un
 * identifiant de protocole désigne une version (EVAL-F02).
 */
export function mesureDeComparaison(
  historique: readonly MesureHistorique[],
  joueurId: string,
  journeeId: string,
  dateJournee: string,
  sens: Sens
): { valeur: number; date: string } | null {
  const avant = historique.filter(
    (mesure) =>
      mesure.joueurId === joueurId && mesure.journeeId !== journeeId && mesure.date < dateJournee
  );
  if (avant.length === 0) return null;

  // La journée la plus proche dans le passé ; dans cette journée, la meilleure.
  const dateLaPlusRecente = avant.reduce(
    (recente, mesure) => (mesure.date > recente ? mesure.date : recente),
    avant[0]?.date ?? dateJournee
  );
  const duJour = avant.filter((mesure) => mesure.date === dateLaPlusRecente);
  const valeur = mesureRetenue(
    duJour.map((mesure) => ({ joueurId, valeur: mesure.valeur, valide: true })),
    sens
  );
  if (valeur === null) return null;
  return { valeur, date: dateLaPlusRecente };
}

export function construireRapport(
  joueurs: readonly {
    id: string;
    nom: string;
    numero: number | null;
    /** Son équipe du moment. Le rang se calcule DEDANS, jamais à travers. */
    equipeId: string | null;
  }[],
  tentatives: readonly MesureBrute[],
  historique: readonly MesureHistorique[],
  reglage: {
    sens: Sens;
    erreurType: number;
    journeeId: string;
    dateJournee: string;
    /**
     * Faux tant que l'erreur type n'est qu'une estimation : aucun « progrès »
     * n'est alors déclaré, parce qu'il reposerait sur un chiffre deviné
     * (EVAL-F06). On n'affiche pas « incertain » non plus — on n'affiche rien.
     */
    erreurTypeMesuree: boolean;
  }
): LigneRapport[] {
  const parJoueur = grouperPar(tentatives, (tentative) => tentative.joueurId);

  const retenues = joueurs.map((joueur) => ({
    joueur,
    valeur: mesureRetenue(parJoueur.get(joueur.id) ?? [], reglage.sens),
  }));

  /*
   * Un classement PAR ÉQUIPE (PRD, XI-01 : « 3e sur 22 au sprint 30 m »).
   *
   * L'atelier, lui, traverse les équipes : EVAL-F01 le découpe par poste sur
   * tout le club, et D51 l'assume pour la mesure. Rien n'autorisait à l'assumer
   * pour le rang — un joueur de la réserve se retrouvait classé parmi les
   * seniors, et l'effectif annoncé mélangeait les deux équipes.
   *
   * `rang_du_joueur()` dans la base fait exactement la même chose. Sans équipe,
   * pas de rang : on ne saurait pas parmi qui le situer.
   */
  const parEquipe = new Map<string, { joueurId: string; valeur: number }[]>();
  for (const ligne of retenues) {
    if (ligne.valeur === null || ligne.joueur.equipeId === null) continue;
    const deja = parEquipe.get(ligne.joueur.equipeId) ?? [];
    deja.push({ joueurId: ligne.joueur.id, valeur: ligne.valeur });
    parEquipe.set(ligne.joueur.equipeId, deja);
  }

  const classement = new Map<string, { rang: number; exAequo: boolean; effectif: number }>();
  for (const mesures of parEquipe.values()) {
    for (const ligne of classer(mesures, reglage.sens, reglage.erreurType)) {
      classement.set(ligne.joueurId, {
        rang: ligne.rang,
        exAequo: ligne.exAequo,
        effectif: mesures.length,
      });
    }
  }

  return retenues.map(({ joueur, valeur }) => {
    const ligne = classement.get(joueur.id);
    const avant =
      valeur === null
        ? null
        : mesureDeComparaison(
            historique,
            joueur.id,
            reglage.journeeId,
            reglage.dateJournee,
            reglage.sens
          );

    return {
      joueurId: joueur.id,
      nom: joueur.nom,
      numero: joueur.numero,
      valeur,
      // Un rang sur un seul joueur mesuré ne veut rien dire : on n'en donne pas.
      rang:
        ligne === undefined || ligne.effectif < MINIMUM_POUR_CLASSER ? null : ligne.rang,
      effectif: ligne?.effectif ?? 0,
      exAequo: ligne?.exAequo ?? false,
      progression:
        valeur === null || avant === null || !reglage.erreurTypeMesuree
          ? null
          : lireProgression(avant.valeur, valeur, reglage.sens, reglage.erreurType),
      ecart: valeur === null || avant === null ? null : valeur - avant.valeur,
      dateComparaison: avant?.date ?? null,
    };
  });
}

/** Ordre d'affichage : les mesurés d'abord, par rang, puis les non évalués. */
export function trierRapport(lignes: readonly LigneRapport[]): LigneRapport[] {
  return [...lignes].sort((a, b) => {
    if (a.valeur === null && b.valeur === null) return a.nom.localeCompare(b.nom, "fr-FR");
    if (a.valeur === null) return 1;
    if (b.valeur === null) return -1;
    return (a.rang ?? 0) - (b.rang ?? 0) || a.nom.localeCompare(b.nom, "fr-FR");
  });
}

/**
 * Le résultat d'ensemble d'un atelier (PRD §4).
 *
 * En MÉDIANE, pas en moyenne, et ce n'est pas un détail de statisticien : une
 * moyenne se laisse tirer par un seul chrono raté ou par un seul joueur très
 * au-dessus. La médiane dit « la moitié du groupe fait mieux que ça », ce qui
 * est la phrase qu'un éducateur peut répéter sans se tromper.
 *
 * Le nombre de joueurs mesurés AUX DEUX DATES compte autant que la médiane :
 * sans lui, une médiane qui s'améliore parce que trois joueurs lents n'étaient
 * pas là se lirait comme un progrès du groupe.
 */
export type ResultatCollectif = {
  mediane: number | null;
  medianeAvant: number | null;
  mesures: number;
  /** Mesurés à cette journée ET à celle qui sert de comparaison. */
  mesuresAuxDeuxDates: number;
};

function mediane(valeurs: readonly number[]): number | null {
  if (valeurs.length === 0) return null;
  const triees = [...valeurs].sort((a, b) => a - b);
  const milieu = Math.floor(triees.length / 2);
  if (triees.length % 2 === 1) return triees[milieu] ?? null;
  const bas = triees[milieu - 1];
  const haut = triees[milieu];
  if (bas === undefined || haut === undefined) return null;
  return (bas + haut) / 2;
}

export function resultatCollectif(lignes: readonly LigneRapport[]): ResultatCollectif {
  const mesurees = lignes.filter((ligne) => ligne.valeur !== null);
  const auxDeuxDates = mesurees.filter((ligne) => ligne.dateComparaison !== null);

  return {
    mediane: mediane(mesurees.map((ligne) => ligne.valeur as number)),
    // La médiane d'avant ne porte que sur ceux qu'on retrouve aux deux dates :
    // comparer deux médianes calculées sur deux groupes différents ne dirait
    // rien sur personne.
    medianeAvant: mediane(
      auxDeuxDates.map((ligne) => (ligne.valeur as number) - (ligne.ecart ?? 0))
    ),
    mesures: mesurees.length,
    mesuresAuxDeuxDates: auxDeuxDates.length,
  };
}
