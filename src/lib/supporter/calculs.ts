/**
 * Calculs de l'espace supporter (D86, D87, D88), sans base : dernier et
 * prochain match, buteurs d'un match, extrait du classement autour du club,
 * actus du club tirées des données, liens officiels, lecture d'un identifiant
 * venu de l'adresse ou d'un formulaire.
 */

import { formaterDate } from "@/lib/affichage";
import type { LigneClassement } from "@/lib/classement/types";
import { textes } from "@/textes/fr";

import type {
  ActuClub,
  ButeurPublic,
  ClassementPublic,
  EspaceSupporter,
  FichePublique,
  LienOfficiel,
  MatchPublic,
} from "./types";

const FORME_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/** Un identifiant bien formé, ou null (absent ou trafiqué). */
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

/* ------------------------------------------------------------------ */
/* Actu club (D88) : tirée toute seule des matchs et du classement.    */
/* ------------------------------------------------------------------ */

/** Combien de résultats on raconte, et sur quelle fenêtre (en jours). */
export const ACTUS_RESULTATS = 10;
export const ACTUS_JOURS_A_VENIR = 14;
export const ACTUS_JOURS_ANNULES = 30;

function decaler(jour: string, jours: number): string {
  const date = new Date(`${jour}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + jours);
  return date.toISOString().slice(0, 10);
}

function lieuDuMatch(match: MatchPublic): string | null {
  if (match.domicile === null) return null;
  return match.domicile ? textes.supporter.domicile : textes.supporter.exterieur;
}

function quand(match: MatchPublic): string {
  return textes.supporter.actuQuand(formaterDate(match.date), match.heure, lieuDuMatch(match));
}

/**
 * Les actus du club, calculées à la volée (rien n'est stocké) :
 *   · d'abord les matchs des 14 prochains jours, du plus proche au plus lointain ;
 *   · puis, du plus récent au plus ancien : les 10 derniers résultats (buteurs
 *     nommés seulement s'ils l'ont accepté : la base a déjà retiré les autres),
 *     les matchs annulés du dernier mois, la place de chaque équipe dans sa
 *     poule — celle recopiée de la FFF (D85), jamais un rang calculé.
 */
export function actusDuClub(espace: EspaceSupporter, aujourdhui: string): ActuClub[] {
  const T = textes.supporter;
  const limite = decaler(aujourdhui, ACTUS_JOURS_A_VENIR);
  const prochains: ActuClub[] = aVenir(espace.matchs, aujourdhui)
    .filter((match) => match.date <= limite)
    .map((match) => ({
      cle: `prochain-${match.id}`,
      genre: "prochain",
      date: match.date,
      equipe: match.equipe,
      titre: T.actuProchain(match.adversaire),
      detail: quand(match),
    }));

  const passees: ActuClub[] = [];
  for (const match of resultats(espace.matchs).slice(0, ACTUS_RESULTATS)) {
    const fin = issue(match);
    if (fin === null || match.scorePour === null || match.scoreContre === null) continue;
    const { noms, autres } = buteursDuMatch(espace.buteurs, match.id);
    const listeNoms = noms.map((buteur) => `${buteur.nom}${T.buts(buteur.buts)}`).join(", ");
    passees.push({
      cle: `resultat-${match.id}`,
      genre: "resultat",
      date: match.date,
      equipe: match.equipe,
      titre: T.actuResultat(T.issue[fin], match.scorePour, match.scoreContre, match.adversaire),
      // Sans feuille de match saisie, on ne sait pas qui a marqué : on n'en dit rien.
      detail:
        match.scorePour === 0
          ? T.actuSansButeur
          : listeNoms === "" && autres === 0
            ? null
            : T.actuButeurs(listeNoms, autres),
    });
  }
  const depuis = decaler(aujourdhui, -ACTUS_JOURS_ANNULES);
  for (const match of espace.matchs) {
    if (!match.annule || match.date < depuis || match.date > limite) continue;
    passees.push({
      cle: `annule-${match.id}`,
      genre: "annule",
      date: match.date,
      equipe: match.equipe,
      titre: T.actuAnnule(match.adversaire),
      detail: quand(match),
    });
  }
  for (const classement of espace.classements) {
    const nous = classement.lignes.find((ligne) => ligne.estNous);
    if (nous === undefined) continue;
    passees.push({
      cle: `classement-${classement.equipeId}`,
      genre: "classement",
      date: classement.arreteLe,
      equipe: classement.equipe,
      titre: T.actuClassement(nous.place, classement.journee),
      detail: T.actuPoints(nous.points, formaterDate(classement.arreteLe)),
    });
  }
  passees.sort((a, b) => b.date.localeCompare(a.date) || a.cle.localeCompare(b.cle));
  return [...prochains, ...passees];
}

/* ------------------------------------------------------------------ */
/* Actu football (D88) : des liens vers les sites officiels.           */
/* ------------------------------------------------------------------ */

/**
 * Les sites officiels connus. Ils refusent la lecture automatique (vérifié le
 * 3 décembre 2026) : on n'en recopie rien, on ouvre leur page. Une ligue ou un
 * district que l'on ne connaît pas ne donne pas de carte : on ne devine pas
 * d'adresse.
 */
export const SITES_OFFICIELS = {
  fff: "https://www.fff.fr/",
  // Des `Map` et non des objets : un nom saisi comme « constructor » ou
  // « __proto__ » ne doit rien trouver.
  ligues: new Map<string, string>([["Auvergne-Rhône-Alpes", "https://laurafoot.fff.fr/"]]),
  districts: new Map<string, string>([["Drôme-Ardèche", "https://drome-ardeche.fff.fr/"]]),
} as const;

export function liensFootball(
  fiche: Pick<FichePublique, "ligue" | "district">
): LienOfficiel[] {
  const T = textes.supporter;
  const liens: LienOfficiel[] = [{ cle: "fff", libelle: T.sitesFff, url: SITES_OFFICIELS.fff }];
  const ligue = fiche.ligue?.trim() ?? "";
  const urlLigue = SITES_OFFICIELS.ligues.get(ligue);
  if (urlLigue !== undefined)
    liens.push({ cle: "ligue", libelle: T.sitesLigue(ligue), url: urlLigue });
  const district = fiche.district?.trim() ?? "";
  const urlDistrict = SITES_OFFICIELS.districts.get(district);
  if (urlDistrict !== undefined)
    liens.push({ cle: "district", libelle: T.sitesDistrict(district), url: urlDistrict });
  return liens;
}
