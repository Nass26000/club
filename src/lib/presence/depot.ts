/**
 * Dépôt du module Présence : le seul endroit qui parle à `evenements`,
 * `convocations`, `regles_selection` et aux deux vues de calcul.
 *
 * Même discipline que partout : les filtres servent à choisir QUOI afficher,
 * la RLS décide de ce qu'on a le droit de voir.
 */

import { ErreurBase, lireErreurBase, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import {
  auDessusDuSeuil,
  tauxDepuisComptes,
  type Convocation,
  type Evenement,
  type LignePresence,
  type Motif,
  type RegleSelection,
  type Reponse,
  type TypeEvenement,
} from "./types";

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
  domicile: boolean | null;
  score_pour: number | null;
  score_contre: number | null;
  annule_le: string | null;
};

type LigneConvocation = {
  id: string;
  evenement_id: string;
  joueur_id: string;
  reponse: Reponse | null;
  motif: Motif | null;
  repondu_le: string | null;
  present: boolean | null;
  retard_min: number | null;
  pointe_le: string | null;
};

const COLONNES_EVENEMENT =
  "id, club_id, equipe_id, type, date, heure, lieu, objectif, bilan, " +
  "adversaire, domicile, score_pour, score_contre, annule_le";

const COLONNES_CONVOCATION =
  "id, evenement_id, joueur_id, reponse, motif, repondu_le, present, retard_min, pointe_le";

function leverSiErreur(erreur: Parameters<typeof lireErreurBase>[0]): void {
  if (erreur === null) return;
  if (tableAbsente(erreur)) throw new ErreurBase("BASE_PAS_A_JOUR");
  throw new ErreurBase(lireErreurBase(erreur));
}

async function nomsDesEquipes(clubId: string): Promise<Map<string, string>> {
  const supabase = await clientServeur();
  const { data } = await supabase
    .from("equipes")
    .select("id, nom")
    .eq("club_id", clubId)
    .returns<{ id: string; nom: string }[]>();
  return new Map((data ?? []).map((ligne) => [ligne.id, ligne.nom]));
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
    domicile: ligne.domicile,
    scorePour: ligne.score_pour,
    scoreContre: ligne.score_contre,
    annuleLe: ligne.annule_le,
  };
}

// ---------------------------------------------------------------------------
// E13 — calendrier
// ---------------------------------------------------------------------------

export async function listerEvenements(
  clubId: string,
  filtres: { equipeId?: string | undefined; depuis?: string | undefined } = {}
): Promise<{ evenements: Evenement[]; basePasAJour: boolean }> {
  const supabase = await clientServeur();

  let requete = supabase.from("evenements").select(COLONNES_EVENEMENT).eq("club_id", clubId);
  if (filtres.equipeId !== undefined) requete = requete.eq("equipe_id", filtres.equipeId);
  if (filtres.depuis !== undefined) requete = requete.gte("date", filtres.depuis);

  const { data, error } = await requete
    .order("date", { ascending: true })
    .order("heure", { ascending: true, nullsFirst: true })
    .returns<LigneEvenement[]>();

  if (tableAbsente(error)) return { evenements: [], basePasAJour: true };
  leverSiErreur(error);

  const noms = await nomsDesEquipes(clubId);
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
  const { data, error } = await supabase
    .from("evenements")
    .select(COLONNES_EVENEMENT)
    .eq("id", evenementId)
    .eq("club_id", clubId)
    .maybeSingle<LigneEvenement>();

  if (tableAbsente(error)) throw new ErreurBase("BASE_PAS_A_JOUR");
  if (error !== null || data === null) return null;

  const noms = await nomsDesEquipes(clubId);
  return enEvenement(data, noms.get(data.equipe_id) ?? "");
}

// ---------------------------------------------------------------------------
// Convocations
// ---------------------------------------------------------------------------

export async function listerConvocations(evenementId: string): Promise<Convocation[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("convocations")
    .select(COLONNES_CONVOCATION)
    .eq("evenement_id", evenementId)
    .returns<LigneConvocation[]>();
  leverSiErreur(error);

  const lignes = data ?? [];
  if (lignes.length === 0) return [];

  const { data: joueurs } = await supabase
    .from("joueurs")
    .select("id, prenom, nom, numero")
    .in("id", [...new Set(lignes.map((ligne) => ligne.joueur_id))])
    .returns<{ id: string; prenom: string; nom: string; numero: number | null }[]>();

  const parJoueur = new Map((joueurs ?? []).map((j) => [j.id, j]));

  return lignes
    .map((ligne) => {
      const joueur = parJoueur.get(ligne.joueur_id);
      return {
        id: ligne.id,
        evenementId: ligne.evenement_id,
        joueurId: ligne.joueur_id,
        joueurNom: joueur === undefined ? "" : `${joueur.prenom} ${joueur.nom}`,
        numero: joueur?.numero ?? null,
        reponse: ligne.reponse,
        motif: ligne.motif,
        reponduLe: ligne.repondu_le,
        present: ligne.present,
        retardMin: ligne.retard_min,
        pointeLe: ligne.pointe_le,
      };
    })
    .sort(
      (a, b) =>
        (a.numero ?? 999) - (b.numero ?? 999) || a.joueurNom.localeCompare(b.joueurNom, "fr-FR")
    );
}

/** Les convocations de la personne connectée, pour le calendrier d'un joueur. */
export async function mesConvocations(clubId: string): Promise<Map<string, Convocation>> {
  const supabase = await clientServeur();
  const { data: utilisateur } = await supabase.auth.getUser();
  const moi = utilisateur.user?.id;
  if (moi === undefined) return new Map();

  const { data: fiches } = await supabase
    .from("joueurs")
    .select("id, prenom, nom, numero")
    .eq("club_id", clubId)
    .eq("user_id", moi)
    .returns<{ id: string; prenom: string; nom: string; numero: number | null }[]>();

  const fiche = (fiches ?? [])[0];
  if (fiche === undefined) return new Map();

  const { data, error } = await supabase
    .from("convocations")
    .select(COLONNES_CONVOCATION)
    .eq("joueur_id", fiche.id)
    .returns<LigneConvocation[]>();
  if (error !== null) return new Map();

  return new Map(
    (data ?? []).map((ligne) => [
      ligne.evenement_id,
      {
        id: ligne.id,
        evenementId: ligne.evenement_id,
        joueurId: ligne.joueur_id,
        joueurNom: `${fiche.prenom} ${fiche.nom}`,
        numero: fiche.numero,
        reponse: ligne.reponse,
        motif: ligne.motif,
        reponduLe: ligne.repondu_le,
        present: ligne.present,
        retardMin: ligne.retard_min,
        pointeLe: ligne.pointe_le,
      },
    ])
  );
}

// ---------------------------------------------------------------------------
// E16 — tableau de présence
// ---------------------------------------------------------------------------

export async function lireRegleSelection(equipeId: string): Promise<RegleSelection | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("regles_selection")
    .select("id, equipe_id, seuil_pct, periode_semaines, active")
    .eq("equipe_id", equipeId)
    .eq("active", true)
    .maybeSingle<{
      id: string;
      equipe_id: string;
      seuil_pct: number;
      periode_semaines: number;
      active: boolean;
    }>();
  if (error !== null || data === null) return null;
  return {
    id: data.id,
    equipeId: data.equipe_id,
    seuilPct: data.seuil_pct,
    periodeSemaines: data.periode_semaines,
    active: data.active,
  };
}

/**
 * Le tableau de l'équipe. Les comptes viennent des deux vues SQL ; les taux et
 * la comparaison au seuil sont calculés ici, par les fonctions pures qui ont
 * leurs tests. La base compte, le code interprète.
 */
export async function lireTableauPresence(
  clubId: string,
  equipeId: string
): Promise<{ lignes: LignePresence[]; regle: RegleSelection | null }> {
  const supabase = await clientServeur();

  const { data: rattachements } = await supabase
    .from("joueurs_equipes")
    .select("joueur_id")
    .eq("equipe_id", equipeId)
    .is("jusqu", null)
    .returns<{ joueur_id: string }[]>();

  const identifiants = (rattachements ?? []).map((ligne) => ligne.joueur_id);
  if (identifiants.length === 0) return { lignes: [], regle: null };

  const { data: joueurs } = await supabase
    .from("joueurs")
    .select("id, prenom, nom, numero")
    .in("id", identifiants)
    .returns<{ id: string; prenom: string; nom: string; numero: number | null }[]>();

  const { data: taux, error: erreurTaux } = await supabase
    .from("v_taux_presence")
    .select("joueur_id, seances_convoque, seances_presentes, seances_4s, presentes_4s")
    .in("joueur_id", identifiants)
    .returns<
      {
        joueur_id: string;
        seances_convoque: number;
        seances_presentes: number;
        seances_4s: number;
        presentes_4s: number;
      }[]
    >();
  leverSiErreur(erreurTaux);

  const { data: series } = await supabase
    .from("v_series_presence")
    .select("joueur_id, serie")
    .in("joueur_id", identifiants)
    .returns<{ joueur_id: string; serie: number }[]>();

  const parTaux = new Map((taux ?? []).map((ligne) => [ligne.joueur_id, ligne]));
  const parSerie = new Map((series ?? []).map((ligne) => [ligne.joueur_id, ligne.serie]));
  const regle = await lireRegleSelection(equipeId);

  const lignes: LignePresence[] = (joueurs ?? [])
    .map((joueur) => {
      const comptes = parTaux.get(joueur.id);
      const tauxSaison = tauxDepuisComptes(
        comptes?.seances_presentes ?? 0,
        comptes?.seances_convoque ?? 0
      );
      const tauxQuatreSemaines = tauxDepuisComptes(
        comptes?.presentes_4s ?? 0,
        comptes?.seances_4s ?? 0
      );
      // Le seuil se lit sur la fenêtre qu'il annonce : 70 % sur 4 semaines.
      const tauxCompare = regle === null ? null : tauxQuatreSemaines;

      return {
        joueurId: joueur.id,
        nom: `${joueur.prenom} ${joueur.nom}`,
        numero: joueur.numero,
        tauxSaison,
        tauxQuatreSemaines,
        serie: parSerie.get(joueur.id) ?? 0,
        seancesConvoque: comptes?.seances_convoque ?? 0,
        seances4s: comptes?.seances_4s ?? 0,
        auDessusDuSeuil: auDessusDuSeuil(tauxCompare, regle?.seuilPct ?? null),
      };
    })
    .sort(
      (a, b) => (a.numero ?? 999) - (b.numero ?? 999) || a.nom.localeCompare(b.nom, "fr-FR")
    );

  return { lignes, regle };
}

// ---------------------------------------------------------------------------
// Écritures
// ---------------------------------------------------------------------------

export type ChampsEvenement = {
  equipeId: string;
  type: TypeEvenement;
  date: string;
  heure: string | null;
  lieu: string | null;
  objectif: string | null;
  adversaire: string | null;
  /** Match à domicile, à l'extérieur, ou non précisé. Toujours `null` pour une séance. */
  domicile: boolean | null;
};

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
    })
    .select("id")
    .returns<{ id: string }[]>();

  leverSiErreur(error);
  const identifiant = (data ?? [])[0]?.id;
  if (identifiant === undefined) throw new ErreurBase("ACCES_REFUSE");
  return identifiant;
}

/** Convoque tous les joueurs rattachés à l'équipe, sans doublon. */
export async function convoquerEquipe(
  clubId: string,
  evenementId: string,
  equipeId: string
): Promise<number> {
  const supabase = await clientServeur();

  const { data: rattachements } = await supabase
    .from("joueurs_equipes")
    .select("joueur_id")
    .eq("equipe_id", equipeId)
    .is("jusqu", null)
    .returns<{ joueur_id: string }[]>();

  const { data: deja } = await supabase
    .from("convocations")
    .select("joueur_id")
    .eq("evenement_id", evenementId)
    .returns<{ joueur_id: string }[]>();

  const dejaConvoques = new Set((deja ?? []).map((ligne) => ligne.joueur_id));
  const aConvoquer = (rattachements ?? [])
    .map((ligne) => ligne.joueur_id)
    .filter((identifiant) => !dejaConvoques.has(identifiant));

  if (aConvoquer.length === 0) return 0;

  const { data, error } = await supabase
    .from("convocations")
    .insert(
      aConvoquer.map((joueurId) => ({
        club_id: clubId,
        evenement_id: evenementId,
        joueur_id: joueurId,
      }))
    )
    .select("id");

  leverSiErreur(error);
  return (data ?? []).length;
}

export async function pointer(
  convocationId: string,
  present: boolean | null,
  retardMin: number | null
): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("convocations")
    .update({
      present,
      // On n'est pas en retard quand on n'est pas là : la base le refuserait.
      retard_min: present === true ? retardMin : null,
      pointe_le: present === null ? null : new Date().toISOString(),
    })
    .eq("id", convocationId)
    .select("id");

  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

export async function repondre(
  convocationId: string,
  reponse: Reponse | null,
  motif: Motif | null
): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("repondre_a_convocation", {
    p_convocation: convocationId,
    p_reponse: reponse,
    p_motif: motif,
  });
  leverSiErreur(error);
}

/**
 * Le staff saisit la réponse d'un joueur qui n'a pas de compte — le cas
 * courant au début. La base vérifie qu'il encadre bien l'équipe, et le journal
 * garde qui a répondu pour qui.
 */
export async function saisirReponsePour(
  convocationId: string,
  reponse: Reponse | null,
  motif: Motif | null
): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("saisir_reponse_pour", {
    p_convocation: convocationId,
    p_reponse: reponse,
    p_motif: motif,
  });
  leverSiErreur(error);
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

export async function reglerSeuil(
  clubId: string,
  equipeId: string,
  seuilPct: number,
  periodeSemaines: number
): Promise<void> {
  const supabase = await clientServeur();
  const existante = await lireRegleSelection(equipeId);

  if (existante === null) {
    const { data, error } = await supabase
      .from("regles_selection")
      .insert({
        club_id: clubId,
        equipe_id: equipeId,
        seuil_pct: seuilPct,
        periode_semaines: periodeSemaines,
        active: true,
      })
      .select("id");
    leverSiErreur(error);
    if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
    return;
  }

  const { data, error } = await supabase
    .from("regles_selection")
    .update({ seuil_pct: seuilPct, periode_semaines: periodeSemaines })
    .eq("id", existante.id)
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}
