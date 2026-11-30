/**
 * Lecture des champs des formulaires du centre d'évaluation. Module pur (pas
 * « use server ») : les actions s'en servent, les tests aussi.
 */

export function texte(donnees: FormData, nom: string, longueurMax: number): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur.trim().slice(0, longueurMax) : "";
}

export function entier(donnees: FormData, nom: string, min: number, max: number): number | null {
  const brut = texte(donnees, nom, 10);
  if (brut.length === 0) return null;
  const lu = Number(brut);
  if (!Number.isInteger(lu) || lu < min || lu > max) return null;
  return lu;
}

/**
 * Un nombre décimal saisi à la française OU à l'anglaise.
 *
 * Un éducateur au bord du terrain tape « 4,21 » : le refuser parce que
 * JavaScript veut un point serait une faute de notre part, pas de la sienne.
 */
export function decimal(donnees: FormData, nom: string, min: number, max: number): number | null {
  const brut = texte(donnees, nom, 16).replace(",", ".");
  if (brut.length === 0) return null;
  const lu = Number(brut);
  if (!Number.isFinite(lu) || lu < min || lu > max) return null;
  return lu;
}

/**
 * La valeur d'une mesure : celle calculée sur la vidéo (`valeurVideo…`, envoyée
 * par le marquage image par image) sinon celle saisie (`valeur…`). Le suffixe
 * vaut "" pour le joueur, "Adversaire" pour son vis-à-vis dans un duel.
 */
export function lireValeurMesure(donnees: FormData, suffixe = ""): number | null {
  return (
    decimal(donnees, `valeurVideo${suffixe}`, -100000, 100000) ??
    decimal(donnees, `valeur${suffixe}`, -100000, 100000)
  );
}
