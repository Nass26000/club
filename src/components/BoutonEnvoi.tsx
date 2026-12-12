"use client";

import { useFormStatus } from "react-dom";

import { textes } from "@/textes/fr";

/**
 * Bouton d'envoi qui répond tout de suite : dès le toucher, il passe à
 * « Enregistrement… » et se bloque, sans attendre la réponse du serveur. Plus
 * de doute (« ai-je bien appuyé ? »), plus de double envoi.
 */
export function BoutonEnvoi({
  libelle,
  libelleEnCours = textes.interface.envoiEnCours,
  dataTest,
  secondaire = false,
}: {
  libelle: string;
  libelleEnCours?: string;
  dataTest?: string;
  /** Le bouton gris, quand l'action principale de l'écran est ailleurs. */
  secondaire?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={secondaire ? "bouton-secondaire w-full" : "bouton-principal"}
      disabled={pending}
      aria-busy={pending}
      data-test={dataTest}
    >
      {pending ? libelleEnCours : libelle}
    </button>
  );
}
