import type { Metadata } from "next";

import { EnTeteModule } from "@/components/EnTeteModule";
import { LaboDetente } from "@/components/LaboDetente";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreLabo };

/** E17 (prototype) — marquage vidéo image par image et mesure d'une détente. */
export default function PageLaboVideo() {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <EnTeteModule module={textes.labo.titre} sousTitre={textes.labo.sousTitre} />

      <LaboDetente />
    </main>
  );
}
