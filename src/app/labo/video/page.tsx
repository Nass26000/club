import type { Metadata } from "next";
import Link from "next/link";

import { LaboDetente } from "@/components/LaboDetente";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreLabo };

/** E17 (prototype) — marquage vidéo image par image et mesure d'une détente. */
export default function PageLaboVideo() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <header className="mb-6">
        <Link href="/accueil" className="text-sm text-secondaire underline">
          {textes.accueil.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.labo.titre}</h1>
        <p className="mt-1 text-sm text-secondaire">{textes.labo.sousTitre}</p>
      </header>

      <LaboDetente />
    </main>
  );
}
