"use client";

import { useFormStatus } from "react-dom";

/**
 * Bouton d'envoi qui répond tout de suite : dès le toucher, il passe à
 * « Enregistrement… » et se bloque, sans attendre la réponse du serveur. Plus
 * de doute (« ai-je bien appuyé ? »), plus de double envoi.
 */
export function BoutonEnvoi({
  libelle,
  libelleEnCours,
  className = "bouton-principal",
  dataTest,
}: {
  libelle: string;
  libelleEnCours: string;
  className?: string;
  dataTest?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      aria-busy={pending}
      data-test={dataTest}
    >
      {pending ? libelleEnCours : libelle}
    </button>
  );
}
