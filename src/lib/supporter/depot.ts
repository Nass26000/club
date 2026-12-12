/**
 * Dépôt de l'espace supporter (D86, D87) : le seul endroit qui appelle les
 * fonctions `supporter_*`. Depuis la 0018, elles exigent un compte connecté,
 * et ne renvoient rien d'un club qui n'a pas publié son espace.
 */

import { cache } from "react";

import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import { aQuinzeAns, regrouperClassements, type LigneClassementPublic } from "./calculs";
import type {
  ButeurPublic,
  ActuPublique,
  ClubPublic,
  EspaceSupporter,
  FichePublique,
  JoueurPublic,
  MatchPublic,
  MonSuivi,
} from "./types";

type LigneClub = { id: string; nom: string; ville: string };
type LigneFiche = LigneClub & {
  ligue: string | null;
  district: string | null;
  couleurs: string | null;
  nombre_equipes: number | null;
  stades: { nom: string; adresse: string }[] | null;
};
type LigneMatch = {
  id: string;
  equipe_id: string;
  equipe: string;
  date: string;
  heure: string | null;
  lieu: string | null;
  competition: string | null;
  adversaire: string | null;
  domicile: boolean | null;
  score_pour: number | null;
  score_contre: number | null;
  annule: boolean;
};
type LigneJoueur = { equipe_id: string; equipe: string; prenom: string; nom: string; numero: number | null; postes: string[] };
type LigneButeur = { evenement_id: string; prenom: string | null; nom: string | null; buts: number };

/** Les clubs publiés. `"pas-a-jour"` tant que la 0017 n'est pas jouée. */
export async function listerClubsPublics(): Promise<ClubPublic[] | "pas-a-jour"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("supporter_clubs");
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  return ((data ?? []) as LigneClub[]).map((ligne) => ({ id: ligne.id, nom: ligne.nom, ville: ligne.ville }));
}

/** HH:MM:SS → HH:MM. */
function heure(valeur: string | null): string | null {
  return valeur === null ? null : valeur.slice(0, 5);
}

type LigneActu = { id: string; titre: string; texte: string; publie_le: string };

/**
 * Tout l'espace d'un club publié. `null` si le club n'existe pas ou n'a pas
 * publié (les deux répondent pareil, exprès) ; `"pas-a-jour"` sans la 0017.
 */
export async function lireEspaceSupporter(clubId: string): Promise<EspaceSupporter | null | "pas-a-jour"> {
  const supabase = await clientServeur();
  const parametre = { p_club: clubId };
  const [fiche, matchs, classements, joueurs, buteurs, actus] = await Promise.all([
    supabase.rpc("supporter_club", parametre),
    supabase.rpc("supporter_matchs", parametre),
    supabase.rpc("supporter_classements", parametre),
    supabase.rpc("supporter_joueurs", parametre),
    supabase.rpc("supporter_buteurs", parametre),
    // Les actus écrites par le staff (D96). Fermées tant que la 0022 n'est pas
    // jouée (refus de la base) : l'Actu club garde alors ses actus calculées.
    supabase.rpc("supporter_actualites", parametre),
  ]);
  for (const reponse of [fiche, matchs, classements, joueurs, buteurs]) {
    if (tableAbsente(reponse.error)) return "pas-a-jour";
    leverSiErreur(reponse.error);
  }
  const club = ((fiche.data ?? []) as LigneFiche[])[0];
  if (club === undefined) return null;

  const ficheClub: FichePublique = {
    id: club.id,
    nom: club.nom,
    ville: club.ville,
    ligue: club.ligue,
    district: club.district,
    couleurs: club.couleurs,
    nombreEquipes: club.nombre_equipes,
    stades: club.stades ?? [],
  };
  return {
    club: ficheClub,
    // Avant la 0022 (refus) comme en cas de panne : pas d'actu écrite, et l'Actu
    // club calculée (matchs, classement) reste affichée. Rien ne casse l'écran.
    actus:
      actus.error !== null && /permission denied/iu.test(actus.error.message)
        ? []
        : ((actus.data ?? []) as LigneActu[]).map(
            (ligne): ActuPublique => ({
              id: ligne.id,
              titre: ligne.titre,
              texte: ligne.texte,
              publieLe: ligne.publie_le,
            })
          ),
    matchs: ((matchs.data ?? []) as LigneMatch[]).map(
      (ligne): MatchPublic => ({
        id: ligne.id,
        equipeId: ligne.equipe_id,
        equipe: ligne.equipe,
        date: ligne.date,
        heure: heure(ligne.heure),
        lieu: ligne.lieu,
        competition: ligne.competition,
        adversaire: ligne.adversaire,
        domicile: ligne.domicile,
        scorePour: ligne.score_pour,
        scoreContre: ligne.score_contre,
        annule: ligne.annule,
      })
    ),
    classements: regrouperClassements((classements.data ?? []) as LigneClassementPublic[]),
    joueurs: ((joueurs.data ?? []) as LigneJoueur[]).map(
      (ligne): JoueurPublic => ({
        equipeId: ligne.equipe_id,
        equipe: ligne.equipe,
        prenom: ligne.prenom,
        nom: ligne.nom,
        numero: ligne.numero,
        postes: ligne.postes,
      })
    ),
    buteurs: ((buteurs.data ?? []) as LigneButeur[]).map(
      (ligne): ButeurPublic => ({
        matchId: ligne.evenement_id,
        nom: ligne.prenom === null || ligne.nom === null ? null : `${ligne.prenom} ${ligne.nom}`,
        buts: ligne.buts,
      })
    ),
  };
}

/**
 * Le compte connecté est-il supporter, et quel club suit-il ? Sa propre ligne
 * seulement (RLS). Lu une fois par requête : la barre et l'écran s'en servent.
 */
export const lireMonSuivi = cache(async function lireMonSuivi(): Promise<MonSuivi> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("supporters")
    .select("club_id")
    .maybeSingle<{ club_id: string | null }>();
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  return data === null ? "non" : { clubId: data.club_id };
});

/** Devenir supporter : la case « J'ai 15 ans ou plus » est obligatoire (la base vérifie). */
export async function devenirSupporter(quinzeAns: boolean): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("devenir_supporter", { p_quinze_ans: quinzeAns });
  leverSiErreur(error);
}

/** Suivre un club publié, ou plus aucun (`null`). La base refuse un club non publié. */
export async function suivreClub(clubId: string | null): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("suivre_club", { p_club: clubId });
  leverSiErreur(error);
}

/** Supprimer son compte : seulement un compte qui n'est QUE supporter (la base vérifie). */
export async function supprimerMonCompteSupporter(): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("supprimer_mon_compte_supporter");
  leverSiErreur(error);
}

/** Publie (ou retire) l'espace supporter du club : le responsable seul (la base vérifie). */
export async function publierEspaceSupporter(clubId: string, publie: boolean): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("publier_espace_supporter", { p_club: clubId, p_publie: publie });
  leverSiErreur(error);
}

/**
 * L'accord du joueur connecté pour que son nom paraisse, sur UNE de ses fiches
 * (15 ans et plus, membre actif du club : la base vérifie).
 */
export async function accepterNomPublic(joueurId: string, accord: boolean): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("accepter_nom_public", { p_joueur: joueurId, p_accord: accord });
  leverSiErreur(error);
}

/** La date de publication de l'espace du club, `null` s'il n'est pas publié, `"pas-a-jour"` sans la 0017. */
export async function lirePublication(clubId: string): Promise<string | null | "pas-a-jour"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("clubs")
    .select("supporter_publie_le")
    .eq("id", clubId)
    .maybeSingle<{ supporter_publie_le: string | null }>();
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  if (data === null) throw new ErreurBase("ACCES_REFUSE");
  return data.supporter_publie_le;
}

/** L'accord d'un joueur : sa date, et s'il a l'âge de le donner. */
export type AccordNomPublic = { joueurId: string; accordLe: string | null; quinzeAnsOuPlus: boolean };

/**
 * L'accord du joueur connecté dans ce club (sa propre fiche). `null` s'il n'a
 * pas de fiche, `"pas-a-jour"` sans la 0017.
 */
export async function lireMonAccord(
  clubId: string,
  personneId: string,
  aujourdhui: string
): Promise<AccordNomPublic | null | "pas-a-jour"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .select("id, date_naissance, nom_public_le")
    .eq("club_id", clubId)
    .eq("user_id", personneId)
    .limit(1)
    .returns<{ id: string; date_naissance: string; nom_public_le: string | null }[]>();
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  const fiche = data?.[0];
  if (fiche === undefined) return null;
  return {
    joueurId: fiche.id,
    accordLe: fiche.nom_public_le,
    quinzeAnsOuPlus: aQuinzeAns(fiche.date_naissance, aujourdhui),
  };
}

/** Les accords que le joueur connecté a donnés (nom public, partage), ou `null` sans fiche. */
export async function lireMesAccords(
  clubId: string,
  personneId: string
): Promise<{ joueurId: string; nomPublic: boolean; partage: boolean } | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .select("id, nom_public_le, consentement_partage_le")
    .eq("club_id", clubId)
    .eq("user_id", personneId)
    .limit(1)
    .returns<
      { id: string; nom_public_le: string | null; consentement_partage_le: string | null }[]
    >();
  leverSiErreur(error);
  const fiche = data?.[0];
  if (fiche === undefined) return null;
  return {
    joueurId: fiche.id,
    nomPublic: fiche.nom_public_le !== null,
    partage: fiche.consentement_partage_le !== null,
  };
}

/** L'accord d'un joueur, lu par le staff sur sa fiche. `"pas-a-jour"` sans la 0017. */
export async function lireAccordDuJoueur(joueurId: string): Promise<string | null | "pas-a-jour"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .select("nom_public_le")
    .eq("id", joueurId)
    .maybeSingle<{ nom_public_le: string | null }>();
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  return data?.nom_public_le ?? null;
}
