import { Megaphone } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { LogoClubXI } from "@/components/Icones";
import { redirect } from "next/navigation";

import { AideIphone } from "@/components/AideIphone";
import { FormulaireAuthentification } from "@/components/FormulaireAuthentification";
import { destinationSure } from "@/lib/club/destination";
import { comptesRenseignes } from "@/lib/comptes/essai";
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
        {/* Le logo de l'application (D82) : « CLUB XI » blanc, la virgule verte autour de « XI ». */}
        <h1 className="logo-accueil" aria-label={textes.application.nom}>
          <LogoClubXI />
        </h1>
        <p className="mt-2 text-sm text-secondaire">{textes.connexion.sousTitre}</p>
      </header>

      <FormulaireAuthentification
        baseConfiguree={supabaseConfigure()}
        destination={destination}
        // Onglet « Auto » (D95) : `null` hors de `npm run dev`, donc pas d'onglet.
        connexionAuto={comptesRenseignes()}
      />
      <AideIphone />
      {/* L'espace supporter (D87) : sa propre porte, avec un compte supporter. */}
      <Link
        href="/supporter/connexion"
        className="bouton-secondaire mt-4 w-full"
        data-test="lien-supporter"
      >
        <Megaphone className="size-4" aria-hidden="true" />
        {textes.connexion.espaceSupporter}
      </Link>
    </main>
  );
}
