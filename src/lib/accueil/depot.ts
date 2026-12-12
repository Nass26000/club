/**
 * Ce que les accueils E03 (staff) et E04 (joueur) ont besoin de savoir.
 *
 * Un accueil n'est pas un tableau de bord : il répond à « qu'est-ce que je dois
 * faire maintenant ? », et rien d'autre. Chaque chose affichée ici correspond à
 * un geste à faire — sinon elle n'y est pas.
 */

import { leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { listerEvenements } from "@/lib/evenements/depot";
import type { Evenement } from "@/lib/evenements/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { LIGNES_PAR_PAGE } from "@/lib/supabase/pages";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";

/** On ne noie personne : trois rendez-vous suffisent pour savoir quoi faire. */
export const PROCHAINS_AFFICHES = 3;

export type AccueilStaff = {
  /** Les prochains entraînements et matchs, non annulés. */
  prochains: Evenement[];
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

/** Les `nombre` prochains rendez-vous non annulés, ou `null` : base pas à jour. Une panne est levée. */
async function prochainsRendezVous(clubId: string, nombre: number) {
  const depuis = aujourdhuiAParis();
  const lu = await listerEvenements(clubId, { depuis });
  if (lu.basePasAJour) return null;
  return lu.evenements.filter((evenement) => evenement.annuleLe === null).slice(0, nombre);
}

export async function lireAccueilStaff(clubId: string): Promise<AccueilStaff> {
  const [prochains, joueursJamaisEvalues] = await Promise.all([
    prochainsRendezVous(clubId, PROCHAINS_AFFICHES),
    // Le centre d'évaluation est facultatif : illisible, l'accueil reste entier.
    compterJamaisEvalues(clubId).catch(() => 0),
  ]);
  if (prochains === null) return { prochains: [], joueursJamaisEvalues: 0, basePasAJour: true };
  return { prochains, joueursJamaisEvalues, basePasAJour: false };
}

/** L'API rend 1 000 lignes au plus : au-delà, on relit pour les joueurs qui restent. */
const LECTURES_MAX = 20;

/**
 * « Joueur jamais évalué » (PRD, M01-F03).
 *
 * C'est l'alerte la plus facile à oublier : un joueur qui n'a aucune mesure ne
 * manque dans aucun écran, il est juste absent partout. Sans cette ligne,
 * personne ne s'en aperçoit avant le bilan de fin de saison — c'est-à-dire trop
 * tard pour le mesurer.
 *
 * Une soirée de tests donne vite plus de 1 000 mesures, le plafond d'une
 * lecture : sans la boucle, des joueurs mesurés seraient comptés « jamais
 * évalués ». Chaque tour ne cherche que ceux qu'on n'a pas encore trouvés.
 */
async function compterJamaisEvalues(clubId: string): Promise<number> {
  const supabase = await clientServeur();
  const lireMesures = (parmi: readonly string[] | null) => {
    const requete = supabase
      .from("tentatives")
      .select("joueur_id")
      .eq("club_id", clubId)
      .eq("valide", true);
    return (parmi === null ? requete : requete.in("joueur_id", [...parmi]))
      .limit(LIGNES_PAR_PAGE)
      .returns<{ joueur_id: string }[]>();
  };

  const [joueurs, premieres] = await Promise.all([
    supabase.from("joueurs").select("id").eq("club_id", clubId).returns<{ id: string }[]>(),
    lireMesures(null),
  ]);
  leverSiErreur(joueurs.error);

  let restants = (joueurs.data ?? []).map((joueur) => joueur.id);
  let mesures = premieres;
  for (let tour = 0; tour < LECTURES_MAX; tour += 1) {
    leverSiErreur(mesures.error);
    const trouves = new Set((mesures.data ?? []).map((ligne) => ligne.joueur_id));
    restants = restants.filter((id) => !trouves.has(id));
    if ((mesures.data ?? []).length < LIGNES_PAR_PAGE || restants.length === 0) break;
    mesures = await lireMesures(restants);
  }
  return restants.length;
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

  const [{ data: fiches, error: erreurFiche }, aVenir] = await Promise.all([
    supabase
      .from("joueurs")
      .select("id")
      .eq("club_id", clubId)
      .eq("user_id", moi)
      .returns<{ id: string }[]>(),
    // Les événements que la base le laisse voir : ceux de ses équipes.
    prochainsRendezVous(clubId, PROCHAINS_AFFICHES + 1),
  ]);

  if (tableAbsente(erreurFiche)) return { ...vide, basePasAJour: true };
  // Une panne n'est pas « vous n'avez pas encore de fiche ».
  leverSiErreur(erreurFiche);

  const fiche = (fiches ?? [])[0];
  if (fiche === undefined) return vide;
  const avecFiche = { ...vide, ficheId: fiche.id };

  if (aVenir === null) return { ...avecFiche, basePasAJour: true };
  return { ...avecFiche, prochaine: aVenir[0] ?? null, suivantes: aVenir.slice(1) };
}
