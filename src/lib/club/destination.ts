/**
 * Où renvoyer quelqu'un après la connexion (`/connexion?suite=…`).
 *
 * Sans ce filtre, `?suite=https://autre-site` ferait de l'écran de connexion un
 * tremplin vers n'importe où — une « redirection ouverte ». Un lien d'apparence
 * légitime enverrait alors la personne ailleurs juste après qu'elle a tapé son
 * mot de passe. On n'accepte donc qu'un chemin interne à l'application.
 */

export const DESTINATION_PAR_DEFAUT = "/accueil";

export function destinationSure(suite: string | undefined | null): string {
  if (suite === undefined || suite === null) return DESTINATION_PAR_DEFAUT;
  // Un seul `/` au début : `//autre-site` est une adresse absolue pour le
  // navigateur, pas un chemin interne.
  if (!suite.startsWith("/") || suite.startsWith("//")) return DESTINATION_PAR_DEFAUT;
  // `\` est lu comme `/` par certains navigateurs : `/\autre-site` sortirait.
  if (suite.includes("\\")) return DESTINATION_PAR_DEFAUT;
  // Un `:` avant le premier `/` suivant ferait un schéma (`/javascript:…`).
  if (/^\/[^/]*:/u.test(suite)) return DESTINATION_PAR_DEFAUT;
  return suite;
}

/**
 * Après la connexion ou l'inscription d'un supporter : l'écran demandé s'il
 * est dans l'espace supporter ou sur la page Shorts (un Short partagé, D92),
 * sinon `defaut`.
 */
export function destinationDuSupporter(suite: string | undefined | null, defaut: string): string {
  const sure = destinationSure(suite);
  const permise =
    sure.startsWith("/supporter/") || sure === "/shorts" || sure.startsWith("/shorts?");
  return permise ? sure : defaut;
}
