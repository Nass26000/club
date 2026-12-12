/**
 * Feuille de match (XI-08) : lecture, écriture, et le calcul des minutes.
 *
 * La partie calcul est pure et se teste sans base ; le reste passe par le
 * dépôt comme partout ailleurs.
 */

import { ErreurBase, leverSiErreur } from "@/lib/club/erreurs";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { clientServeur } from "@/lib/supabase/serveur";

// Le calcul vit dans `metier`, que le navigateur charge aussi ; ce fichier-ci
// est réservé au serveur.
export { DUREE_MATCH, minutesJouees } from "@/lib/metier";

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

/** Une ligne de la vue `v_temps_jeu`, telle que la base la rend. */
export type LigneTempsJeu = {
  joueur_id: string;
  matchs_joues: number;
  matchs_titulaire: number;
  minutes: number;
  buts: number;
  passes_d: number;
  cartons_jaunes: number;
  cartons_rouges: number;
};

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

  const { data: joueurs, error: erreurJoueurs } = await supabase
    .from("joueurs")
    .select("id, prenom, nom, numero")
    .in("id", [...new Set(lignes.map((ligne) => ligne.joueur_id))])
    .returns<{ id: string; prenom: string; nom: string; numero: number | null }[]>();
  leverSiErreur(erreurJoueurs);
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

export type SaisieLigne = Omit<LigneFeuille, "id" | "joueurNom" | "numero">;

const aDesStats = (saisie: SaisieLigne): boolean =>
  saisie.buts > 0 || saisie.passesD > 0 || saisie.cartonsJaunes > 0 || saisie.cartonRouge;

/**
 * Entré à la minute 0, c'est être titulaire. Un titulaire décoché garde « 0 »
 * dans sa case : sans cette lecture, il comptait un match et 90 minutes.
 */
const minuteTapee = (saisie: SaisieLigne): number | null =>
  !saisie.titulaire && saisie.minuteEntree === 0 ? null : saisie.minuteEntree;

/** Un but, une passe ou un carton noté pour un joueur sans minute d'entrée. */
export function statsSansEntree(saisie: SaisieLigne): boolean {
  return !saisie.titulaire && minuteTapee(saisie) === null && aDesStats(saisie);
}

/** Le coup d'envoi est-il passé, à l'heure de Paris ? Sans heure, dès le jour du match. */
export function matchCommence(
  match: { date: string; heure: string | null },
  maintenant: Date = new Date()
): boolean {
  const jour = aujourdhuiAParis(maintenant);
  if (match.date !== jour) return match.date < jour;
  if (match.heure === null) return true;
  const heure = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    minute: "2-digit",
  }).format(maintenant);
  return match.heure.slice(0, 5) <= heure;
}

/**
 * Les colonnes à écrire. Un titulaire est entré au coup d'envoi : la minute 0
 * n'a pas à être tapée (vide, ses buts étaient effacés et son match non compté).
 * Avant le coup d'envoi (composition préparée), rien n'est compté : les minutes
 * de jeu ne regardent pas la date.
 * Pour un joueur jamais entré, la base refuse buts et cartons : on les met à
 * zéro, et l'écran le dit (`statsSansEntree`), jamais en silence.
 */
export function colonnesDeLaLigne(saisie: SaisieLigne, commence = true) {
  const minuteEntree =
    minuteTapee(saisie) ?? (saisie.titulaire && (commence || aDesStats(saisie)) ? 0 : null);
  const entre = minuteEntree !== null;
  return {
    titulaire: saisie.titulaire,
    minute_entree: minuteEntree,
    minute_sortie: saisie.minuteSortie,
    buts: entre ? saisie.buts : 0,
    passes_d: entre ? saisie.passesD : 0,
    cartons_jaunes: entre ? saisie.cartonsJaunes : 0,
    carton_rouge: entre ? saisie.cartonRouge : false,
  };
}

type ColonnesLigne = ReturnType<typeof colonnesDeLaLigne>;

/** Vrai si ce qui est en base dit déjà exactement ce qu'on veut écrire. */
export function ligneInchangee(enBase: ColonnesLigne, voulue: ColonnesLigne): boolean {
  return (Object.keys(voulue) as (keyof ColonnesLigne)[]).every((cle) => enBase[cle] === voulue[cle]);
}

/**
 * Enregistre la feuille entière. Les nouvelles lignes partent en un seul envoi ;
 * parmi les autres, seules celles qui ont changé sont réécrites, ensemble
 * (corriger un but ne réécrit pas 40 joueurs). Un refus est toujours levé, et
 * renvoyer la feuille la complète.
 */
export async function enregistrerFeuille(
  clubId: string,
  evenementId: string,
  saisies: readonly SaisieLigne[]
): Promise<void> {
  const supabase = await clientServeur();

  const [lecture, match] = await Promise.all([
    supabase
      .from("feuille_match")
      .select(
        "id, joueur_id, titulaire, minute_entree, minute_sortie, buts, passes_d, cartons_jaunes, carton_rouge"
      )
      .eq("evenement_id", evenementId)
      .returns<({ id: string; joueur_id: string } & ColonnesLigne)[]>(),
    supabase
      .from("evenements")
      .select("date, heure")
      .eq("id", evenementId)
      .maybeSingle<{ date: string; heure: string | null }>(),
  ]);
  leverSiErreur(lecture.error);
  leverSiErreur(match.error);
  const existantes = lecture.data;
  const commence = match.data === null || matchCommence(match.data);
  const parJoueur = new Map((existantes ?? []).map((ligne) => [ligne.joueur_id, ligne]));

  const nouvelles = saisies
    .filter((saisie) => !parJoueur.has(saisie.joueurId))
    .map((saisie) => ({
      club_id: clubId,
      evenement_id: evenementId,
      joueur_id: saisie.joueurId,
      ...colonnesDeLaLigne(saisie, commence),
    }));
  if (nouvelles.length > 0) {
    const { data, error } = await supabase.from("feuille_match").insert(nouvelles).select("id");
    leverSiErreur(error);
    if ((data ?? []).length !== nouvelles.length) throw new ErreurBase("ACCES_REFUSE");
  }

  await Promise.all(
    saisies.map(async (saisie) => {
      const enBase = parJoueur.get(saisie.joueurId);
      const voulue = colonnesDeLaLigne(saisie, commence);
      if (enBase === undefined || ligneInchangee(enBase, voulue)) return;
      const { data, error } = await supabase
        .from("feuille_match")
        .update(voulue)
        .eq("id", enBase.id)
        .select("id");
      leverSiErreur(error);
      // Refusée par la base, une modification touche zéro ligne SANS erreur (D60).
      if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
    })
  );
}

/** Le temps de jeu cumulé d'un joueur, lu dans la vue. */
export async function lireTempsDeJeu(joueurId: string): Promise<TempsDeJeu | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("v_temps_jeu")
    .select("matchs_joues, matchs_titulaire, minutes, buts, passes_d, cartons_jaunes, cartons_rouges")
    .eq("joueur_id", joueurId)
    .maybeSingle<Omit<LigneTempsJeu, "joueur_id">>();

  leverSiErreur(error);
  if (data === null) return null;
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
