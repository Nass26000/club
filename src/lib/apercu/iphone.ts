/**
 * Aperçu iPhone 15 Pro par défaut (D107, demandé par Nassim : « je veux
 * toujours que mon appli s'ouvre comme ça »).
 *
 * En développement, une page de l'application ouverte dans le navigateur d'un
 * ORDINATEUR s'affiche dans la face avant d'un iPhone 15 Pro
 * (`/apercu-iphone?page=…`). Jamais :
 *  - en production ;
 *  - sur un téléphone ou une tablette (l'application s'y affiche telle quelle) ;
 *  - dans l'écran de l'aperçu lui-même (le cadre ne s'emboîte pas) ;
 *  - pour les tests automatiques (navigateur sans fenêtre) ;
 *  - quand `APERCU_IPHONE=non`, ou après « Voir sans l'iPhone » (témoin
 *    `apercu_iphone=non`, effacé en rouvrant `/apercu-iphone`).
 */

export const ADRESSE_APERCU = "/apercu-iphone";
export const TEMOIN_SANS_APERCU = "apercu_iphone";

const APPAREIL_MOBILE = /iPhone|iPad|iPod|Android|Mobile/u;

export type RequeteApercu = {
  methode: string;
  chemin: string;
  /** L'en-tête `Sec-Fetch-Dest` : « document » pour une page ouverte dans l'onglet. */
  destination: string | null;
  agent: string | null;
  temoinSansApercu: boolean;
  environnement: string | undefined;
  interrupteur: string | undefined;
};

export function doitMontrerApercu(requete: RequeteApercu): boolean {
  if (requete.environnement === "production") return false;
  if (requete.interrupteur === "non") return false;
  if (requete.temoinSansApercu) return false;
  if (requete.methode !== "GET") return false;
  if (requete.destination !== "document") return false;
  if (requete.chemin.startsWith(ADRESSE_APERCU)) return false;
  const agent = requete.agent ?? "";
  if (agent === "" || APPAREIL_MOBILE.test(agent) || agent.includes("HeadlessChrome")) return false;
  return true;
}

/** L'adresse de l'aperçu qui montre `chemin` (avec sa requête) dans l'écran. */
export function adresseApercu(cheminEtRequete: string): string {
  return `${ADRESSE_APERCU}?page=${encodeURIComponent(cheminEtRequete)}`;
}
