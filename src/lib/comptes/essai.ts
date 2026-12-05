/**
 * Onglet « Auto » de la connexion (D95) : un bouton par profil (staff, joueur,
 * supporter) qui connecte au vrai compte de Nassim, pour ses essais. TEMPORAIRE.
 *
 * - Développement seulement (`npm run dev`) : l'onglet n'est pas affiché
 *   ailleurs, et l'action refuse ailleurs (deux verrous).
 * - Aucun secret dans le code : e-mail et mot de passe sont dans `.env.local`
 *   (non versionné), écrits par Nassim. Ils ne quittent jamais le serveur : le
 *   navigateur n'envoie que le nom du profil.
 * - Aucune clé administrateur : c'est une connexion ordinaire, la RLS
 *   s'applique comme pour tout le monde.
 */

export const PROFILS_ESSAI = ["staff", "joueur", "supporter"] as const;

export type ProfilEssai = (typeof PROFILS_ESSAI)[number];

/** Quels comptes sont renseignés (jamais leurs valeurs) : ce que voit l'écran. */
export type ComptesRenseignes = Record<ProfilEssai, boolean>;

type Environnement = Readonly<Record<string, string | undefined>>;

const VARIABLES: Record<ProfilEssai, { email: string; motDePasse: string }> = {
  staff: { email: "ESSAI_STAFF_EMAIL", motDePasse: "ESSAI_STAFF_MOT_DE_PASSE" },
  joueur: { email: "ESSAI_JOUEUR_EMAIL", motDePasse: "ESSAI_JOUEUR_MOT_DE_PASSE" },
  supporter: { email: "ESSAI_SUPPORTER_EMAIL", motDePasse: "ESSAI_SUPPORTER_MOT_DE_PASSE" },
};

/** Le profil reçu du navigateur, s'il est l'un des trois ; sinon `null`. */
export function profilEssai(brut: unknown): ProfilEssai | null {
  return PROFILS_ESSAI.find((profil) => profil === brut) ?? null;
}

/**
 * Vrai seulement avec `npm run dev`. Jamais en ligne, jamais dans les tests
 * unitaires (les parcours, eux, tournent sous `npm run dev`).
 *
 * `process.env.NODE_ENV` est écrit tel quel EXPRÈS : la construction (`next
 * build`) le remplace par `"production"`, en dur. Lu par `env.NODE_ENV`, il
 * serait lu à l'exécution, et un `NODE_ENV=development` posé à la main sur le
 * serveur rouvrirait l'action. Sur Vercel, refus en plus, quoi qu'il arrive.
 */
export function connexionAutoPermise(
  env: Environnement = { NODE_ENV: process.env.NODE_ENV, VERCEL: process.env.VERCEL }
): boolean {
  return env.NODE_ENV === "development" && env.VERCEL !== "1";
}

/** L'e-mail et le mot de passe du profil, s'ils sont tous deux renseignés. */
export function identifiantsEssai(
  profil: ProfilEssai,
  env: Environnement = process.env
): { email: string; password: string } | null {
  const email = (env[VARIABLES[profil].email] ?? "").trim();
  const password = env[VARIABLES[profil].motDePasse] ?? "";
  if (email.length === 0 || password.length === 0) return null;
  return { email, password };
}

/** Pour l'écran : rien en dehors du développement, sinon qui est renseigné. */
export function comptesRenseignes(env: Environnement = process.env): ComptesRenseignes | null {
  const permise =
    env === process.env
      ? connexionAutoPermise()
      : connexionAutoPermise({ NODE_ENV: env.NODE_ENV, VERCEL: env.VERCEL });
  if (!permise) return null;
  return {
    staff: identifiantsEssai("staff", env) !== null,
    joueur: identifiantsEssai("joueur", env) !== null,
    supporter: identifiantsEssai("supporter", env) !== null,
  };
}
