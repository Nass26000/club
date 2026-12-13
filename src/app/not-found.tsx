import Link from "next/link";

import { LogoClubXI } from "@/components/Icones";
import { textes } from "@/textes/fr";

const T = textes.interface;

/**
 * Adresse inconnue, ou module fermé à ce compte (`exigerModule`, D104) : la même
 * réponse dans les deux cas, en français et avec un retour (D111).
 */
export default function PageIntrouvable() {
  return (
    <main className="mx-auto w-full max-w-md px-5 py-10" data-test="page-introuvable">
      <p className="page-seule-logo">
        <LogoClubXI />
      </p>
      <section className="panneau panneau-phare">
        <h1 className="text-xl text-texte">{T.introuvableTitre}</h1>
        <p className="mt-2 text-sm text-secondaire">{T.introuvableAide}</p>
        <Link className="bouton-principal mt-5" href="/accueil">
          {T.retourAccueil}
        </Link>
      </section>
    </main>
  );
}
