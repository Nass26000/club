"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { clientNavigateur } from "@/lib/supabase/navigateur";
import { textes } from "@/textes/fr";

export function BoutonDeconnexion() {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);

  async function seDeconnecter() {
    setEnCours(true);
    try {
      await clientNavigateur().auth.signOut();
    } catch {
      // Déjà déconnecté, ou pas de réseau : on repart vers E01 de toute façon.
    }
    router.replace("/connexion");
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
