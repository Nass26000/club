import type { Metadata } from "next";
import { TraitLogo } from "@/components/Icones";
import { redirect } from "next/navigation";

import { AideIphone } from "@/components/AideIphone";
import { FormulaireAuthentification } from "@/components/FormulaireAuthentification";
import { destinationSure } from "@/lib/club/destination";
import { supabaseConfigure } from "@/lib/supabase/config";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreConnexion };

// Ces écrans dépendent de la session : jamais de version mise en cache.
export const dynamic = "force-dynamic";

type Parametres = { suite?: string };

/** E01 — connexion et inscription. */
export default async function PageConnexion({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const { suite } = await searchParams;
  const destination = destinationSure(suite);

  const personne = await personneConnectee();
  if (personne !== null) redirect(destination);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
      <header className="mb-8 text-center">
        {/* Le logo lumineux (D77) : « CLUB » blanc, « XI » vert, le trait de lumière. */}
        <h1 className="titre-ecran logo-lumineux logo-accueil">
          <TraitLogo />
          <span className="relative text-texte">{textes.application.marque}</span>{" "}
          <span className="relative ml-3 text-accent">{textes.application.marqueAccent}</span>
        </h1>
        <p className="mt-2 text-sm text-secondaire">{textes.connexion.sousTitre}</p>
      </header>

      <FormulaireAuthentification
        baseConfiguree={supabaseConfigure()}
        destination={destination}
      />
      <AideIphone />
    </main>
  );
}
