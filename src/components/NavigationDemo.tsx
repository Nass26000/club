"use client";

import { textes } from "@/textes/fr";

import { MenuApplication } from "@/components/MenuApplication";
import type { EntreeMenu } from "@/lib/navigation/menu";

const ENTREES: readonly EntreeMenu[] = [
  { cle: "accueil", libelle: textes.interface.vueEnsemble, href: "/demo" },
  { cle: "effectif", libelle: textes.menu.effectif, href: "/demo/effectif", aussi: ["/demo/joueurs"] },
  { cle: "evolution", libelle: textes.interface.evolution, href: "/demo/evolution" },
  { cle: "quete", libelle: textes.interface.quetesProgression, href: "/demo/quete" },
];

/** L'aperçu utilise exclusivement les routes de démonstration existantes. */
export function NavigationDemo() {
  return <MenuApplication entrees={ENTREES} email={null} demonstration />;
}
