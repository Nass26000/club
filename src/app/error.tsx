"use client";

import { LogoClubXI } from "@/components/Icones";
import { textes } from "@/textes/fr";

const T = textes.interface;

/**
 * Une page qui n'a pas pu s'afficher (coupure de réseau, panne de la base) :
 * en français, avec de quoi réessayer (D111). Sans ce fichier, Next montre son
 * écran anglais, sans retour possible. `retry` redemande la page au serveur. Le détail de la panne n'est pas affiché.
 */
export default function PageErreur({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-md px-5 py-10" data-test="page-erreur">
      <p className="page-seule-logo">
        <LogoClubXI />
      </p>
      <section className="panneau panneau-phare">
        <h1 className="text-xl text-texte">{T.erreurTitre}</h1>
        <p className="mt-2 text-sm text-secondaire">{T.erreurAide}</p>
        <button type="button" className="bouton-principal mt-5" onClick={() => retry()}>
          {T.erreurReessayer}
        </button>
        {/* Un vrai chargement, pas un lien de Next : l'application vient d'échouer. */}
        <a className="bouton-secondaire mt-3 w-full" href="/accueil">
          {T.retourAccueil}
        </a>
      </section>
    </main>
  );
}
