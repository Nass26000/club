/**
 * Changer d'onglet SANS quitter l'écran (Effectif). L'adresse change aussi, et
 * le menu remonte l'écran en haut à chaque changement d'adresse ; mais il
 * l'apprend en retard, parfois quand le doigt est déjà posé sur une carte : le
 * toucher tombait à côté. Ici on remonte tout de suite, et on dit au menu que
 * c'est fait.
 */

let dejaEnHaut: string | null = null;

export function remonterEcran(): void {
  document.getElementById("appareil-ecran")?.scrollTo(0, 0);
  window.scrollTo(0, 0);
}

/** L'écran, tel que le menu le reconnaît : le chemin et son onglet. */
export function nomEcran(chemin: string, onglet: string | null): string {
  return onglet === null ? chemin : `${chemin}?onglet=${onglet}`;
}

export function changerOngletSurPlace(onglet: string | null): void {
  const adresse = new URL(window.location.href);
  if (onglet === null) adresse.searchParams.delete("onglet");
  else adresse.searchParams.set("onglet", onglet);
  dejaEnHaut = nomEcran(adresse.pathname, onglet);
  remonterEcran();
  window.history.replaceState(null, "", adresse);
}

/** Vrai une fois, pour l'écran que `changerOngletSurPlace` vient de remonter. */
export function estDejaEnHaut(ecran: string): boolean {
  const deja = dejaEnHaut === ecran;
  dejaEnHaut = null;
  return deja;
}
