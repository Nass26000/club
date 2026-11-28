/**
 * Statistiques du club : ce que la feuille de match raconte une fois relue.
 *
 * Rien n'est calculé en base et stocké : tout se recompte à la volée, comme les
 * rangs et les séries (règle de `CLAUDE.md`). Et rien n'est noté : des buts, des
 * passes, des minutes, des cartons — des faits, pas une appréciation.
 */

import { ErreurBase, lireErreurBase, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

export type LigneStat = {
  joueurId: string;
  nom: string;
  numero: number | null;
  equipeNom: string | null;
  matchs: number;
  matchsTitulaire: number;
  minutes: number;
  buts: number;
  passesD: number;
  cartonsJaunes: number;
  cartonsRouges: number;
};

/**
 * Le bilan du club, dans les colonnes d'un classement : joués, gagnés, nuls,
 * perdus, buts pour, buts contre, différence, points.
 *
 * Une seule ligne, la nôtre. CLUB XI ne connaît pas les résultats des autres
 * clubs de la poule — il faudrait les saisir à la main chaque semaine, et ce
 * n'est pas ce que le club nous demande. Le PRD cite le classement comme un
 * indicateur « suivi sans objectif » : on suit donc le nôtre.
 */
export type BilanClub = {
  joues: number;
  gagnes: number;
  nuls: number;
  perdus: number;
  butsPour: number;
  butsContre: number;
  difference: number;
  points: number;
  /** Matchs terminés sans encaisser : l'« invincibilité » de la capture. */
  sansEncaisser: number;
  /** Matchs joués sans marquer : l'autre moitié de l'histoire. */
  sansMarquer: number;
};

/** Trois points la victoire, un le nul : le barème de la Ligue 1 comme de la R3. */
const POINTS_VICTOIRE = 3;
const POINTS_NUL = 1;

type LigneTempsJeu = {
  joueur_id: string;
  matchs_joues: number;
  matchs_titulaire: number;
  minutes: number;
  buts: number;
  passes_d: number;
  cartons_jaunes: number;
  cartons_rouges: number;
};

function leverSiErreur(erreur: Parameters<typeof lireErreurBase>[0]): void {
  if (erreur === null) return;
  if (tableAbsente(erreur)) throw new ErreurBase("BASE_PAS_A_JOUR");
  throw new ErreurBase(lireErreurBase(erreur));
}

/**
 * Les statistiques de tous les joueurs que l'on a le droit de voir.
 *
 * C'est la RLS qui décide : un entraîneur voit ses équipes, le responsable tout
 * le club, un joueur sa seule ligne. L'écran ne filtre rien.
 */
export async function listerStatistiques(
  clubId: string
): Promise<{ lignes: LigneStat[]; basePasAJour: boolean }> {
  const supabase = await clientServeur();

  const { data: joueurs, error } = await supabase
    .from("joueurs")
    .select("id, prenom, nom, numero")
    .eq("club_id", clubId)
    .returns<{ id: string; prenom: string; nom: string; numero: number | null }[]>();

  if (tableAbsente(error)) return { lignes: [], basePasAJour: true };
  leverSiErreur(error);

  const effectif = joueurs ?? [];
  if (effectif.length === 0) return { lignes: [], basePasAJour: false };

  const identifiants = effectif.map((joueur) => joueur.id);

  const { data: temps, error: erreurTemps } = await supabase
    .from("v_temps_jeu")
    .select(
      "joueur_id, matchs_joues, matchs_titulaire, minutes, buts, passes_d, cartons_jaunes, cartons_rouges"
    )
    .in("joueur_id", identifiants)
    .returns<LigneTempsJeu[]>();

  if (tableAbsente(erreurTemps)) return { lignes: [], basePasAJour: true };

  // L'équipe du moment, pour la colonne « Équipe » de la capture.
  const { data: rattachements } = await supabase
    .from("joueurs_equipes")
    .select("joueur_id, equipe_id, jusqu")
    .eq("club_id", clubId)
    .returns<{ joueur_id: string; equipe_id: string; jusqu: string | null }[]>();

  const { data: equipes } = await supabase
    .from("equipes")
    .select("id, nom")
    .eq("club_id", clubId)
    .returns<{ id: string; nom: string }[]>();

  const aujourdhui = new Date().toISOString().slice(0, 10);
  const nomDeLEquipe = new Map((equipes ?? []).map((ligne) => [ligne.id, ligne.nom]));
  const equipeDuJoueur = new Map<string, string>();
  for (const ligne of rattachements ?? []) {
    if (ligne.jusqu !== null && ligne.jusqu < aujourdhui) continue;
    const nom = nomDeLEquipe.get(ligne.equipe_id);
    if (nom !== undefined) equipeDuJoueur.set(ligne.joueur_id, nom);
  }

  const parJoueur = new Map((temps ?? []).map((ligne) => [ligne.joueur_id, ligne]));

  const lignes = effectif.map((joueur) => {
    const compte = parJoueur.get(joueur.id);
    return {
      joueurId: joueur.id,
      nom: `${joueur.prenom} ${joueur.nom}`,
      numero: joueur.numero,
      equipeNom: equipeDuJoueur.get(joueur.id) ?? null,
      matchs: compte?.matchs_joues ?? 0,
      matchsTitulaire: compte?.matchs_titulaire ?? 0,
      minutes: compte?.minutes ?? 0,
      buts: compte?.buts ?? 0,
      passesD: compte?.passes_d ?? 0,
      cartonsJaunes: compte?.cartons_jaunes ?? 0,
      cartonsRouges: compte?.cartons_rouges ?? 0,
    };
  });

  return { lignes, basePasAJour: false };
}

/**
 * Le bilan du club sur les matchs terminés.
 *
 * Un match sans score saisi ne compte pas : il n'est pas « nul 0-0 », il est
 * *pas encore renseigné*. Confondre les deux ferait un bilan faux, et un bilan
 * faux se publie aussi vite qu'un vrai.
 */
export async function lireBilanClub(
  clubId: string,
  equipeId?: string
): Promise<{ bilan: BilanClub; basePasAJour: boolean }> {
  const vide: BilanClub = {
    joues: 0,
    gagnes: 0,
    nuls: 0,
    perdus: 0,
    butsPour: 0,
    butsContre: 0,
    difference: 0,
    points: 0,
    sansEncaisser: 0,
    sansMarquer: 0,
  };

  const supabase = await clientServeur();
  let requete = supabase
    .from("evenements")
    .select("score_pour, score_contre, annule_le, equipe_id")
    .eq("club_id", clubId)
    .eq("type", "match");
  if (equipeId !== undefined) requete = requete.eq("equipe_id", equipeId);

  const { data, error } = await requete.returns<
    {
      score_pour: number | null;
      score_contre: number | null;
      annule_le: string | null;
      equipe_id: string;
    }[]
  >();

  if (tableAbsente(error)) return { bilan: vide, basePasAJour: true };
  leverSiErreur(error);

  const bilan = { ...vide };
  for (const match of data ?? []) {
    if (match.annule_le !== null) continue;
    if (match.score_pour === null || match.score_contre === null) continue;

    bilan.joues++;
    bilan.butsPour += match.score_pour;
    bilan.butsContre += match.score_contre;
    if (match.score_contre === 0) bilan.sansEncaisser++;
    if (match.score_pour === 0) bilan.sansMarquer++;

    if (match.score_pour > match.score_contre) bilan.gagnes++;
    else if (match.score_pour === match.score_contre) bilan.nuls++;
    else bilan.perdus++;
  }

  bilan.difference = bilan.butsPour - bilan.butsContre;
  bilan.points = bilan.gagnes * POINTS_VICTOIRE + bilan.nuls * POINTS_NUL;

  return { bilan, basePasAJour: false };
}
