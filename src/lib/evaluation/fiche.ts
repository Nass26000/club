/**
 * Les résultats d'UN joueur, pour sa fiche (E12 individuel) et pour sa carte
 * (XI-02, E19).
 *
 * Le rang vient de la base, jamais d'un calcul ici : l'écran d'un joueur n'a
 * pas les mesures des autres, et il ne doit pas les avoir. Le rang se calcule
 * donc là où les données sont.
 */

import { lireProgression, type LectureProgression } from "@/lib/metier";

import {
  lireRang,
  listerAteliers,
  listerJournees,
  listerMesuresDuProtocole,
  listerTentatives,
} from "./depot";
import { mesureDeComparaison, mesureRetenue } from "./rapport";
import type { Atelier, Journee, RangJoueur } from "./types";

export type ResultatJoueur = {
  atelier: Atelier;
  journee: Journee;
  /** La meilleure des tentatives valides, dans l'unité du test. */
  valeur: number;
  rang: RangJoueur | null;
  /** `null` à la première mesure, ou tant que l'erreur type est estimée. */
  progression: LectureProgression | null;
  ecart: number | null;
  dateComparaison: string | null;
  /** Les tentatives écartées comptent pour l'honnêteté de la lecture, pas pour le rang. */
  tentativesEcartees: number;
};

/**
 * Tous les résultats d'un joueur, du plus récent au plus ancien.
 *
 * Ce qui remonte est décidé par la base : un joueur ne voit que les siens, et
 * seulement une fois la journée publiée. Une liste vide veut dire « non
 * évalué » — c'est un état juste, pas un trou dans les données (T07).
 */
export async function lireResultatsDuJoueur(
  clubId: string,
  joueurId: string
): Promise<ResultatJoueur[]> {
  const { journees } = await listerJournees(clubId);
  const resultats: ResultatJoueur[] = [];

  for (const journee of journees) {
    for (const atelier of await listerAteliers(journee.id)) {
      const tentatives = (await listerTentatives(atelier.id)).filter(
        (tentative) => tentative.joueurId === joueurId
      );
      if (tentatives.length === 0) continue;

      const valeur = mesureRetenue(
        tentatives.map((tentative) => ({
          joueurId,
          valeur: tentative.valeurBrute,
          valide: tentative.valide,
        })),
        atelier.sens
      );
      if (valeur === null) {
        // Toutes écartées : il a bien passé le test, mais aucune mesure ne tient.
        resultats.push({
          atelier,
          journee,
          valeur: Number.NaN,
          rang: null,
          progression: null,
          ecart: null,
          dateComparaison: null,
          tentativesEcartees: tentatives.length,
        });
        continue;
      }

      /*
       * La fois d'avant, sur la MÊME version du protocole : un identifiant de
       * protocole désigne une version, donc on ne peut pas traverser deux
       * versions ici — et c'est volontaire (EVAL-F02).
       *
       * On passe par `mesureDeComparaison`, la MÊME fonction que le rapport
       * collectif. Cette page prenait auparavant la première mesure rencontrée
       * de la journée d'avant, là où le rapport prenait la meilleure : sur un
       * test à trois essais, le joueur et son éducateur lisaient deux
       * progressions différentes du même écart (D53).
       */
      const historique = await listerMesuresDuProtocole(atelier.protocoleId);
      const avant = mesureDeComparaison(
        historique,
        joueurId,
        journee.id,
        journee.date,
        atelier.sens
      );

      resultats.push({
        atelier,
        journee,
        valeur,
        rang: await lireRang(atelier.id, joueurId),
        progression:
          avant === null || !atelier.erreurTypeMesuree
            ? null
            : lireProgression(avant.valeur, valeur, atelier.sens, atelier.erreurType),
        ecart: avant === null ? null : valeur - avant.valeur,
        dateComparaison: avant?.date ?? null,
        tentativesEcartees: tentatives.filter((tentative) => !tentative.valide).length,
      });
    }
  }

  return resultats;
}
