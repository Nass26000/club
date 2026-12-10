import type { Metadata } from "next";

import { EnTeteModule } from "@/components/EnTeteModule";
import { LaboDetente } from "@/components/LaboDetente";
import { exigerModuleSiConnecte } from "@/lib/modules/acces";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreLabo };

/**
 * E17 (prototype) — marquage vidéo image par image et mesure d'une détente.
 * Ouverte aux visiteurs (refusé de la fermer, 10 déc.) : le garde ne demande
 * pas de connexion ; il refuse (404) seulement un membre du staff à qui le
 * responsable a fermé le Labo (D104).
 */
export default async function PageLaboVideo() {
  await exigerModuleSiConnecte("labo");
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <EnTeteModule module={textes.labo.titre} sousTitre={textes.labo.sousTitre} />

      <LaboDetente />
    </main>
  );
}
