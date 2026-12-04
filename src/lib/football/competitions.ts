/**
 * Actu football (D93) : les compétitions affichées, écrites dans le code,
 * jamais tirées d'une saisie. Les codes sont ceux de football-data.org ; les
 * noms affichés sont dans `src/textes/fr.ts` (règle L1).
 *
 * L'Europa League n'est pas dans l'offre gratuite du service (vérifié le
 * 4 décembre 2026 : refus 403) : elle est un lien vers la page officielle de
 * l'UEFA, sans rien en recopier.
 */

/** Les 5 grands championnats, dans l'ordre d'affichage (la France d'abord). */
export const CHAMPIONNATS = ["FL1", "PL", "PD", "SA", "BL1"] as const;

/** Les classements affichés : les 5 championnats, puis la Ligue des champions. */
export const CLASSEMENTS = [...CHAMPIONNATS, "CL"] as const;

export type CodeChampionnat = (typeof CHAMPIONNATS)[number];
export type CodeCompetition = (typeof CLASSEMENTS)[number];

export const ADRESSE_EUROPA_LEAGUE = "https://fr.uefa.com/uefaeuropaleague/standings/";

/** Le flux officiel des actus football de L'Équipe (RSS). */
export const FLUX_LEQUIPE = "https://dwh.lequipe.fr/api/edito/rss?path=/Football/";

/** Seuls domaines acceptés dans le flux : l'article, et sa photo. */
export const DOMAINE_ARTICLES = "www.lequipe.fr";
export const DOMAINE_PHOTOS = "medias.lequipe.fr";
/** Seuls les articles écrits : pas les vidéos (« /Football/Video/… »). */
export const CHEMIN_ARTICLES = "/Football/Actualites/";

export const SERVICE_DONNEES = "https://api.football-data.org/v4/";

/** Combien de lignes, de matchs et d'articles restent visibles avant le menu déroulant. */
export const VISIBLES = 3;
