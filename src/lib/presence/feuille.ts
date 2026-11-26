/**
 * Feuille de match (XI-08) : lecture, écriture, et le calcul des minutes.
 *
 * La partie calcul est pure et se teste sans base ; le reste passe par le
 * dépôt comme partout ailleurs.
 */

import { ErreurBase, lireErreurBase, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

/** Durée d'un match, faute de mieux. Voir `minutesJouees`. */
export const DUREE_MATCH = 90;

/** Onze sur le terrain : au-delà, l'écran le signale sans rien bloquer. */
export const TITULAIRES_ATTENDUS = 11;

export type LigneFeuille = {
  id: string;
  joueurId: string;
  joueurNom: string;
  numero: number | null;
  titulaire: boolean;
  minuteEntree: number | null;
  minuteSortie: number | null;
  buts: number;
  passesD: number;
  cartonsJaunes: number;
  cartonRouge: boolean;
};

export type TempsDeJeu = {
  matchsJoues: number;
  matchsTitulaire: number;
  minutes: number;
  buts: number;
  passesD: number;
  cartonsJaunes: number;
  cartonsRouges: number;
};

/**
 * Minutes jouées sur un match.
 *
 * Une sortie vide veut dire « il a fini le match » : on compte jusqu'à 90.
 * C'est une convention, pas une mesure — le PRD ne demande pas les arrêts de
 * jeu, et personne ne les note au bord du terrain. L'écran le dit.
 *
 * Pas d'entrée = pas entré = zéro minute, même s'il était sur la feuille.
 */
export function minutesJouees(
  minuteEntree: number | null,
  minuteSortie: number | null
): number {
  if (minuteEntree === null) return 0;
  const sortie = minuteSortie ?? DUREE_MATCH;
  return Math.max(0, sortie - minuteEntree);
}

/** Le total d'une feuille, pour l'afficher en bas de l'écran. */
export function totalFeuille(lignes: readonly LigneFeuille[]): {
  titulaires: number;
  entres: number;
  buts: number;
  passesD: number;
  cartonsJaunes: number;
  cartonsRouges: number;
  tropDeTitulaires: boolean;
} {
  const titulaires = lignes.filter((ligne) => ligne.titulaire).length;
  return {
    titulaires,
    entres: lignes.filter((ligne) => ligne.minuteEntree !== null).length,
    buts: lignes.reduce((total, ligne) => total + ligne.buts, 0),
    passesD: lignes.reduce((total, ligne) => total + ligne.passesD, 0),
    cartonsJaunes: lignes.reduce((total, ligne) => total + ligne.cartonsJaunes, 0),
    cartonsRouges: lignes.filter((ligne) => ligne.cartonRouge).length,
    tropDeTitulaires: titulaires > TITULAIRES_ATTENDUS,
  };
}

// ---------------------------------------------------------------------------

type LigneBrute = {
  id: string;
  joueur_id: string;
  titulaire: boolean;
  minute_entree: number | null;
  minute_sortie: number | null;
  buts: number;
  passes_d: number;
  cartons_jaunes: number;
  carton_rouge: boolean;
};

const COLONNES =
  "id, joueur_id, titulaire, minute_entree, minute_sortie, buts, passes_d, " +
  "cartons_jaunes, carton_rouge";

function leverSiErreur(erreur: Parameters<typeof lireErreurBase>[0]): void {
  if (erreur === null) return;
  if (tableAbsente(erreur)) throw new ErreurBase("BASE_PAS_A_JOUR");
  throw new ErreurBase(lireErreurBase(erreur));
}

export async function lireFeuille(evenementId: string): Promise<LigneFeuille[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("feuille_match")
    .select(COLONNES)
    .eq("evenement_id", evenementId)
    .returns<LigneBrute[]>();
  leverSiErreur(error);

  const lignes = data ?? [];
  if (lignes.length === 0) return [];

  const { data: joueurs } = await supabase
    .from("joueurs")
    .select("id, prenom, nom, numero")
    .in("id", [...new Set(lignes.map((ligne) => ligne.joueur_id))])
    .returns<{ id: string; prenom: string; nom: string; numero: number | null }[]>();
  const parJoueur = new Map((joueurs ?? []).map((joueur) => [joueur.id, joueur]));

  return lignes
    .map((ligne) => {
      const joueur = parJoueur.get(ligne.joueur_id);
      return {
        id: ligne.id,
        joueurId: ligne.joueur_id,
        joueurNom: joueur === undefined ? "" : `${joueur.prenom} ${joueur.nom}`,
        numero: joueur?.numero ?? null,
        titulaire: ligne.titulaire,
        minuteEntree: ligne.minute_entree,
        minuteSortie: ligne.minute_sortie,
        buts: ligne.buts,
        passesD: ligne.passes_d,
        cartonsJaunes: ligne.cartons_jaunes,
        cartonRouge: ligne.carton_rouge,
      };
    })
    .sort(
      (a, b) =>
        Number(b.titulaire) - Number(a.titulaire) ||
        (a.numero ?? 999) - (b.numero ?? 999) ||
        a.joueurNom.localeCompare(b.joueurNom, "fr-FR")
    );
}

export type SaisieLigne = {
  joueurId: string;
  titulaire: boolean;
  minuteEntree: number | null;
  minuteSortie: number | null;
  buts: number;
  passesD: number;
  cartonsJaunes: number;
  cartonRouge: boolean;
};

/**
 * Enregistre la feuille entière. On réécrit chaque ligne plutôt que de
 * calculer un écart : la feuille est courte, et un enregistrement partiel
 * laisserait une composition à moitié juste.
 */
export async function enregistrerFeuille(
  clubId: string,
  evenementId: string,
  saisies: readonly SaisieLigne[]
): Promise<void> {
  const supabase = await clientServeur();

  const { data: existantes } = await supabase
    .from("feuille_match")
    .select("id, joueur_id")
    .eq("evenement_id", evenementId)
    .returns<{ id: string; joueur_id: string }[]>();
  const parJoueur = new Map((existantes ?? []).map((ligne) => [ligne.joueur_id, ligne.id]));

  for (const saisie of saisies) {
    const colonnes = {
      titulaire: saisie.titulaire,
      minute_entree: saisie.minuteEntree,
      minute_sortie: saisie.minuteSortie,
      // La base refuse des statistiques pour quelqu'un qui n'est pas entré :
      // on les remet à zéro ici plutôt que de lui renvoyer une erreur.
      buts: saisie.minuteEntree === null ? 0 : saisie.buts,
      passes_d: saisie.minuteEntree === null ? 0 : saisie.passesD,
      cartons_jaunes: saisie.minuteEntree === null ? 0 : saisie.cartonsJaunes,
      carton_rouge: saisie.minuteEntree === null ? false : saisie.cartonRouge,
    };

    const existante = parJoueur.get(saisie.joueurId);
    if (existante === undefined) {
      const { error } = await supabase
        .from("feuille_match")
        .insert({ club_id: clubId, evenement_id: evenementId, joueur_id: saisie.joueurId, ...colonnes })
        .select("id");
      leverSiErreur(error);
    } else {
      const { error } = await supabase
        .from("feuille_match")
        .update(colonnes)
        .eq("id", existante)
        .select("id");
      leverSiErreur(error);
    }
  }
}

/** Le temps de jeu cumulé d'un joueur, lu dans la vue. */
export async function lireTempsDeJeu(joueurId: string): Promise<TempsDeJeu | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("v_temps_jeu")
    .select("matchs_joues, matchs_titulaire, minutes, buts, passes_d, cartons_jaunes, cartons_rouges")
    .eq("joueur_id", joueurId)
    .maybeSingle<{
      matchs_joues: number;
      matchs_titulaire: number;
      minutes: number;
      buts: number;
      passes_d: number;
      cartons_jaunes: number;
      cartons_rouges: number;
    }>();

  if (error !== null || data === null) return null;
  return {
    matchsJoues: data.matchs_joues,
    matchsTitulaire: data.matchs_titulaire,
    minutes: data.minutes,
    buts: data.buts,
    passesD: data.passes_d,
    cartonsJaunes: data.cartons_jaunes,
    cartonsRouges: data.cartons_rouges,
  };
}
