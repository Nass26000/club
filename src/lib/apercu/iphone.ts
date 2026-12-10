/**
 * CLUB XI ne s'affiche que sur un écran d'iPhone (D107, décidé par Nassim le
 * 10 déc. 2026 : « je ne veux plus voir d'autre affichage possible que d'un
 * écran sur iPhone, point »).
 *
 *  - Sur un vrai téléphone : l'application telle quelle, plein écran.
 *  - Partout ailleurs (ordinateur, tablette), en développement comme en ligne :
 *    la page s'ouvre dans la face avant d'un iPhone 15 Pro
 *    (`/apercu-iphone?page=…`). Pas de bouton pour en sortir.
 *
 * Seules exceptions, invisibles pour un visiteur : l'écran de l'aperçu
 * lui-même (le cadre ne s'emboîte pas), les requêtes qui ne sont pas une page,
 * et les tests automatiques (navigateur sans fenêtre, ou `APERCU_IPHONE=non`
 * posé par `playwright.config.ts` sur son propre serveur).
 */

export const ADRESSE_APERCU = "/apercu-iphone";

export type RequeteApercu = {
  methode: string;
  chemin: string;
  /** L'en-tête `Sec-Fetch-Dest` : « document » pour une page ouverte dans l'onglet. */
  destination: string | null;
  agent: string | null;
  interrupteur: string | undefined;
};

/** Un téléphone (iPhone, Android de poche…) : pas une tablette, pas un ordinateur. */
export function estUnTelephone(agent: string): boolean {
  if (/iPhone|iPod/u.test(agent)) return true;
  if (/iPad|Tablet/u.test(agent)) return false;
  if (/Android/u.test(agent)) return /Mobile/u.test(agent);
  return /Mobile/u.test(agent);
}

export function doitMontrerApercu(requete: RequeteApercu): boolean {
  if (requete.interrupteur === "non") return false;
  if (requete.methode !== "GET") return false;
  if (requete.destination !== "document") return false;
  if (requete.chemin.startsWith(ADRESSE_APERCU)) return false;
  const agent = requete.agent ?? "";
  if (agent === "" || agent.includes("HeadlessChrome")) return false;
  return !estUnTelephone(agent);
}

/** L'adresse de l'aperçu qui montre `chemin` (avec sa requête) dans l'écran. */
export function adresseApercu(cheminEtRequete: string): string {
  return `${ADRESSE_APERCU}?page=${encodeURIComponent(cheminEtRequete)}`;
}
