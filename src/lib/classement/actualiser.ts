/**
 * Le bouton « Actualiser depuis la FFF » (D125), étape par étape. Les outils
 * (base, IA, date) sont passés en paramètre : les tests les remplacent, sans
 * réseau ni base. L'action serveur (`actions.ts`) branche les vrais.
 *
 * L'ordre compte :
 *   1. responsable seul (la base le vérifie aussi, à chaque écriture) ;
 *   2. clé Anthropic présente, adresse FFF donnée ;
 *   3. un essai réservé dans la base (club validé, un par club toutes les
 *      10 minutes, 200 par jour en tout), AVANT l'appel payant ;
 *   4. lecture par l'IA, puis contrôles ; au moindre doute, rien ne change ;
 *   5. enregistrement par le chemin de la saisie à la main, puis on note que
 *      ce classement vient du bouton.
 */

import type { SaisieClassement } from "./calculs";
import type { ReglagesFff, ReservationFff } from "./depot";
import type { LecteurFff } from "./fff";
import { controlerReleve, lireReleveFff, type RaisonRefus } from "./releve";
import type { Classement } from "./types";

export type CodeActualisation =
  | "ok"
  | "refuse"
  | "echec"
  | RaisonRefus
  | "trop-tot"
  | "plafond"
  | "non-valide"
  | "sans-source"
  | "sans-cle"
  | "refuse-droit"
  | "pas-a-jour";

export type ResultatActualisation = { code: CodeActualisation; journee?: number };

export type OutilsActualisation = {
  cleBranchee: () => boolean;
  lireReglages: (clubId: string, equipeId: string) => Promise<ReglagesFff | null | "pas-a-jour">;
  reserver: (equipeId: string) => Promise<ReservationFff>;
  lireClassement: (clubId: string, equipeId: string) => Promise<Classement | null | "pas-a-jour">;
  lecteur: LecteurFff;
  enregistrer: (equipeId: string, saisie: SaisieClassement) => Promise<void>;
  noterReleveAuto: (equipeId: string) => Promise<void>;
  aujourdhui: () => string;
};

export type DemandeActualisation = {
  clubId: string;
  equipeId: string;
  nomDuClub: string;
  estResponsable: boolean;
};

const RESERVATION: Record<Exclude<ReservationFff, "ok">, CodeActualisation> = {
  "trop-tot": "trop-tot",
  plafond: "plafond",
  "non-valide": "non-valide",
  "sans-source": "sans-source",
  refuse: "refuse-droit",
  "pas-a-jour": "pas-a-jour",
};

export async function actualiserDepuisFff(
  demande: DemandeActualisation,
  outils: OutilsActualisation
): Promise<ResultatActualisation> {
  if (!demande.estResponsable) return { code: "refuse-droit" };
  if (!outils.cleBranchee()) return { code: "sans-cle" };

  const reglages = await outils.lireReglages(demande.clubId, demande.equipeId);
  if (reglages === "pas-a-jour") return { code: "pas-a-jour" };
  if (reglages === null || reglages.source === null) return { code: "sans-source" };

  const reservation = await outils.reserver(demande.equipeId);
  if (reservation !== "ok") return { code: RESERVATION[reservation] };

  const actuel = await outils.lireClassement(demande.clubId, demande.equipeId);
  if (actuel === "pas-a-jour" || actuel === null) return { code: "sans-source" };

  let lecture;
  try {
    lecture = await outils.lecteur(reglages.source);
  } catch {
    return { code: "echec" };
  }
  if (lecture.etat !== "lu") return { code: lecture.etat };

  const releve = lireReleveFff(lecture.texte);
  if (releve === null) return { code: "illisible" };

  const controle = controlerReleve(releve, actuel, demande.nomDuClub, outils.aujourdhui());
  if (!controle.ok) return { code: controle.raison };

  await outils.enregistrer(demande.equipeId, controle.saisie);
  await outils.noterReleveAuto(demande.equipeId);
  return { code: "ok", journee: controle.saisie.journee };
}
