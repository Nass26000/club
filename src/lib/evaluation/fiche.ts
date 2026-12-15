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
  listerAteliersParIdentifiant,
  listerJoueursDeLAtelier,
  listerJournees,
  listerMesuresDuProtocole,
  listerTentatives,
  listerTentativesDuJoueur,
} from "./depot";
import {
  construireRapport,
  grouperPar,
  mesureDeComparaison,
  mesureRetenue,
  trierRapport,
  type LigneRapport,
  type MesureHistorique,
} from "./rapport";
import { joueurDansLeGroupe, type Atelier, type Journee, type RangJoueur, type Tentative } from "./types";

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
 *
 * Deux étapes seulement, quel que soit le nombre de journées (D120) : ses
 * tentatives, puis tout le reste en même temps. Elles disent déjà quels ateliers
 * ont une mesure valide, donc un rang : inutile d'attendre les ateliers pour
 * demander les rangs.
 */
export async function lireResultatsDuJoueur(
  clubId: string,
  joueurId: string
): Promise<ResultatJoueur[]> {
  const [{ journees }, tentatives] = await Promise.all([
    listerJournees(clubId),
    listerTentativesDuJoueur(clubId, joueurId),
  ]);
  const mesures = [
    ...new Set(tentatives.filter((essai) => essai.valide).map((essai) => essai.atelierId)),
  ];
  const [ateliers, rangs] = await Promise.all([
    listerAteliersParIdentifiant(
      clubId,
      tentatives.map((tentative) => tentative.atelierId)
    ),
    Promise.all(
      mesures.map(async (atelierId) => [atelierId, await lireRang(atelierId, joueurId)] as const)
    ),
  ]);
  const rangDe = new Map(rangs);
  return assemblerResultats(joueurId, journees, ateliers, tentatives).map((resultat) => ({
    ...resultat,
    rang: rangDe.get(resultat.atelier.id) ?? null,
  }));
}

/**
 * Les résultats d'un joueur à partir de ses tentatives, sans le rang (la base
 * seule le connaît). Calcul pur, testé (`tests/unit/resultats-joueur.test.ts`).
 * `journees` et `ateliers` gardent l'ordre dans lequel ils sont donnés.
 */
export function assemblerResultats(
  joueurId: string,
  journees: readonly Journee[],
  ateliers: readonly Atelier[],
  tentatives: readonly Pick<Tentative, "atelierId" | "joueurId" | "valeurBrute" | "valide">[]
): ResultatJoueur[] {
  const siennes = grouperPar(
    tentatives.filter((tentative) => tentative.joueurId === joueurId),
    (tentative) => tentative.atelierId
  );
  const ateliersDe = grouperPar(ateliers, (atelier) => atelier.journeeId);
  const dateDe = new Map(journees.map((journee) => [journee.id, journee.date]));

  /*
   * Ses mesures valides, par protocole. Un identifiant de protocole désigne une
   * version, donc on ne peut pas traverser deux versions ici — et c'est
   * volontaire (EVAL-F02).
   */
  const historique = new Map<string, MesureHistorique[]>();
  for (const atelier of ateliers) {
    const date = dateDe.get(atelier.journeeId);
    if (date === undefined) continue;
    const mesures = historique.get(atelier.protocoleId) ?? [];
    for (const tentative of siennes.get(atelier.id) ?? []) {
      if (!tentative.valide) continue;
      mesures.push({ joueurId, valeur: tentative.valeurBrute, journeeId: atelier.journeeId, date });
    }
    historique.set(atelier.protocoleId, mesures);
  }

  return journees.flatMap((journee) =>
    (ateliersDe.get(journee.id) ?? []).flatMap((atelier): ResultatJoueur[] => {
      const passees = siennes.get(atelier.id) ?? [];
      if (passees.length === 0) return [];

      const valeur = mesureRetenue(
        passees.map((tentative) => ({
          joueurId,
          valeur: tentative.valeurBrute,
          valide: tentative.valide,
        })),
        atelier.sens
      );
      const vide = {
        atelier,
        journee,
        rang: null,
        progression: null,
        ecart: null,
        dateComparaison: null,
        tentativesEcartees: passees.filter((tentative) => !tentative.valide).length,
      };
      // Toutes écartées : il a bien passé le test, mais aucune mesure ne tient.
      if (valeur === null) return [{ ...vide, valeur: Number.NaN }];

      /*
       * La fois d'avant, par `mesureDeComparaison`, la MÊME fonction que le
       * rapport collectif : sinon le joueur et son éducateur liraient deux
       * progressions différentes du même écart (D53).
       */
      const avant = mesureDeComparaison(
        historique.get(atelier.protocoleId) ?? [],
        joueurId,
        journee.id,
        journee.date,
        atelier.sens
      );
      return [
        {
          ...vide,
          valeur,
          progression:
            avant === null || !atelier.erreurTypeMesuree
              ? null
              : lireProgression(avant.valeur, valeur, atelier.sens, atelier.erreurType),
          ecart: avant === null ? null : valeur - avant.valeur,
          dateComparaison: avant?.date ?? null,
        },
      ];
    })
  );
}

export type BlocRapport = { atelier: Atelier; lignes: LigneRapport[] };

/**
 * Le rapport de chaque atelier d'une journée (E12), trié pour l'affichage. Sert
 * à l'écran et à l'export CSV : les deux lisent donc exactement les mêmes lignes.
 */
export async function rapportsDeLaJournee(
  clubId: string,
  journee: Journee
): Promise<BlocRapport[]> {
  const [ateliers, effectif] = await Promise.all([
    listerAteliers(journee.id),
    listerJoueursDeLAtelier(clubId),
  ]);

  return Promise.all(
    ateliers.map(async (atelier) => {
      const [tentatives, historique] = await Promise.all([
        listerTentatives(atelier.id),
        listerMesuresDuProtocole(atelier.protocoleId),
      ]);
      const lignes = construireRapport(
        effectif.filter((joueur) => joueurDansLeGroupe(joueur.postes, atelier.groupe)),
        tentatives.map((tentative) => ({
          joueurId: tentative.joueurId,
          valeur: tentative.valeurBrute,
          valide: tentative.valide,
        })),
        historique,
        {
          sens: atelier.sens,
          erreurType: atelier.erreurType,
          journeeId: journee.id,
          dateJournee: journee.date,
          erreurTypeMesuree: atelier.erreurTypeMesuree,
        }
      );
      return { atelier, lignes: trierRapport(lignes) };
    })
  );
}
