/**
 * La touche Échap, pour toutes les fenêtres faites à la main (bulle ⓘ, menu du
 * cercle XI, fenêtre joueur, fiche, confirmations) : elle referme UNE couche,
 * la dernière ouverte, jamais aussi celle d'en dessous.
 *
 * Chaque fenêtre ouverte s'empile (`empilerEchap`) et se retire en se fermant.
 * Un seul écouteur, posé sur `document` en phase de CAPTURE : il passe avant
 * les écouteurs ordinaires et avant la fermeture native d'un `<dialog>` ; il
 * appelle `preventDefault()` quand une couche a pris la touche, ce qui empêche
 * aussi le `<dialog>` de se fermer (requête de fermeture annulée).
 *
 * Exemple :
 *   useEffect(() => (ouvert ? empilerEchap(fermer) : undefined), [ouvert, fermer]);
 */

type Couche = { fermer: () => void };

const pile: Couche[] = [];

function surTouche(evenement: KeyboardEvent): void {
  if (evenement.key !== "Escape" || evenement.defaultPrevented) return;
  const haut = pile[pile.length - 1];
  if (haut === undefined) return;
  evenement.preventDefault();
  haut.fermer();
}

/** Empile une couche ; rend la fonction qui la retire (à appeler à la fermeture). */
export function empilerEchap(fermer: () => void): () => void {
  const couche: Couche = { fermer };
  if (pile.length === 0) document.addEventListener("keydown", surTouche, true);
  pile.push(couche);
  return () => {
    const index = pile.indexOf(couche);
    if (index >= 0) pile.splice(index, 1);
    if (pile.length === 0) document.removeEventListener("keydown", surTouche, true);
  };
}

/** Pour les tests : le nombre de couches ouvertes. */
export function nombreDeCouches(): number {
  return pile.length;
}
