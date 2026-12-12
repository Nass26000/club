/**
 * Où renvoyer quelqu'un après la connexion (`/connexion?suite=…`).
 *
 * Sans ce filtre, `?suite=https://autre-site` ferait de l'écran de connexion un
 * tremplin vers n'importe où — une « redirection ouverte ». Un lien d'apparence
 * légitime enverrait alors la personne ailleurs juste après qu'elle a tapé son
 * mot de passe. On n'accepte donc qu'un chemin interne à l'application.
 */

export const DESTINATION_PAR_DEFAUT = "/accueil";

/** Une base quelconque, pour lire un chemin comme le ferait le navigateur. */
const SITE_FICTIF = "https://clubxi.invalid";

export function destinationSure(suite: string | undefined | null): string {
  if (suite === undefined || suite === null) return DESTINATION_PAR_DEFAUT;
  // Tabulation, retour à la ligne… : le navigateur les EFFACE d'une adresse.
  // `/<tabulation>/autre-site` deviendrait `//autre-site`, une sortie.
  if (/[\u0000-\u001f\u007f]/u.test(suite)) return DESTINATION_PAR_DEFAUT;
  // Un seul `/` au début : `//autre-site` est une adresse absolue pour le
  // navigateur, pas un chemin interne.
  if (!suite.startsWith("/") || suite.startsWith("//")) return DESTINATION_PAR_DEFAUT;
  // `\` est lu comme `/` par certains navigateurs : `/\autre-site` sortirait.
  if (suite.includes("\\")) return DESTINATION_PAR_DEFAUT;
  // Un `:` avant le premier `/` suivant ferait un schéma (`/javascript:…`).
  if (/^\/[^/]*:/u.test(suite)) return DESTINATION_PAR_DEFAUT;
  // Dernier mot au navigateur : l'adresse lue doit rester sur ce site.
  try {
    // `/.//autre-site` reste ici, mais se lit `//autre-site` une fois simplifié.
    const lue = new URL(suite, SITE_FICTIF);
    if (lue.origin !== SITE_FICTIF || lue.pathname.startsWith("//")) return DESTINATION_PAR_DEFAUT;
  } catch {
    return DESTINATION_PAR_DEFAUT;
  }
  return suite;
}

/**
 * Cette destination est-elle dans l'espace supporter ou sur la page Shorts (un
 * Short partagé, D92) ? Sert à choisir d'avance « Je suis supporter » à
 * l'inscription (page de connexion unique, D102).
 */
export function estDestinationSupporter(suite: string | undefined | null): boolean {
  if (suite === undefined || suite === null) return false;
  const sure = destinationSure(suite);
  if (sure !== suite) return false;
  return (
    sure === "/supporter" ||
    sure.startsWith("/supporter/") ||
    sure.startsWith("/supporter?") ||
    sure === "/shorts" ||
    sure.startsWith("/shorts?")
  );
}

/**
 * Après l'inscription d'un supporter : l'écran demandé s'il est dans l'espace
 * supporter ou sur la page Shorts (un Short partagé, D92), sinon `defaut`.
 */
export function destinationDuSupporter(suite: string | undefined | null, defaut: string): string {
  return estDestinationSupporter(suite) ? destinationSure(suite) : defaut;
}
