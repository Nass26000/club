/**
 * Petits contrôles de forme, partagés par les actions serveur et les dépôts.
 * Purs : utilisables côté serveur comme côté navigateur.
 */

const FORME_IDENTIFIANT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/** Un identifiant au format UUID (celui des lignes de la base). */
export function estIdentifiant(valeur: unknown): valeur is string {
  return typeof valeur === "string" && FORME_IDENTIFIANT.test(valeur);
}

/** Rend une garde de type « la valeur est l'une de cette liste fermée ». */
export function dansLaListe<const T extends string>(liste: readonly T[]) {
  return (valeur: unknown): valeur is T =>
    typeof valeur === "string" && (liste as readonly string[]).includes(valeur);
}
