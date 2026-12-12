"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { textes } from "@/textes/fr";

/** `destination` : la porte d'où l'on vient — celle des supporters ou celle du club (D87). */
export function BoutonDeconnexion({ destination = "/connexion" }: { destination?: string }) {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);

  async function seDeconnecter() {
    setEnCours(true);
    try {
      // À la demande : 67 Ko qui ne servent qu'à ce bouton. « local » : ce
      // téléphone-ci seulement, et même si le serveur ne répond pas.
      const { clientNavigateur } = await import("@/lib/supabase/navigateur");
      await clientNavigateur().auth.signOut({ scope: "local" });
    } catch {
      // Déjà déconnecté, ou pas de réseau : on repart vers E01 de toute façon.
    }
    router.replace(destination);
    router.refresh();
  }

  return (
    <button
      type="button"
      className="bouton-secondaire"
      onClick={seDeconnecter}
      disabled={enCours}
      data-test="deconnexion"
    >
      {enCours ? textes.connexion.enCours : textes.accueil.boutonDeconnexion}
    </button>
  );
}
