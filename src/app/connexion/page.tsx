import { ArrowUpRight, ShieldCheck } from "@/components/Pictos";
import type { Metadata } from "next";
import { LogoClubXI } from "@/components/Icones";
import { redirect } from "next/navigation";

import { AccesRapideDemo } from "@/components/AccesRapideDemo";
import { AideIphone } from "@/components/AideIphone";
import { FormulaireAuthentification } from "@/components/FormulaireAuthentification";
import { destinationSure, estDestinationSupporter } from "@/lib/club/destination";
import { ouvrirSessionDemo } from "@/lib/comptes/actions-demo";
import { accesRapideActif, motDePasseDemoPresent } from "@/lib/comptes/demo";
import { supabaseConfigure } from "@/lib/supabase/config";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreConnexion };

// Ces écrans dépendent de la session : jamais de version mise en cache.
export const dynamic = "force-dynamic";

type Parametres = {
  suite?: string | string[];
  espace?: string | string[];
  supprime?: string | string[];
  demo?: string | string[];
  confirme?: string | string[];
  error_code?: string | string[];
};

function premier(valeur: string | string[] | undefined): string | undefined {
  return Array.isArray(valeur) ? valeur[0] : valeur;
}

/**
 * E01 — LA page de connexion et d'inscription, pour le staff, les joueurs et
 * les supporters (D102). `?espace=supporter` (ou une destination supporter)
 * choisit d'avance « Je suis supporter » à l'inscription ; `?supprime=1` dit
 * qu'un compte supporter vient d'être supprimé ; `?confirme=1`, que la personne
 * revient du lien reçu par e-mail (D112 : Supabase ajoute `error_code` s'il a expiré).
 */
export default async function PageConnexion({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const parametres = await searchParams;
  const suite = premier(parametres.suite);
  const destination = destinationSure(suite);
  const supporterParDefaut =
    premier(parametres.espace) === "supporter" || estDestinationSupporter(suite);
  const supprime = premier(parametres.supprime) === "1";

  const retourDuLien = premier(parametres.confirme) === "1";
  const lien = !retourDuLien
    ? undefined
    : premier(parametres.error_code) === undefined
      ? ("confirme" as const)
      : ("perime" as const);

  const personne = await personneConnectee();
  if (personne !== null) redirect(destination);

  // L'accès rapide et « Découvrir » : seulement avec l'interrupteur (D105).
  const demo = accesRapideActif();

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

        {supprime ? (
          <p className="message-succes mb-4 text-sm" data-test="compte-supprime">
            {textes.supporter.supprime}
          </p>
        ) : null}

        <FormulaireAuthentification
          baseConfiguree={supabaseConfigure()}
          destination={destination}
          supporterParDefaut={supporterParDefaut}
          {...(lien === undefined ? {} : { lien })}
        />
        {demo ? (
          <AccesRapideDemo
            motDePassePresent={motDePasseDemoPresent()}
            echec={premier(parametres.demo) === "echec"}
            absent={premier(parametres.demo) === "absent"}
          />
        ) : null}
        <AideIphone />
        {demo ? (
          <form action={ouvrirSessionDemo} data-test="decouvrir">
            {/* La vraie application, sur le club fictif (D118) : aucun écran à part. */}
            <input type="hidden" name="profil" value="admin" />
            <button type="submit" className="connexion-apercu">
              {textes.interface.decouvrir}
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </button>
          </form>
        ) : null}
      </div>
    </main>
  );
}
