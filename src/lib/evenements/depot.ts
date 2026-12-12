/**
 * Dépôt des événements (entraînements et matchs) : le seul endroit qui parle à
 * la table `evenements`. Les tables de présence ne sont plus lues (D74).
 *
 * Même discipline que partout : les filtres servent à choisir QUOI afficher,
 * la RLS décide de ce qu'on a le droit de voir.
 */

import { listerEquipes } from "@/lib/club/depot";
import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import type { Evenement, TypeEvenement } from "./types";

type LigneEvenement = {
  id: string;
  club_id: string;
  equipe_id: string;
  type: TypeEvenement;
  date: string;
  heure: string | null;
  lieu: string | null;
  objectif: string | null;
  bilan: string | null;
  adversaire: string | null;
  /** Absente tant que la migration 0016 n'est pas jouée. */
  competition?: string | null;
  domicile: boolean | null;
  score_pour: number | null;
  score_contre: number | null;
  annule_le: string | null;
};

const COLONNES_SANS_COMPETITION =
  "id, club_id, equipe_id, type, date, heure, lieu, objectif, bilan, " +
  "adversaire, domicile, score_pour, score_contre, annule_le";
const COLONNES_EVENEMENT = `${COLONNES_SANS_COMPETITION}, competition`;

/**
 * La colonne `competition` arrive avec la migration 0016 (D85). Tant qu'elle
 * n'est pas jouée, le calendrier doit rester lisible : on relit alors sans elle,
 * au lieu d'afficher « base pas à jour » pour tout le module.
 */
function sansCompetition(erreur: { message?: string } | null): boolean {
  return erreur !== null && /competition/u.test(erreur.message ?? "");
}

/** Le nom de chaque équipe. Illisibles, les rendez-vous s'affichent quand même, sans leur équipe. */
async function nomsDesEquipes(clubId: string): Promise<Map<string, string>> {
  const equipes = await listerEquipes(clubId).catch(() => []);
  return new Map(equipes.map((equipe) => [equipe.id, equipe.nom]));
}

function enEvenement(ligne: LigneEvenement, equipeNom: string): Evenement {
  return {
    id: ligne.id,
    clubId: ligne.club_id,
    equipeId: ligne.equipe_id,
    equipeNom,
    type: ligne.type,
    date: ligne.date,
    heure: ligne.heure === null ? null : ligne.heure.slice(0, 5),
    lieu: ligne.lieu,
    objectif: ligne.objectif,
    bilan: ligne.bilan,
    adversaire: ligne.adversaire,
    competition: ligne.competition ?? null,
    domicile: ligne.domicile,
    scorePour: ligne.score_pour,
    scoreContre: ligne.score_contre,
    annuleLe: ligne.annule_le,
  };
}

// ---------------------------------------------------------------------------
// Lecture (calendrier, Entraînement, accueils)
// ---------------------------------------------------------------------------

export async function listerEvenements(
  clubId: string,
  filtres: { equipeId?: string | undefined; depuis?: string | undefined } = {}
): Promise<{ evenements: Evenement[]; basePasAJour: boolean }> {
  const supabase = await clientServeur();

  const lire = async (colonnes: string) => {
    let requete = supabase.from("evenements").select(colonnes).eq("club_id", clubId);
    if (filtres.equipeId !== undefined) requete = requete.eq("equipe_id", filtres.equipeId);
    if (filtres.depuis !== undefined) requete = requete.gte("date", filtres.depuis);
    return requete
      .order("date", { ascending: true })
      .order("heure", { ascending: true, nullsFirst: true })
      .returns<LigneEvenement[]>();
  };

  const [premiere, noms] = await Promise.all([lire(COLONNES_EVENEMENT), nomsDesEquipes(clubId)]);
  let { data, error } = premiere;
  if (sansCompetition(error)) ({ data, error } = await lire(COLONNES_SANS_COMPETITION));

  if (tableAbsente(error)) return { evenements: [], basePasAJour: true };
  leverSiErreur(error);

  return {
    evenements: (data ?? []).map((ligne) => enEvenement(ligne, noms.get(ligne.equipe_id) ?? "")),
    basePasAJour: false,
  };
}

export async function lireEvenement(
  evenementId: string,
  clubId: string
): Promise<Evenement | null> {
  const supabase = await clientServeur();
  const lire = async (colonnes: string) =>
    supabase
      .from("evenements")
      .select(colonnes)
      .eq("id", evenementId)
      .eq("club_id", clubId)
      .maybeSingle<LigneEvenement>();

  const [premiere, noms] = await Promise.all([lire(COLONNES_EVENEMENT), nomsDesEquipes(clubId)]);
  let { data, error } = premiere;
  if (sansCompetition(error)) ({ data, error } = await lire(COLONNES_SANS_COMPETITION));

  if (tableAbsente(error)) throw new ErreurBase("BASE_PAS_A_JOUR");
  leverSiErreur(error);
  if (data === null) return null;

  return enEvenement(data, noms.get(data.equipe_id) ?? "");
}

// ---------------------------------------------------------------------------
// Écritures
// ---------------------------------------------------------------------------

/** Pour une séance, `adversaire` et `domicile` partent à `null` (voir `creerEvenement`). */
export type ChampsEvenement = Omit<
  Evenement,
  "id" | "clubId" | "equipeNom" | "bilan" | "scorePour" | "scoreContre" | "annuleLe"
>;

export async function creerEvenement(
  clubId: string,
  champs: ChampsEvenement
): Promise<string> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("evenements")
    .insert({
      club_id: clubId,
      equipe_id: champs.equipeId,
      type: champs.type,
      date: champs.date,
      heure: champs.heure,
      lieu: champs.lieu,
      objectif: champs.objectif,
      adversaire: champs.type === "match" ? champs.adversaire : null,
      // La base refuse « domicile » sur une séance : on ne lui envoie même pas.
      domicile: champs.type === "match" ? champs.domicile : null,
      // Envoyée seulement quand on l'a saisie. Ainsi, avant la migration 0016,
      // un match sans compétition se crée encore.
      ...(champs.type === "match" && champs.competition !== null
        ? { competition: champs.competition }
        : {}),
    })
    .select("id")
    .returns<{ id: string }[]>();

  leverSiErreur(error);
  const identifiant = (data ?? [])[0]?.id;
  if (identifiant === undefined) throw new ErreurBase("ACCES_REFUSE");
  return identifiant;
}

export async function enregistrerBilan(
  evenementId: string,
  bilan: string | null,
  scorePour: number | null,
  scoreContre: number | null
): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("evenements")
    .update({ bilan, score_pour: scorePour, score_contre: scoreContre })
    .eq("id", evenementId)
    .select("id");

  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

export async function annulerEvenement(evenementId: string, annule: boolean): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("evenements")
    .update({ annule_le: annule ? new Date().toISOString() : null })
    .eq("id", evenementId)
    .select("id");

  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}
