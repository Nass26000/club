/**
 * Les questions qu'on pose sur un rôle, écrites une seule fois.
 *
 * Calcul pur : il choisit ce qu'on montre, il ne protège rien. Ce qu'une
 * personne a le droit de lire ou d'écrire, c'est la base qui le décide (RLS).
 */

/**
 * Est-ce du staff ? Le responsable et les entraîneurs, nommés un par un
 * (jamais « tout sauf le joueur ») : un rôle ajouté plus tard n'y entre pas
 * par défaut. Accepte `undefined` et `null` (pas de club actif) : ce n'est
 * alors pas du staff.
 */
export function estStaff(role: string | null | undefined): boolean {
  return role === "responsable" || role === "entraineur";
}
