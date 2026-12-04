import { Megaphone } from "@/components/Pictos";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { FormulaireAuthentification } from "@/components/FormulaireAuthentification";
import { LogoClubXI } from "@/components/Icones";
import { destinationSure } from "@/lib/club/destination";
import { supabaseConfigure } from "@/lib/supabase/config";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSupporterConnexion };
export const dynamic = "force-dynamic";

const T = textes.supporter;

type Parametres = { supprime?: string | string[]; suite?: string | string[] };

/** Après la connexion : l'écran demandé, s'il est dans l'espace supporter. */
function destinationSupporter(suite: string | string[] | undefined): string {
  const sure = destinationSure(Array.isArray(suite) ? suite[0] : suite);
  return sure.startsWith("/supporter/") ? sure : "/supporter";
}

/**
 * La porte de l'espace supporter (D87) : connexion ou inscription par e-mail
 * et mot de passe, à partir de 15 ans. Les joueurs et le staff ont la leur
 * (`/connexion`), avec un lien de l'une à l'autre.
 */
export default async function PageConnexionSupporter({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const parametres = await searchParams;
  const supprime =
    (Array.isArray(parametres.supprime) ? parametres.supprime[0] : parametres.supprime) === "1";
  const destination = destinationSupporter(parametres.suite);
  if ((await personneConnectee()) !== null) redirect(destination);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
      <header className="mb-8 text-center">
        <h1 className="logo-accueil" aria-label={textes.application.nom}>
          <LogoClubXI />
        </h1>
        <h2
          className="mt-4 flex items-center justify-center gap-2 text-2xl text-accent"
          data-test="titre-supporter"
        >
          <Megaphone className="size-6" aria-hidden="true" />
          {T.titre}
        </h2>
        <p className="mt-2 text-sm text-secondaire">{T.connexionSousTitre}</p>
      </header>

      {supprime ? (
        <p className="message-succes mb-4 text-sm" data-test="compte-supprime">
          {T.supprime}
        </p>
      ) : null}

      <FormulaireAuthentification
        baseConfiguree={supabaseConfigure()}
        destination={destination}
        espaceSupporter
      />

      <p className="mt-6 text-center text-xs">
        <Link
          href="/connexion"
          className="text-secondaire underline underline-offset-4"
          data-test="espace-du-club"
        >
          {T.espaceDuClub}
        </Link>
      </p>
    </main>
  );
}
