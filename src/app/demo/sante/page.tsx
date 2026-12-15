import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BandeauDemo } from "@/components/BandeauDemo";
import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { OngletSante } from "@/components/sante/OngletSante";
import { accesRapideActif } from "@/lib/comptes/demo";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSante };
export const dynamic = "force-dynamic";

/**
 * La MAQUETTE du module Santé (D124) : le même écran que la vraie page. Le
 * suivi vit dans le téléphone (D122), sous une clé « maquette » à part de
 * tout vrai compte ; pas d'estimation par photo, rien n'est envoyé.
 */
export default function PageSanteDemo() {
  // La démonstration est fermée sans l'interrupteur DEMO_LOGIN_ENABLED (D105).
  if (!accesRapideActif()) notFound();
  return (
    <CadreEcran>
      <EnTeteModule module={textes.sante.module} sousTitre={textes.sante.sousTitre} />
      <BandeauDemo />
      <OngletSante
        compte="maquette"
        club="maquette"
        aujourdhui={aujourdhuiAParis()}
        tailleFiche={null}
        acces="ouvert"
        estimer={null}
        noterAccord={null}
      />
    </CadreEcran>
  );
}
