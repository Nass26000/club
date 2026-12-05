import {
  CLASSEMENTS,
  CHEMIN_ARTICLES,
  DOMAINE_ARTICLES,
  DOMAINE_PHOTOS,
  type CodeChampionnat,
  type CodeCompetition,
} from "@/lib/football/competitions";

/**
 * Actu football (D93) : transformer ce que renvoient L'Équipe (flux RSS) et
 * football-data.org (JSON) en données sûres pour l'affichage. Fonctions pures,
 * sans réseau : tout ce qui vient de dehors est vérifié ici, champ par champ.
 * Un champ manquant ou de travers fait sauter la ligne, jamais la page.
 */

export type Article = {
  titre: string;
  lien: string;
  photo: string | null;
  publieLe: string | null;
};

export type LigneTable = {
  place: number;
  equipe: string;
  /** L'identifiant de l'équipe chez football-data.org (pour « Mon équipe », D94). */
  equipeId: number | null;
  joues: number;
  points: number;
};

export type EtatMatch = "joue" | "en_cours" | "a_venir";

export type MatchCourt = {
  id: number;
  /** Un des 5 championnats, ou la Ligue des champions (pour « Mon équipe », D94). */
  championnat: CodeCompetition;
  /** 0 quand le service n'en donne pas (phase finale de la Ligue des champions). */
  journee: number;
  debut: string;
  etat: EtatMatch;
  domicile: string;
  exterieur: string;
  domicileId: number | null;
  exterieurId: number | null;
  butsDomicile: number | null;
  butsExterieur: number | null;
};

export type Journee = { numero: number; matchs: MatchCourt[] };

export type Journees = {
  championnat: CodeChampionnat;
  derniere: Journee | null;
  prochaine: Journee | null;
};

const LONGUEUR_TITRE = 200;
const LONGUEUR_NOM = 60;

// ---------------------------------------------------------------------------
// Le flux de L'Équipe
// ---------------------------------------------------------------------------

const ENTITES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** Décode les entités XML et HTML courantes. Un code inconnu reste tel quel. */
export function decoderEntites(texte: string): string {
  return texte.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/giu, (tout, code: string) => {
    if (code.startsWith("#x") || code.startsWith("#X")) {
      const n = Number.parseInt(code.slice(2), 16);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : tout;
    }
    if (code.startsWith("#")) {
      const n = Number.parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : tout;
    }
    return ENTITES[code.toLowerCase()] ?? tout;
  });
}

/** Le texte d'une balise : CDATA ouvert, entités décodées, balises retirées, espaces réduits. */
function texteDe(bloc: string, balise: string): string | null {
  const trouve = new RegExp(`<${balise}(?:\\s[^>]*)?>([\\s\\S]*?)</${balise}>`, "iu").exec(bloc);
  if (trouve === null) return null;
  let texte = trouve[1] ?? "";
  const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/u.exec(texte);
  if (cdata !== null) texte = cdata[1] ?? "";
  texte = decoderEntites(texte)
    .replace(/<[^>]*>/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
  return texte === "" ? null : texte;
}

/** Une adresse https sur le domaine attendu (et sous le chemin donné), sinon rien. */
export function adresseSure(
  brute: string | null | undefined,
  domaine: string,
  chemin = "/"
): string | null {
  if (brute === null || brute === undefined) return null;
  try {
    const url = new URL(decoderEntites(brute.trim()));
    if (url.protocol !== "https:" || url.hostname !== domaine) return null;
    if (!url.pathname.startsWith(chemin)) return null;
    if (url.username !== "" || url.password !== "") return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function couper(texte: string, longueur: number): string {
  return texte.length <= longueur ? texte : `${texte.slice(0, longueur - 1).trimEnd()}…`;
}

/** Les articles du flux RSS, dans l'ordre du flux. Flux vide ou cassé : aucun. */
export function lireFlux(xml: string, nombre: number): Article[] {
  const articles: Article[] = [];
  for (const trouve of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/giu)) {
    if (articles.length >= nombre) break;
    const bloc = trouve[1] ?? "";
    const titre = texteDe(bloc, "title");
    // Les articles seulement : les vidéos de L'Équipe (« /Football/Video/ »)
    // sont écartées (CLAUDE.md : ni vidéos des grands championnats).
    const lien = adresseSure(texteDe(bloc, "link"), DOMAINE_ARTICLES, CHEMIN_ARTICLES);
    if (titre === null || lien === null) continue;
    const enclosure = /<enclosure\s[^>]*url="([^"]+)"/iu.exec(bloc)?.[1];
    // Sans photo, L'Équipe met son logo (« alt="Logo L'ÉQUIPE" ») : on ne
    // montre pas de logo, l'application affiche son icône à la place.
    const estUnLogo = /<img\s[^>]*alt="\s*logo/iu.test(decoderEntites(bloc));
    const photo = estUnLogo ? null : adresseSure(enclosure, DOMAINE_PHOTOS);
    const date = texteDe(bloc, "pubDate");
    const instant = date === null ? Number.NaN : Date.parse(date);
    articles.push({
      titre: couper(titre, LONGUEUR_TITRE),
      lien,
      photo,
      publieLe: Number.isNaN(instant) ? null : new Date(instant).toISOString(),
    });
  }
  return articles;
}

// ---------------------------------------------------------------------------
// football-data.org
// ---------------------------------------------------------------------------

function objet(valeur: unknown): Record<string, unknown> | null {
  return typeof valeur === "object" && valeur !== null && !Array.isArray(valeur)
    ? (valeur as Record<string, unknown>)
    : null;
}

function entier(valeur: unknown): number | null {
  return typeof valeur === "number" && Number.isInteger(valeur) && valeur >= 0 ? valeur : null;
}

function nomEquipe(valeur: unknown): string | null {
  const equipe = objet(valeur);
  if (equipe === null) return null;
  for (const champ of ["shortName", "name"]) {
    const brut = equipe[champ];
    if (typeof brut === "string" && brut.trim() !== "") return couper(brut.trim(), LONGUEUR_NOM);
  }
  return null;
}

/** Le classement général (« TOTAL ») d'une compétition, par place. */
export function lireClassement(json: unknown): LigneTable[] {
  const racine = objet(json);
  const tableaux = Array.isArray(racine?.standings) ? racine.standings : [];
  const general = tableaux.map(objet).find((t) => t !== null && t.type === "TOTAL");
  const table = Array.isArray(general?.table) ? general.table : [];
  const lignes: LigneTable[] = [];
  for (const brute of table) {
    const ligne = objet(brute);
    if (ligne === null) continue;
    const place = entier(ligne.position);
    const joues = entier(ligne.playedGames);
    const points = typeof ligne.points === "number" && Number.isInteger(ligne.points) ? ligne.points : null;
    const equipe = nomEquipe(ligne.team);
    if (place === null || place === 0 || joues === null || points === null || equipe === null) continue;
    const equipeId = entier(objet(ligne.team)?.id);
    lignes.push({ place, equipe, equipeId: equipeId === 0 ? null : equipeId, joues, points });
  }
  return lignes.sort((a, b) => a.place - b.place);
}

const ETATS: Record<string, EtatMatch> = {
  FINISHED: "joue",
  IN_PLAY: "en_cours",
  PAUSED: "en_cours",
  TIMED: "a_venir",
  SCHEDULED: "a_venir",
};

function estCompetition(code: unknown): code is CodeCompetition {
  return typeof code === "string" && (CLASSEMENTS as readonly string[]).includes(code);
}

function identifiant(equipe: unknown): number | null {
  const id = entier(objet(equipe)?.id);
  return id === null || id === 0 ? null : id;
}

/**
 * Les matchs des 5 championnats et de la Ligue des champions. Reportés,
 * annulés et suspendus sont écartés.
 */
export function lireMatchs(json: unknown): MatchCourt[] {
  const racine = objet(json);
  const liste = Array.isArray(racine?.matches) ? racine.matches : [];
  const matchs: MatchCourt[] = [];
  for (const brut of liste) {
    const match = objet(brut);
    if (match === null) continue;
    const id = entier(match.id);
    const championnat = objet(match.competition)?.code;
    const journee = championnat === "CL" ? (entier(match.matchday) ?? 0) : entier(match.matchday);
    const debut = typeof match.utcDate === "string" ? match.utcDate : "";
    const etat = typeof match.status === "string" ? ETATS[match.status] : undefined;
    const domicile = nomEquipe(match.homeTeam);
    const exterieur = nomEquipe(match.awayTeam);
    if (
      id === null ||
      !estCompetition(championnat) ||
      journee === null ||
      Number.isNaN(Date.parse(debut)) ||
      etat === undefined ||
      domicile === null ||
      exterieur === null
    ) {
      continue;
    }
    const score = objet(objet(match.score)?.fullTime);
    const avecScore = etat !== "a_venir";
    matchs.push({
      id,
      championnat,
      journee,
      debut: new Date(Date.parse(debut)).toISOString(),
      etat,
      domicile,
      exterieur,
      domicileId: identifiant(match.homeTeam),
      exterieurId: identifiant(match.awayTeam),
      butsDomicile: avecScore ? entier(score?.home) : null,
      butsExterieur: avecScore ? entier(score?.away) : null,
    });
  }
  return matchs;
}

function journee(matchs: MatchCourt[], numero: number | null): Journee | null {
  if (numero === null) return null;
  const choisis = matchs
    .filter((m) => m.journee === numero)
    .sort((a, b) => a.debut.localeCompare(b.debut) || a.id - b.id);
  return choisis.length === 0 ? null : { numero, matchs: choisis };
}

/**
 * La journée qui compte le plus de matchs ; à égalité, celle que `preferer`
 * désigne. Un match en retard (rattrapage d'une journée passée, ou avancé
 * d'une journée lointaine) est seul de sa journée : il ne l'emporte jamais.
 */
function journeePrincipale(
  matchs: readonly MatchCourt[],
  preferer: (a: number, b: number) => number
): number | null {
  const compte = new Map<number, number>();
  for (const m of matchs) compte.set(m.journee, (compte.get(m.journee) ?? 0) + 1);
  let choisie: number | null = null;
  for (const [numero, nombre] of compte) {
    const actuel = choisie === null ? -1 : (compte.get(choisie) ?? 0);
    if (nombre > actuel || (nombre === actuel && choisie !== null && preferer(numero, choisie) < 0)) {
      choisie = numero;
    }
  }
  return choisie;
}

/**
 * La dernière journée jouée et la prochaine, pour un championnat :
 *  · prochaine : parmi les journées qui ont encore un match à venir ou en
 *    cours, celle qui compte le plus de matchs (à égalité, la plus proche).
 *    Une journée commencée le vendredi reste donc la prochaine tout le
 *    week-end, et elle montre aussi ses matchs déjà joués ;
 *  · dernière : parmi les matchs joués des journées d'avant, la journée qui en
 *    compte le plus (à égalité, la plus récente).
 * Un match en retard est seul de sa journée : il ne remplace ni l'une ni l'autre.
 */
export function journeesDe(matchs: readonly MatchCourt[], championnat: CodeChampionnat): Journees {
  const siens = matchs.filter((m) => m.championnat === championnat);
  const ouvertes = new Set(siens.filter((m) => m.etat !== "joue").map((m) => m.journee));
  const prochaine = journeePrincipale(
    siens.filter((m) => ouvertes.has(m.journee)),
    (a, b) => a - b
  );
  const joues = siens.filter((m) => m.etat === "joue" && m.journee !== prochaine);
  // Les journées d'avant la prochaine d'abord : un match avancé d'une journée
  // lointaine n'est retenu que s'il n'y a rien d'autre.
  const avant = joues.filter((m) => prochaine === null || m.journee < prochaine);
  const derniere = journeePrincipale(avant.length > 0 ? avant : joues, (a, b) => b - a);
  return {
    championnat,
    derniere: journee(joues, derniere),
    prochaine: journee(siens, prochaine),
  };
}

// ---------------------------------------------------------------------------
// Mon équipe (D94) : son dernier match et le prochain
// ---------------------------------------------------------------------------

export type MatchsDeLEquipe = { dernier: MatchCourt | null; prochain: MatchCourt | null };

function joue(match: MatchCourt, equipeId: number): boolean {
  return match.domicileId === equipeId || match.exterieurId === equipeId;
}

/**
 * Le dernier match joué de l'équipe (le plus récent) et le prochain (celui
 * qui se joue, sinon le plus proche à venir), championnat et Ligue des
 * champions confondus.
 */
export function matchsDeLEquipe(matchs: readonly MatchCourt[], equipeId: number): MatchsDeLEquipe {
  const siens = matchs.filter((m) => joue(m, equipeId));
  const joues = siens.filter((m) => m.etat === "joue").sort((a, b) => b.debut.localeCompare(a.debut));
  const enCours = siens.find((m) => m.etat === "en_cours");
  const avenir = siens.filter((m) => m.etat === "a_venir").sort((a, b) => a.debut.localeCompare(b.debut));
  return { dernier: joues[0] ?? null, prochain: enCours ?? avenir[0] ?? null };
}

export type Issue = "victoire" | "nul" | "defaite";

/** L'issue d'un match joué, du point de vue de l'équipe. */
export function issuePour(match: MatchCourt, equipeId: number): Issue | null {
  if (match.etat !== "joue" || match.butsDomicile === null || match.butsExterieur === null) return null;
  if (!joue(match, equipeId)) return null;
  const pour = match.domicileId === equipeId ? match.butsDomicile : match.butsExterieur;
  const contre = match.domicileId === equipeId ? match.butsExterieur : match.butsDomicile;
  return pour > contre ? "victoire" : pour === contre ? "nul" : "defaite";
}

// ---------------------------------------------------------------------------
// Heures, à Paris
// ---------------------------------------------------------------------------

const FORMAT_COUP_ENVOI = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** « 2026-12-06T20:00:00Z » donne « dim. 6 déc. » et « 21:00 » (heure de Paris). */
export function jourEtHeure(iso: string): { jour: string; heure: string } {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return { jour: iso, heure: "" };
  const parties = Object.fromEntries(
    FORMAT_COUP_ENVOI.formatToParts(instant).map((p) => [p.type, p.value])
  );
  return {
    jour: `${parties.weekday} ${parties.day} ${parties.month}`,
    heure: `${parties.hour}:${parties.minute}`,
  };
}

/** « 2026-12-06T20:00:00Z » devient « dim. 6 déc. · 21:00 » (heure de Paris). */
export function formaterCoupDEnvoi(iso: string): string {
  const { jour, heure } = jourEtHeure(iso);
  return heure === "" ? jour : `${jour} · ${heure}`;
}

/** Le jour de Paris (« 2026-12-05 ») décalé de `jours`. */
export function jourDeParis(maintenant: Date, jours: number): string {
  const decale = new Date(maintenant.getTime() + jours * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(decale);
}
