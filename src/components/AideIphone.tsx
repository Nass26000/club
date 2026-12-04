"use client";

import { Smartphone } from "@/components/Pictos";
import { useSyncExternalStore } from "react";

import { textes } from "@/textes/fr";
import { TitrePanneau } from "@/components/TitrePanneau";

/** L'appareil est-il un iPhone ou un iPad ? */
function estAppareilApple(agent: string, pointsDeContact: number): boolean {
  if (/iphone|ipod|ipad/iu.test(agent)) return true;
  // iPad récent : Safari annonce « Macintosh », mais l'écran est tactile.
  return /macintosh/iu.test(agent) && pointsDeContact > 1;
}

/** L'application est-elle déjà lancée depuis l'écran d'accueil ? */
function dejaInstallee(): boolean {
  if (typeof window === "undefined") return false;
  const autonome = window.matchMedia("(display-mode: standalone)").matches;
  const safariAutonome = (window.navigator as { standalone?: boolean }).standalone === true;
  return autonome || safariAutonome;
}

/**
 * Aide « ajouter à l'écran d'accueil », affichée sur iPhone seulement (E01).
 * Piège connu : sans cet ajout, iOS n'envoie aucune notification (TRD §7).
 * À ce palier, c'est un texte : les notifications arrivent au palier 4.
 */
function rienAEcouter() {
  return () => {};
}

function surIphone(): boolean {
  return (
    estAppareilApple(window.navigator.userAgent, window.navigator.maxTouchPoints) &&
    !dejaInstallee()
  );
}

export function AideIphone() {
  // Lu une fois côté navigateur ; côté serveur, l'aide n'est pas rendue.
  const aAfficher = useSyncExternalStore(rienAEcouter, surIphone, () => false);

  if (!aAfficher) return null;

  return (
    <section className="panneau mt-6" data-test="aide-iphone">
      <TitrePanneau icone={Smartphone}>{textes.connexion.aideIphoneTitre}</TitrePanneau>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-secondaire">
        {textes.connexion.aideIphoneEtapes.map((etape) => (
          <li key={etape}>{etape}</li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-secondaire">{textes.connexion.aideIphoneNote}</p>
    </section>
  );
}
