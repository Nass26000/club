/**
 * Ce que les accueils E03 (staff) et E04 (joueur) ont besoin de savoir.
 *
 * Un accueil n'est pas un tableau de bord : il répond à « qu'est-ce que je dois
 * faire maintenant ? », et rien d'autre. Chaque chose affichée ici correspond à
 * un geste à faire — sinon elle n'y est pas.
 */

import { tableAbsente } from "@/lib/club/erreurs";
import { listerEvenements } from "@/lib/evenements/depot";
import type { Evenement } from "@/lib/evenements/types";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";

/** On ne noie personne : trois rendez-vous suffisent pour savoir quoi faire. */
export const PROCHAINS_AFFICHES = 3;

export type AccueilStaff = {
  /** Les prochains entraînements et matchs, non annulés. */
  prochains: Evenement[];
  /** Journées d'évaluation encore en brouillon : des résultats non publiés. */
  journeesNonPubliees: { id: string; libelle: string; date: string }[];
  /** Ateliers sans évaluateur : personne ne peut y saisir. */
  ateliersSansEvaluateur: number;
  /** Joueurs sans aucune mesure valide (alerte M01-F03 du PRD). */
  joueursJamaisEvalues: number;
  basePasAJour: boolean;
};

export type AccueilJoueur = {
  /** Le prochain rendez-vous de ses équipes (entraînement ou match). */
  prochaine: Evenement | null;
  /** Les suivants, pour qu'il voie venir. */
  suivantes: Evenement[];
  /** Sa fiche, pour qu'il atteigne ses résultats. `null` = pas encore de fiche. */
  ficheId: string | null;
  basePasAJour: boolean;
};

/** Les `nombre` prochains rendez-vous non annulés, ou `null` : base pas à jour. */
async function prochainsRendezVous(clubId: string, nombre: number) {
  const depuis = new Date().toISOString().slice(0, 10);
  try {
    const lu = await listerEvenements(clubId, { depuis });
    if (lu.basePasAJour) return null;
    return lu.evenements.filter((evenement) => evenement.annuleLe === null).slice(0, nombre);
  } catch {
    return null;
  }
}

export async function lireAccueilStaff(clubId: string): Promise<AccueilStaff> {
  const vide: AccueilStaff = {
    prochains: [],
    journeesNonPubliees: [],
    ateliersSansEvaluateur: 0,
    joueursJamaisEvalues: 0,
    basePasAJour: false,
  };

  const prochains = await prochainsRendezVous(clubId, PROCHAINS_AFFICHES);
  if (prochains === null) return { ...vide, basePasAJour: true };

  const supabase = await clientServeur();

  // Le centre d'évaluation est facultatif : si sa migration n'est pas jouée,
  // l'accueil reste entier plutôt que de tomber.
  const { data: journees, error: erreurJournees } = await supabase
    .from("journees_eval")
    .select("id, libelle, date, statut")
    .eq("club_id", clubId)
    .neq("statut", "publiee")
    .order("date", { ascending: false })
    .returns<{ id: string; libelle: string; date: string; statut: string }[]>();

  if (tableAbsente(erreurJournees)) return { ...vide, prochains };

  const { data: ateliers } = await supabase
    .from("ateliers")
    .select("id, evaluateur_id")
    .eq("club_id", clubId)
    .is("evaluateur_id", null)
    .returns<{ id: string; evaluateur_id: string | null }[]>();

  /*
   * « Joueur jamais évalué » (PRD, M01-F03).
   *
   * C'est l'alerte la plus utile des trois, et la plus facile à oublier : un
   * joueur qui n'a aucune mesure ne manque dans aucun écran, il est juste
   * absent partout. Sans cette ligne, personne ne s'en aperçoit avant le bilan
   * de fin de saison — c'est-à-dire trop tard pour le mesurer.
   */
  const { data: joueurs } = await supabase
    .from("joueurs")
    .select("id")
    .eq("club_id", clubId)
    .returns<{ id: string }[]>();
  const { data: mesures } = await supabase
    .from("tentatives")
    .select("joueur_id")
    .eq("club_id", clubId)
    .eq("valide", true)
    .returns<{ joueur_id: string }[]>();

  const mesures_par_joueur = new Set((mesures ?? []).map((ligne) => ligne.joueur_id));
  const jamaisEvalues = (joueurs ?? []).filter((joueur) => !mesures_par_joueur.has(joueur.id));
  const nonPubliees = (journees ?? []).map(({ id, libelle, date }) => ({ id, libelle, date }));

  return {
    prochains,
    journeesNonPubliees: nonPubliees,
    ateliersSansEvaluateur: (ateliers ?? []).length,
    joueursJamaisEvalues: jamaisEvalues.length,
    basePasAJour: false,
  };
}

export async function lireAccueilJoueur(clubId: string): Promise<AccueilJoueur> {
  const vide: AccueilJoueur = {
    prochaine: null,
    suivantes: [],
    ficheId: null,
    basePasAJour: false,
  };

  const moi = (await personneConnectee())?.id;
  if (moi === undefined) return vide;
  const supabase = await clientServeur();

  const { data: fiches, error: erreurFiche } = await supabase
    .from("joueurs")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", moi)
    .returns<{ id: string }[]>();

  if (tableAbsente(erreurFiche)) return { ...vide, basePasAJour: true };

  const fiche = (fiches ?? [])[0];
  if (fiche === undefined) return vide;
  const avecFiche = { ...vide, ficheId: fiche.id };

  // Les événements que la base le laisse voir : ceux de ses équipes.
  const aVenir = await prochainsRendezVous(clubId, PROCHAINS_AFFICHES + 1);
  if (aVenir === null) return { ...avecFiche, basePasAJour: true };
  return { ...avecFiche, prochaine: aVenir[0] ?? null, suivantes: aVenir.slice(1) };
}
