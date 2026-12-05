import {
  CHAMPIONNATS,
  CLASSEMENTS,
  FLUX_LEQUIPE,
  SERVICE_DONNEES,
  VISIBLES,
  type CodeCompetition,
} from "@/lib/football/competitions";
import {
  journeesDe,
  jourDeParis,
  lireClassement,
  lireFlux,
  lireMatchs,
  type Article,
  type Journees,
  type LigneTable,
  type MatchCourt,
} from "@/lib/football/lecture";

/**
 * Actu football (D93) : la lecture des deux sources, côté serveur seulement.
 *
 *  · L'Équipe : son flux officiel d'actus (RSS), gardé 15 minutes en cache.
 *    Le site lui-même refuse la lecture automatique : on ne le lit pas.
 *  · football-data.org : clé dans `FOOTBALL_DATA_API_KEY` (`.env.local`), lue
 *    ici et jamais envoyée au navigateur (pas de `NEXT_PUBLIC_`). 8 appels au
 *    plus, gardés 10 minutes en cache : sous la limite de 10 par minute de
 *    l'offre gratuite. Après une limite atteinte (429) ou une panne, plus aucun
 *    appel pendant une minute : la partie concernée dit « indisponible », le
 *    reste s'affiche.
 *
 * `null` veut toujours dire « indisponible », jamais « vide ».
 */

const DELAI = 8_000;

/**
 * Pause après une erreur du service. Next ne garde en cache que les réponses
 * réussies : sans cette pause, chaque visite pendant une panne ou une limite
 * atteinte renverrait ses 8 appels, et le compte resterait au-dessus de la
 * limite. Pendant la pause, on ne demande rien : « indisponible ».
 * (Mémoire du serveur : elle repart de zéro s'il redémarre.)
 */
export const PAUSE_APRES_ERREUR = 60_000;
let pauseJusqua = 0;

/** Pour les tests : oublier une pause en cours. */
export function oublierLaPause(): void {
  pauseJusqua = 0;
}

async function appelerService(chemin: string): Promise<unknown> {
  const cle = process.env.FOOTBALL_DATA_API_KEY?.trim() ?? "";
  if (cle === "" || Date.now() < pauseJusqua) return null;
  try {
    const reponse = await fetch(`${SERVICE_DONNEES}${chemin}`, {
      headers: { "X-Auth-Token": cle },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(DELAI),
    });
    if (!reponse.ok) {
      pauseJusqua = Date.now() + PAUSE_APRES_ERREUR;
      return null;
    }
    return (await reponse.json()) as unknown;
  } catch {
    pauseJusqua = Date.now() + PAUSE_APRES_ERREUR;
    return null;
  }
}

/** Les 3 derniers articles foot de L'Équipe, ou `null` si le flux ne répond pas. */
export async function lireActusLequipe(): Promise<Article[] | null> {
  try {
    const reponse = await fetch(FLUX_LEQUIPE, {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(DELAI),
    });
    if (!reponse.ok) return null;
    const articles = lireFlux(await reponse.text(), VISIBLES);
    return articles.length === 0 ? null : articles;
  } catch {
    return null;
  }
}

export type ClassementCompetition = { code: CodeCompetition; lignes: LigneTable[] | null };

/** Les 6 classements, dans l'ordre d'affichage. */
export async function lireClassements(): Promise<ClassementCompetition[]> {
  return Promise.all(
    CLASSEMENTS.map(async (code) => {
      const json = await appelerService(`competitions/${code}/standings`);
      const lignes = json === null ? [] : lireClassement(json);
      return { code, lignes: lignes.length === 0 ? null : lignes };
    })
  );
}

export type Matchs = { journees: Journees[]; matchs: MatchCourt[] };

/**
 * La dernière journée et la prochaine des 5 championnats, en deux appels :
 * les 10 jours passés et les 10 jours à venir (le service limite l'écart entre
 * deux dates). `null` si l'un des deux ne répond pas : une moitié manquante
 * ferait dire « pas de match » à tort.
 */
export async function lireJournees(maintenant: Date): Promise<Matchs | null> {
  // La Ligue des champions vient avec (même demande) : « Mon équipe » (D94).
  const codes = [...CHAMPIONNATS, "CL"].join(",");
  // Les deux périodes se chevauchent d'un jour (aujourd'hui) : aucun match du
  // jour ne tombe entre les deux. Un match lu deux fois n'est gardé qu'une fois.
  const [passe, avenir] = await Promise.all([
    appelerService(
      `matches?competitions=${codes}&dateFrom=${jourDeParis(maintenant, -10)}&dateTo=${jourDeParis(maintenant, 0)}`
    ),
    appelerService(
      `matches?competitions=${codes}&dateFrom=${jourDeParis(maintenant, 0)}&dateTo=${jourDeParis(maintenant, 10)}`
    ),
  ]);
  if (passe === null || avenir === null) return null;
  const parId = new Map<number, MatchCourt>();
  for (const match of [...lireMatchs(passe), ...lireMatchs(avenir)]) parId.set(match.id, match);
  const matchs = [...parId.values()];
  return { journees: CHAMPIONNATS.map((code) => journeesDe(matchs, code)), matchs };
}
