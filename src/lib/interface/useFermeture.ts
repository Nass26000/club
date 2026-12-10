import { useEffect, useRef, type RefObject } from "react";

import { empilerEchap } from "./echap";

/**
 * Refermer une fenêtre NON modale (bulle ⓘ, petit menu) comme on s'y attend :
 *  - la touche Échap la referme et rend le focus à l'élément qui l'a ouverte,
 *    elle SEULE : la fenêtre qui la contient reste ouverte (`empilerEchap`) ;
 *  - un toucher ou un clic en dehors la referme (sans voler le focus : il va
 *    là où l'on a touché) ;
 *  - le focus clavier qui sort (Tab après le dernier élément) la referme.
 *
 * `conteneur` : tout ce qui compte comme « dedans » (le bouton ET la fenêtre,
 * souvent leur enveloppe commune). `retour` : où rendre le focus après Échap.
 * Les écouteurs ne sont posés que pendant que c'est ouvert.
 *
 * Exemple :
 *   const enveloppe = useRef<HTMLSpanElement>(null);
 *   const bouton = useRef<HTMLButtonElement>(null);
 *   useFermeture({ ouvert, fermer: () => setOuvert(false), conteneur: enveloppe, retour: bouton });
 */
export function useFermeture({
  ouvert,
  fermer,
  conteneur,
  retour,
}: {
  ouvert: boolean;
  fermer: () => void;
  conteneur: RefObject<HTMLElement | null>;
  retour?: RefObject<HTMLElement | null>;
}): void {
  // La dernière version de `fermer`, sans reposer les écouteurs à chaque rendu.
  const fermerActuel = useRef(fermer);
  useEffect(() => {
    fermerActuel.current = fermer;
  }, [fermer]);

  useEffect(() => {
    if (!ouvert) return;

    const dedans = (cible: EventTarget | null) =>
      cible instanceof Node && conteneur.current !== null && conteneur.current.contains(cible);


    function surToucher(evenement: PointerEvent) {
      if (!dedans(evenement.target)) fermerActuel.current();
    }

    function surFocus(evenement: FocusEvent) {
      if (!dedans(evenement.target)) fermerActuel.current();
    }

    const retirerEchap = empilerEchap(() => {
      fermerActuel.current();
      retour?.current?.focus();
    });
    document.addEventListener("pointerdown", surToucher);
    document.addEventListener("focusin", surFocus);
    return () => {
      retirerEchap();
      document.removeEventListener("pointerdown", surToucher);
      document.removeEventListener("focusin", surFocus);
    };
  }, [ouvert, conteneur, retour]);
}
