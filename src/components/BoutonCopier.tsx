"use client";

import { useState } from "react";

import { textes } from "@/textes/fr";

/**
 * Copie un lien d'invitation dans le presse-papier. Sur téléphone, c'est la
 * seule façon raisonnable de passer un lien à quelqu'un tant que l'envoi
 * d'e-mails n'existe pas (palier 4).
 */
export function BoutonCopier({
  texteACopier,
  libelle,
}: {
  texteACopier: string;
  /** Autre libellé que « Copier le lien » : la carte du joueur en a un (XI-02). */
  libelle?: string;
}) {
  const [copie, setCopie] = useState(false);

  async function copier() {
    try {
      await navigator.clipboard.writeText(texteACopier);
      setCopie(true);
    } catch {
      // Presse-papier refusé par le navigateur : le lien reste lisible à l'écran.
      setCopie(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copier}
      className="bouton-secondaire mt-2 w-full"
      data-test="bouton-copier"
    >
      {copie ? textes.parametres.copie : libelle ?? textes.parametres.copier}
    </button>
  );
}
