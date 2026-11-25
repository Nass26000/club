import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AideIphone } from "@/components/AideIphone";
import { FormulaireAuthentification } from "@/components/FormulaireAuthentification";
import { supabaseConfigure } from "@/lib/supabase/config";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreConnexion };

// Ces écrans dépendent de la session : jamais de version mise en cache.
export const dynamic = "force-dynamic";

/** E01 — connexion et inscription. */
export default async function PageConnexion() {
  const personne = await personneConnectee();
  if (personne !== null) redirect("/accueil");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="titre-ecran text-accent">{textes.connexion.titre}</h1>
        <p className="mt-2 text-sm text-secondaire">{textes.connexion.sousTitre}</p>
      </header>

      <FormulaireAuthentification baseConfiguree={supabaseConfigure()} />
      <AideIphone />
    </main>
  );
}
