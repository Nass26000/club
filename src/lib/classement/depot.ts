/**
 * Dépôt du classement (D85) : le seul endroit qui parle aux tables
 * `classements` et `classement_lignes`. Les filtres choisissent QUOI afficher ;
 * c'est la RLS qui décide qui lit (tout membre du club) et qui écrit (le
 * responsable seul).
 */

import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import type { SaisieClassement } from "./calculs";
import type { Classement } from "./types";

type LigneEnTete = {
  id: string;
  equipe_id: string;
  competition: string;
  journee: number;
  arrete_le: string;
};

type LigneEquipe = {
  ordre: number;
  equipe: string;
  est_nous: boolean;
  points: number;
  joues: number;
  gagnes: number;
  nuls: number;
  perdus: number;
  buts_pour: number;
  buts_contre: number;
};

/**
 * Le classement d'une équipe du club. `null` s'il n'a pas encore été saisi ;
 * `"pas-a-jour"` tant que la migration 0016 n'est pas jouée.
 */
export async function lireClassement(
  clubId: string,
  equipeId: string
): Promise<Classement | null | "pas-a-jour"> {
  const supabase = await clientServeur();
  const { data: entete, error } = await supabase
    .from("classements")
    .select("id, equipe_id, competition, journee, arrete_le")
    .eq("club_id", clubId)
    .eq("equipe_id", equipeId)
    .maybeSingle<LigneEnTete>();
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  if (entete === null) return null;

  const { data: lignes, error: erreurLignes } = await supabase
    .from("classement_lignes")
    .select("ordre, equipe, est_nous, points, joues, gagnes, nuls, perdus, buts_pour, buts_contre")
    .eq("classement_id", entete.id)
    .order("ordre", { ascending: true })
    .returns<LigneEquipe[]>();
  leverSiErreur(erreurLignes);

  return {
    equipeId: entete.equipe_id,
    competition: entete.competition,
    journee: entete.journee,
    arreteLe: entete.arrete_le,
    lignes: (lignes ?? []).map((ligne) => ({
      place: ligne.ordre,
      equipe: ligne.equipe,
      estNous: ligne.est_nous,
      points: ligne.points,
      joues: ligne.joues,
      gagnes: ligne.gagnes,
      nuls: ligne.nuls,
      perdus: ligne.perdus,
      butsPour: ligne.buts_pour,
      butsContre: ligne.buts_contre,
    })),
  };
}

/**
 * Remplace le classement d'une équipe, d'un coup (fonction `enregistrer_classement`,
 * qui tourne avec les droits de la personne connectée : la RLS s'applique).
 */
export async function enregistrerClassement(equipeId: string, saisie: SaisieClassement): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("enregistrer_classement", {
    p_equipe: equipeId,
    p_competition: saisie.competition,
    p_journee: saisie.journee,
    p_arrete_le: saisie.arreteLe,
    p_lignes: saisie.lignes.map((ligne) => ({
      equipe: ligne.equipe,
      estNous: ligne.estNous,
      points: ligne.points,
      joues: ligne.joues,
      gagnes: ligne.gagnes,
      nuls: ligne.nuls,
      perdus: ligne.perdus,
      butsPour: ligne.butsPour,
      butsContre: ligne.butsContre,
    })),
  });
  leverSiErreur(error);
  if (data === null) throw new ErreurBase("ACCES_REFUSE");
}
