/**
 * Mise en forme d'une mesure, à la française : virgule décimale, unité, marge.
 * Exemples : « 4,21 s ± 0,05 s », « 30,7 cm ± 0,5 cm ».
 * Aucune note globale, aucun score : seulement la mesure brute et sa marge
 * (règle non négociable de CLAUDE.md).
 */

function nombreDeDecimales(marge: number | undefined): number {
  if (marge === undefined || !Number.isFinite(marge) || marge <= 0) return 1;
  const chiffresUtiles = -Math.floor(Math.log10(marge));
  return Math.min(4, Math.max(1, chiffresUtiles));
}

function enFrancais(valeur: number, decimales: number): string {
  const arrondi = Number(valeur.toFixed(decimales));
  const sansMoinsZero = Object.is(arrondi, -0) ? 0 : arrondi;
  return sansMoinsZero.toFixed(decimales).replace(".", ",");
}

/**
 * Arrondit la marge AU-DESSUS. Afficher « ± 0,1 » pour une marge réelle de 0,15
 * ferait croire la mesure plus sûre qu'elle ne l'est : on ne sous-estime jamais
 * une incertitude.
 */
function margeAffichee(marge: number, decimales: number): number {
  const facteur = 10 ** decimales;
  return Math.ceil(marge * facteur - 1e-9) / facteur;
}

export function formaterMesure(
  valeur: number,
  unite: string,
  marge?: number,
  decimales?: number
): string {
  if (!Number.isFinite(valeur)) return "—";

  const precision = decimales ?? nombreDeDecimales(marge);
  const mesure = `${enFrancais(valeur, precision)} ${unite}`;

  if (marge === undefined || !Number.isFinite(marge) || marge <= 0) return mesure;
  return `${mesure} ± ${enFrancais(margeAffichee(marge, precision), precision)} ${unite}`;
}

/** Nombre seul, à la française (pas d'unité) : « 240 », « 0,50 ». */
export function formaterNombre(valeur: number, decimales = 0): string {
  if (!Number.isFinite(valeur)) return "—";
  return enFrancais(valeur, decimales);
}
