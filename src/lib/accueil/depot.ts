/**
 * Ce que les accueils E03 (staff) et E04 (joueur) ont besoin de savoir.
 *
 * Un accueil n'est pas un tableau de bord : il répond à « qu'est-ce que je dois
 * faire maintenant ? », et rien d'autre. Chaque chose affichée ici correspond à
 * un geste à faire — sinon elle n'y est pas.
 */

import { tableAbsente } from "@/lib/club/erreurs";
import { lireRegleSelection, listerEvenements, mesConvocations } from "@/lib/presence/depot";
import type { Evenement, Motif, RegleSelection, Reponse } from "@/lib/presence/types";
import { tauxDepuisComptes } from "@/lib/presence/types";
import { clientServeur } from "@/lib/supabase/serveur";

/** On ne noie personne : trois rendez-vous suffisent pour savoir quoi faire. */
export const PROCHAINS_AFFICHES = 3;

export type ProchainRendezVous = {
  evenement: Evenement;
  /** Nombre de convoqués qui n'ont pas répondu. */
  sansReponse: number;
  convoques: number;
};

export type AccueilStaff = {
  prochains: ProchainRendezVous[];
  /** Journées d'évaluation encore en brouillon : des résultats non publiés. */
  journeesNonPubliees: { id: string; libelle: string; date: string }[];
  /** Ateliers sans évaluateur : personne ne peut y saisir. */
  ateliersSansEvaluateur: number;
  /** Joueurs sans aucune mesure valide (alerte M01-F03 du PRD). */
  joueursJamaisEvalues: number;
  basePasAJour: boolean;
};

export type AccueilJoueur = {
  /** Sa prochaine convocation, et sa réponse s'il en a donné une. */
  prochaine: {
    evenement: Evenement;
    convocationId: string;
    reponse: Reponse | null;
    motif: Motif | null;
  } | null;
  /** Les suivantes, pour qu'il voie venir. */
  suivantes: { evenement: Evenement; convocationId: string; reponse: Reponse | null }[];
  serie: number;
  tauxQuatreSemaines: number | null;
  regle: RegleSelection | null;
  /** `null` quand il n'a pas de taux, ou quand aucun seuil n'est réglé. */
  auDessusDuSeuil: boolean | null;
  /** Sa fiche, pour qu'il atteigne ses résultats. `null` = pas encore de fiche. */
  ficheId: string | null;
  basePasAJour: boolean;
};

function aujourdhui(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function lireAccueilStaff(clubId: string): Promise<AccueilStaff> {
  const vide: AccueilStaff = {
    prochains: [],
    journeesNonPubliees: [],
    ateliersSansEvaluateur: 0,
    joueursJamaisEvalues: 0,
    basePasAJour: false,
  };

  let evenements: Evenement[];
  try {
    const lu = await listerEvenements(clubId, { depuis: aujourdhui() });
    if (lu.basePasAJour) return { ...vide, basePasAJour: true };
    evenements = lu.evenements;
  } catch {
    return { ...vide, basePasAJour: true };
  }

  const aVenir = evenements
    .filter((evenement) => evenement.annuleLe === null)
    .slice(0, PROCHAINS_AFFICHES);

  const supabase = await clientServeur();
  const prochains: ProchainRendezVous[] = [];

  for (const evenement of aVenir) {
    const { data } = await supabase
      .from("convocations")
      .select("id, reponse")
      .eq("evenement_id", evenement.id)
      .returns<{ id: string; reponse: Reponse | null }[]>();

    const lignes = data ?? [];
    prochains.push({
      evenement,
      convoques: lignes.length,
      sansReponse: lignes.filter((ligne) => ligne.reponse === null).length,
    });
  }

  // Le centre d'évaluation est facultatif : si sa migration n'est pas jouée,
  // l'accueil reste entier plutôt que de tomber.
  const { data: journees, error: erreurJournees } = await supabase
    .from("journees_eval")
    .select("id, libelle, date, statut")
    .eq("club_id", clubId)
    .neq("statut", "publiee")
    .order("date", { ascending: false })
    .returns<{ id: string; libelle: string; date: string; statut: string }[]>();

  if (tableAbsente(erreurJournees)) {
    return { ...vide, prochains };
  }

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
  const jamaisEvalues = (joueurs ?? []).filter(
    (joueur) => !mesures_par_joueur.has(joueur.id)
  ).length;

  return {
    prochains,
    journeesNonPubliees: (journees ?? []).map((ligne) => ({
      id: ligne.id,
      libelle: ligne.libelle,
      date: ligne.date,
    })),
    ateliersSansEvaluateur: (ateliers ?? []).length,
    joueursJamaisEvalues: jamaisEvalues,
    basePasAJour: false,
  };
}

export async function lireAccueilJoueur(clubId: string): Promise<AccueilJoueur> {
  const vide: AccueilJoueur = {
    prochaine: null,
    suivantes: [],
    serie: 0,
    tauxQuatreSemaines: null,
    regle: null,
    auDessusDuSeuil: null,
    ficheId: null,
    basePasAJour: false,
  };

  const supabase = await clientServeur();
  const { data: utilisateur } = await supabase.auth.getUser();
  const moi = utilisateur.user?.id;
  if (moi === undefined) return vide;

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

  let evenements: Evenement[];
  try {
    const lu = await listerEvenements(clubId, { depuis: aujourdhui() });
    if (lu.basePasAJour) return { ...avecFiche, basePasAJour: true };
    evenements = lu.evenements;
  } catch {
    return { ...avecFiche, basePasAJour: true };
  }

  const miennes = await mesConvocations(clubId);
  const convoque = evenements
    .filter((evenement) => evenement.annuleLe === null && miennes.has(evenement.id))
    .slice(0, PROCHAINS_AFFICHES + 1);

  const premier = convoque[0];
  const premiereConvocation = premier === undefined ? undefined : miennes.get(premier.id);

  // Sa présence : les deux vues de calcul, pour sa seule ligne.
  const { data: taux } = await supabase
    .from("v_taux_presence")
    .select("seances_4s, presentes_4s")
    .eq("joueur_id", fiche.id)
    .returns<{ seances_4s: number; presentes_4s: number }[]>();
  const { data: series } = await supabase
    .from("v_series_presence")
    .select("serie")
    .eq("joueur_id", fiche.id)
    .returns<{ serie: number }[]>();

  const comptes = (taux ?? [])[0];
  const tauxQuatreSemaines = tauxDepuisComptes(
    comptes?.presentes_4s ?? 0,
    comptes?.seances_4s ?? 0
  );

  // Le seuil de son équipe : celle de son prochain rendez-vous, sinon aucune.
  const regle =
    premier === undefined ? null : await lireRegleSelection(premier.equipeId).catch(() => null);

  return {
    prochaine:
      premier === undefined || premiereConvocation === undefined
        ? null
        : {
            evenement: premier,
            convocationId: premiereConvocation.id,
            reponse: premiereConvocation.reponse,
            motif: premiereConvocation.motif,
          },
    suivantes: convoque.slice(1).flatMap((evenement) => {
      const convocation = miennes.get(evenement.id);
      if (convocation === undefined) return [];
      return [{ evenement, convocationId: convocation.id, reponse: convocation.reponse }];
    }),
    serie: (series ?? [])[0]?.serie ?? 0,
    tauxQuatreSemaines,
    regle,
    // À l'égalité on est au-dessus : un seuil de 70 % se lit « au moins 70 % ».
    auDessusDuSeuil:
      regle === null || tauxQuatreSemaines === null
        ? null
        : tauxQuatreSemaines >= regle.seuilPct,
    ficheId: fiche.id,
    basePasAJour: false,
  };
}
