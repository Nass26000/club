import { ArrowUpRight, Megaphone, ShieldCheck } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { LogoClubXI } from "@/components/Icones";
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
    <main className="connexion-page">
      <section className="connexion-presentation" aria-label={textes.interface.bienvenue}>
        <div className="surtitre">
          <span />
          {textes.interface.footballEnsemble}
        </div>
        <h2>
          {textes.interface.unClub}
          <br />
          {textes.interface.unCollectif}
          <br />
          <span>{textes.interface.uneAmbition}</span>
        </h2>
        <p>{textes.interface.presentation}</p>
        <div className="connexion-preuve">
          <span>
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          <div>
            {textes.interface.votreEspace}
            <br />
            {textes.interface.accesRoles}
          </div>
        </div>
      </section>
      <div className="connexion-formulaire">
        <header>
          {/* Le logo de l'application (D82) : « CLUB XI » blanc, la virgule verte autour de « XI ». */}
          <h1 className="logo-accueil" aria-label={textes.application.nom}>
            <LogoClubXI />
          </h1>
          <h2>{textes.interface.retrouver}</h2>
          <p>{textes.connexion.sousTitre}</p>
        </header>

        <FormulaireAuthentification
          baseConfiguree={supabaseConfigure()}
          destination={destination}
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
        <Link href="/demo" className="connexion-apercu">
          {textes.interface.decouvrir}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </main>
  );
}
