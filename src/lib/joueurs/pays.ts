/**
 * La nationalité d'un joueur (D65) : un code pays ISO 3166-1 à deux lettres.
 *
 * On ne stocke que le code. Le nom du pays en français vient du navigateur ou
 * du serveur (`Intl.DisplayNames`), et le drapeau se calcule à partir des deux
 * lettres : aucune liste de noms écrite à la main, donc aucune faute ni texte
 * en dur dans l'interface (règle L1).
 */

/** Les codes ISO 3166-1 alpha-2 attribués. */
export const CODES_PAYS = [
  "AD", "AE", "AF", "AG", "AI", "AL", "AM", "AO", "AQ", "AR", "AS", "AT", "AU", "AW",
  "AX", "AZ", "BA", "BB", "BD", "BE", "BF", "BG", "BH", "BI", "BJ", "BL", "BM", "BN",
  "BO", "BQ", "BR", "BS", "BT", "BV", "BW", "BY", "BZ", "CA", "CC", "CD", "CF", "CG",
  "CH", "CI", "CK", "CL", "CM", "CN", "CO", "CR", "CU", "CV", "CW", "CX", "CY", "CZ",
  "DE", "DJ", "DK", "DM", "DO", "DZ", "EC", "EE", "EG", "EH", "ER", "ES", "ET", "FI",
  "FJ", "FK", "FM", "FO", "FR", "GA", "GB", "GD", "GE", "GF", "GG", "GH", "GI", "GL",
  "GM", "GN", "GP", "GQ", "GR", "GS", "GT", "GU", "GW", "GY", "HK", "HM", "HN", "HR",
  "HT", "HU", "ID", "IE", "IL", "IM", "IN", "IO", "IQ", "IR", "IS", "IT", "JE", "JM",
  "JO", "JP", "KE", "KG", "KH", "KI", "KM", "KN", "KP", "KR", "KW", "KY", "KZ", "LA",
  "LB", "LC", "LI", "LK", "LR", "LS", "LT", "LU", "LV", "LY", "MA", "MC", "MD", "ME",
  "MF", "MG", "MH", "MK", "ML", "MM", "MN", "MO", "MP", "MQ", "MR", "MS", "MT", "MU",
  "MV", "MW", "MX", "MY", "MZ", "NA", "NC", "NE", "NF", "NG", "NI", "NL", "NO", "NP",
  "NR", "NU", "NZ", "OM", "PA", "PE", "PF", "PG", "PH", "PK", "PL", "PM", "PN", "PR",
  "PS", "PT", "PW", "PY", "QA", "RE", "RO", "RS", "RU", "RW", "SA", "SB", "SC", "SD",
  "SE", "SG", "SH", "SI", "SJ", "SK", "SL", "SM", "SN", "SO", "SR", "SS", "ST", "SV",
  "SX", "SY", "SZ", "TC", "TD", "TF", "TG", "TH", "TJ", "TK", "TL", "TM", "TN", "TO",
  "TR", "TT", "TV", "TW", "TZ", "UA", "UG", "UM", "US", "UY", "UZ", "VA", "VC", "VE",
  "VG", "VI", "VN", "VU", "WF", "WS", "XK", "YE", "YT", "ZA", "ZM", "ZW",
] as const;

const ENSEMBLE = new Set<string>(CODES_PAYS);

export function estCodePays(valeur: unknown): valeur is string {
  return typeof valeur === "string" && ENSEMBLE.has(valeur);
}

let noms: Intl.DisplayNames | null = null;

/** « FR » → « France », « DZ » → « Algérie ». Code inconnu → le code lui-même. */
export function nomDuPays(code: string): string {
  if (!estCodePays(code)) return code;
  try {
    noms ??= new Intl.DisplayNames(["fr"], { type: "region" });
    return noms.of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * Le drapeau en emoji : chaque lettre devient son « indicateur régional »
 * Unicode, et le téléphone dessine le drapeau. Aucune image, rien à charger.
 * Code inconnu → chaîne vide (pas de drapeau inventé).
 */
export function drapeau(code: string): string {
  if (!estCodePays(code)) return "";
  const BASE = 0x1f1e6 - "A".charCodeAt(0);
  return String.fromCodePoint(...[...code].map((lettre) => BASE + lettre.charCodeAt(0)));
}

/** Les pays triés par leur nom français, pour la liste de la fiche. */
export function paysParNom(): { code: string; nom: string }[] {
  return CODES_PAYS.map((code) => ({ code, nom: nomDuPays(code) })).sort((a, b) =>
    a.nom.localeCompare(b.nom, "fr-FR")
  );
}
