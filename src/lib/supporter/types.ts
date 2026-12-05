/**
 * L'espace supporter (D86) : ce qu'un supporter lit SANS COMPTE, d'un club qui
 * a choisi de publier. Colle aux fonctions `supporter_*` de la migration 0017,
 * qui ne renvoient que ces colonnes-là.
 */

import type { Classement } from "@/lib/classement/types";

/** Un club publié, dans la liste « Choisir son club ». */
export type ClubPublic = { id: string; nom: string; ville: string };

/** La fiche publique : ni bureau, ni e-mail, ni siège. */
export type FichePublique = {
  id: string;
  nom: string;
  ville: string;
  ligue: string | null;
  district: string | null;
  couleurs: string | null;
  nombreEquipes: number | null;
  stades: { nom: string; adresse: string }[];
};

/** Un match du club : ni bilan, ni objectif. */
export type MatchPublic = {
  id: string;
  equipeId: string;
  equipe: string;
  /** AAAA-MM-JJ. */
  date: string;
  /** HH:MM, ou null. */
  heure: string | null;
  lieu: string | null;
  competition: string | null;
  adversaire: string | null;
  domicile: boolean | null;
  scorePour: number | null;
  scoreContre: number | null;
  annule: boolean;
};

/**
 * Un buteur d'un match. `nom` null : les buteurs dont le nom ne peut pas
 * paraître (pas d'accord, moins de 15 ans), regroupés en une ligne.
 */
export type ButeurPublic = { matchId: string; nom: string | null; buts: number };

/** Un joueur qui a accepté que son nom paraisse (15 ans et plus). */
export type JoueurPublic = { equipeId: string; equipe: string; prenom: string; nom: string; numero: number | null; postes: string[] };

/** Une équipe du club et le classement de sa poule. */
export type ClassementPublic = Classement & { equipe: string };

/**
 * Une « Actu club » (D88) : personne ne l'écrit, elle est tirée à la volée des
 * matchs et du classement du club. Rien n'est stocké.
 */
export type ActuClub = {
  cle: string;
  genre: "resultat" | "annule" | "prochain" | "classement";
  /** AAAA-MM-JJ : le jour du match, ou du relevé du classement. */
  date: string;
  equipe: string;
  titre: string;
  detail: string | null;
};

/** Une carte « Actu football » (D88) : un lien vers un site officiel, sans logo. */
export type LienOfficiel = { cle: "fff" | "ligue" | "district"; libelle: string; url: string };

/** Une actu publiée du club, écrite par le staff, telle que les supporters la lisent (D96). */
export type ActuPublique = { id: string; titre: string; texte: string; publieLe: string };

export type EspaceSupporter = {
  club: FichePublique;
  /** Les actus écrites par le staff (D96), les plus récentes d'abord ; vide sans la 0022. */
  actus: ActuPublique[];
  matchs: MatchPublic[];
  buteurs: ButeurPublic[];
  classements: ClassementPublic[];
  joueurs: JoueurPublic[];
};

/**
 * Le compte connecté, côté espace supporter (D87) :
 *   · `pas-a-jour` : la migration 0018 n'est pas jouée ;
 *   · `non` : connecté, mais pas encore supporter (case 15 ans à cocher) ;
 *   · sinon, le club qu'il suit (`null` tant qu'il n'a pas choisi).
 */
export type MonSuivi = "pas-a-jour" | "non" | { clubId: string | null };
