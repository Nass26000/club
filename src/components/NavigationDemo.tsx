"use client";

import { textes } from "@/textes/fr";

import { MenuApplication } from "@/components/MenuApplication";
import { moduleParId, type IdModule } from "@/lib/modules/registre";
import type { EntreeMenu } from "@/lib/navigation/menu";

/**
 * Les écrans de l'aperçu (`/demo`), et le module du registre que chacun montre :
 * le dessin de la tuile vient du registre (D103), l'adresse reste sous `/demo`.
 */
const ECRANS_DEMO: readonly {
  module: IdModule;
  cle: string;
  libelle: string;
  href: string;
  aussi?: readonly string[];
}[] = [
  { module: "accueil", cle: "accueil", libelle: textes.interface.vueEnsemble, href: "/demo" },
  {
    module: "effectif",
    cle: "effectif",
    libelle: textes.menu.effectif,
    href: "/demo/effectif",
    aussi: ["/demo/joueurs"],
  },
  {
    module: "evolution",
    cle: "evolution",
    libelle: textes.interface.evolution,
    href: "/demo/evolution",
  },
  {
    module: "quete",
    cle: "quete",
    libelle: textes.interface.quetesProgression,
    href: "/demo/quete",
  },
];

const ENTREES: readonly EntreeMenu[] = ECRANS_DEMO.map(({ module, ...entree }) => {
  const icone = moduleParId(module)?.icone;
  return { ...entree, module, ...(icone === undefined ? {} : { icone }) };
});

/**
 * Le menu de l'aperçu, sur les seules adresses `/demo`. `BarreApplication` ne
 * le rend que pour un visiteur NON connecté, et seulement si l'accès de
 * démonstration est allumé (`DEMO_LOGIN_ENABLED`, D105) : sinon `/demo` est
 * fermé, et ce menu mènerait à des pages introuvables.
 */
export function NavigationDemo() {
  return <MenuApplication entrees={ENTREES} email={null} demonstration />;
}
