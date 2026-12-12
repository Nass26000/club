/**
 * Lire une longue liste en entier.
 *
 * L'API de Supabase rend 1 000 lignes au plus par appel, et n'avertit pas :
 * au-delà, la fin manque sans erreur. Un club de 60 joueurs, noté sur 18
 * qualités, dépasse ce plafond : des joueurs s'afficheraient sans leurs notes.
 * On lit donc page après page, jusqu'à une page incomplète.
 *
 * L'appelant doit trier sur des colonnes qui rendent l'ordre unique : sans
 * cela, une même ligne pourrait tomber dans deux pages, et une autre dans aucune.
 */
export const LIGNES_PAR_PAGE = 1000;

/** Garde-fou : 50 000 lignes. Aucun écran de CLUB XI ne s'en approche. */
const PAGES_MAX = 50;

type Page<T, E> = { data: T[] | null; error: E | null };

export async function lireToutesLesLignes<T, E>(
  lirePage: (de: number, a: number) => PromiseLike<Page<T, E>>
): Promise<{ data: T[]; error: E | null }> {
  const lignes: T[] = [];
  for (let page = 0; page < PAGES_MAX; page += 1) {
    const de = page * LIGNES_PAR_PAGE;
    const { data, error } = await lirePage(de, de + LIGNES_PAR_PAGE - 1);
    if (error !== null) return { data: lignes, error };
    const recues = data ?? [];
    lignes.push(...recues);
    if (recues.length < LIGNES_PAR_PAGE) break;
  }
  return { data: lignes, error: null };
}
