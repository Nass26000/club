/**
 * La visite guidée de la quête du jour (D126) : vue ou pas, gardé SUR LE
 * TÉLÉPHONE (localStorage), jamais dans la base. Branché sur
 * `useSyncExternalStore` : le rendu serveur la croit vue (rien ne s'affiche),
 * le téléphone corrige juste après, sans écart d'hydratation.
 */

export const CLE_VISITE = "clubxi.quete.visite-vue.v1";

let vue: boolean | null = null;
const abonnes = new Set<() => void>();

export function visiteVue(): boolean {
  if (vue === null) {
    try {
      vue = window.localStorage.getItem(CLE_VISITE) === "1";
    } catch {
      // Stockage refusé (navigation privée) : on la montre, une fois par page.
      vue = false;
    }
  }
  return vue;
}

export function visiteVueServeur(): boolean {
  return true;
}

export function noterVisiteVue(): void {
  vue = true;
  try {
    window.localStorage.setItem(CLE_VISITE, "1");
  } catch {
    // Pas de stockage : elle ne reviendra pas avant le prochain chargement.
  }
  for (const abonne of abonnes) abonne();
}

export function abonnerVisite(abonne: () => void): () => void {
  abonnes.add(abonne);
  return () => abonnes.delete(abonne);
}
