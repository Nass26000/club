/**
 * Calculs de l'espace supporter (D86), sans base : dernier et prochain match,
 * buteurs d'un match, extrait du classement autour du club, cookie du club
 * favori.
 */

import type { LigneClassement } from "@/lib/classement/types";

import type { ButeurPublic, ClassementPublic, MatchPublic } from "./types";

/** Le nom du cookie du club favori : un identifiant de club, rien d'autre. */
export const COOKIE_CLUB_FAVORI = "club_favori";

const FORME_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/** Un identifiant de club bien formé, ou null (cookie absent ou trafiqué). */
export function lireIdentifiantClub(valeur: string | undefined | null): string | null {
  if (valeur === undefined || valeur === null) return null;
  const propre = valeur.trim().toLowerCase();
  return FORME_UUID.test(propre) ? propre : null;
}

/** Un match joué : les deux scores sont connus et il n'a pas été annulé. */
export function estJoue(match: MatchPublic): boolean {
  return !match.annule && match.scorePour !== null && match.scoreContre !== null;
}

function cle(match: MatchPublic): string {
  return `${match.date} ${match.heure ?? "99:99"}`;
}

/** Les matchs joués, du plus récent au plus ancien. */
export function resultats(matchs: readonly MatchPublic[]): MatchPublic[] {
  return matchs.filter(estJoue).sort((a, b) => cle(b).localeCompare(cle(a)));
}

/** Les matchs à venir (aujourd'hui compris, sans score, non annulés), du plus proche au plus lointain. */
export function aVenir(matchs: readonly MatchPublic[], aujourdhui: string): MatchPublic[] {
  return matchs
    .filter((match) => !match.annule && !estJoue(match) && match.date >= aujourdhui)
    .sort((a, b) => cle(a).localeCompare(cle(b)));
}

/** « victoire », « nul » ou « defaite », du point de vue du club. */
export function issue(match: MatchPublic): "victoire" | "nul" | "defaite" | null {
  if (!estJoue(match) || match.scorePour === null || match.scoreContre === null) return null;
  if (match.scorePour > match.scoreContre) return "victoire";
  if (match.scorePour < match.scoreContre) return "defaite";
  return "nul";
}

/**
 * Les buteurs d'un match : les noms acceptés, puis le nombre de buts des
 * autres (sans dire qui).
 */
export function buteursDuMatch(
  buteurs: readonly ButeurPublic[],
  matchId: string
): { noms: { nom: string; buts: number }[]; autres: number } {
  const noms: { nom: string; buts: number }[] = [];
  let autres = 0;
  for (const buteur of buteurs) {
    if (buteur.matchId !== matchId) continue;
    if (buteur.nom === null) autres += buteur.buts;
    else noms.push({ nom: buteur.nom, buts: buteur.buts });
  }
  return { noms, autres };
}

/**
 * Un extrait du classement autour du club : sa ligne et celles d'à côté
 * (`autour` de chaque côté), en gardant toujours le nombre de lignes demandé.
 */
export function extraitAutourDuClub(lignes: readonly LigneClassement[], autour = 2): LigneClassement[] {
  const index = lignes.findIndex((ligne) => ligne.estNous);
  const taille = 2 * autour + 1;
  if (index === -1 || lignes.length <= taille) return lignes.slice(0, taille);
  const debut = Math.min(Math.max(0, index - autour), lignes.length - taille);
  return lignes.slice(debut, debut + taille);
}

/** Une ligne de `supporter_classements` : l'en-tête répété sur chaque équipe. */
export type LigneClassementPublic = {
  equipe_id: string;
  equipe_club: string;
  competition: string;
  journee: number;
  arrete_le: string;
  place: number;
  equipe: string;
  est_nous: boolean;
  points: number;
  joues: number;
  gagnes: number;
  nuls: number;
  perdus: number;
  buts_pour: number;
  buts_contre: number;
};

/** Regroupe les lignes des classements par équipe, dans l'ordre reçu. */
export function regrouperClassements(lignes: readonly LigneClassementPublic[]): ClassementPublic[] {
  const parEquipe = new Map<string, ClassementPublic>();
  for (const ligne of lignes) {
    let classement = parEquipe.get(ligne.equipe_id);
    if (classement === undefined) {
      classement = {
        equipeId: ligne.equipe_id,
        equipe: ligne.equipe_club,
        competition: ligne.competition,
        journee: ligne.journee,
        arreteLe: ligne.arrete_le,
        lignes: [],
      };
      parEquipe.set(ligne.equipe_id, classement);
    }
    classement.lignes.push({
      place: ligne.place,
      equipe: ligne.equipe,
      estNous: ligne.est_nous,
      points: ligne.points,
      joues: ligne.joues,
      gagnes: ligne.gagnes,
      nuls: ligne.nuls,
      perdus: ligne.perdus,
      butsPour: ligne.buts_pour,
      butsContre: ligne.buts_contre,
    });
  }
  return [...parEquipe.values()];
}

/** Quinze ans révolus au jour donné (AAAA-MM-JJ). */
export function aQuinzeAns(dateNaissance: string, aujourdhui: string): boolean {
  const [annee, reste] = [Number(aujourdhui.slice(0, 4)), aujourdhui.slice(4)];
  return dateNaissance <= `${String(annee - 15).padStart(4, "0")}${reste}`;
}
