/**
 * Erreurs de compte. Comme pour les mesures, le code ne porte qu'un code :
 * les phrases françaises vivent dans `src/textes/fr.ts` (règle L1).
 */

export const CODES_ERREUR_COMPTE = [
  "BASE_NON_CONFIGUREE",
  "PAS_DE_RESEAU",
  "IDENTIFIANTS_INCORRECTS",
  "EMAIL_DEJA_UTILISE",
  "EMAIL_INVALIDE",
  "EMAIL_MANQUANT",
  "NOM_MANQUANT",
  "NOM_TROP_LONG",
  "MOT_DE_PASSE_MANQUANT",
  "MOT_DE_PASSE_TROP_COURT",
  "TROP_DE_TENTATIVES",
  /** Espace supporter (D87) : la case « J'ai 15 ans ou plus » n'est pas cochée. */
  "QUINZE_ANS_MANQUANT",
  /** Le lien reçu par e-mail n'a pas encore été ouvert (D112). */
  "EMAIL_NON_CONFIRME",
  "INATTENDUE",
] as const;

export type CodeErreurCompte = (typeof CODES_ERREUR_COMPTE)[number];

export class ErreurCompte extends Error {
  readonly code: CodeErreurCompte;

  constructor(code: CodeErreurCompte) {
    super(code);
    this.name = "ErreurCompte";
    this.code = code;
  }
}

export function estErreurCompte(valeur: unknown): valeur is ErreurCompte {
  return valeur instanceof ErreurCompte;
}

/** Longueur minimale du mot de passe (critère de la spec S-01). */
export const LONGUEUR_MINIMALE_MOT_DE_PASSE = 8;

/** Longueur maximale du nom : la même que la contrainte de la table `profiles`. */
export const LONGUEUR_MAXIMALE_NOM = 80;

function texteDe(valeur: unknown): string {
  if (typeof valeur === "string") return valeur.toLowerCase();
  if (valeur !== null && typeof valeur === "object") {
    const objet = valeur as { message?: unknown; code?: unknown; name?: unknown };
    return [objet.message, objet.code, objet.name]
      .filter((morceau): morceau is string => typeof morceau === "string")
      .join(" ")
      .toLowerCase();
  }
  return "";
}

/**
 * Traduit une erreur venue de Supabase (en anglais) en code CLUB XI.
 * Fonction pure : testée dans `tests/unit/erreurs-compte.test.ts`.
 * Aucun message technique anglais n'atteint jamais l'écran.
 */
export function codeDepuisErreurSupabase(erreur: unknown): CodeErreurCompte {
  const texte = texteDe(erreur);

  if (
    texte.includes("failed to fetch") ||
    texte.includes("networkerror") ||
    texte.includes("fetch failed") ||
    texte.includes("network request failed") ||
    texte.includes("authretryablefetcherror") ||
    texte.includes("load failed")
  ) {
    return "PAS_DE_RESEAU";
  }
  if (texte.includes("invalid_credentials") || texte.includes("invalid login credentials")) {
    return "IDENTIFIANTS_INCORRECTS";
  }
  if (texte.includes("email_not_confirmed") || texte.includes("email not confirmed")) {
    return "EMAIL_NON_CONFIRME";
  }
  if (
    texte.includes("user_already_exists") ||
    texte.includes("email_exists") ||
    texte.includes("already registered") ||
    texte.includes("already been registered")
  ) {
    return "EMAIL_DEJA_UTILISE";
  }
  if (texte.includes("email_address_invalid") || texte.includes("invalid email")) {
    return "EMAIL_INVALIDE";
  }
  if (texte.includes("weak_password") || texte.includes("password should be at least")) {
    return "MOT_DE_PASSE_TROP_COURT";
  }
  if (
    texte.includes("over_request_rate_limit") ||
    texte.includes("too many requests") ||
    texte.includes("over_email_send_rate_limit")
  ) {
    return "TROP_DE_TENTATIVES";
  }
  return "INATTENDUE";
}

/** Vérifie la saisie du formulaire avant d'appeler la base. */
export function verifierSaisie(options: {
  email: string;
  motDePasse: string;
  nom?: string;
}): CodeErreurCompte | null {
  const email = options.email.trim();
  if (email.length === 0) return "EMAIL_MANQUANT";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) return "EMAIL_INVALIDE";

  if (options.nom !== undefined) {
    const nom = options.nom.trim();
    if (nom.length === 0) return "NOM_MANQUANT";
    if (nom.length > LONGUEUR_MAXIMALE_NOM) return "NOM_TROP_LONG";
  }

  if (options.motDePasse.length === 0) return "MOT_DE_PASSE_MANQUANT";
  if (options.nom !== undefined && options.motDePasse.length < LONGUEUR_MINIMALE_MOT_DE_PASSE) {
    return "MOT_DE_PASSE_TROP_COURT";
  }
  return null;
}
