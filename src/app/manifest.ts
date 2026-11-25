import type { MetadataRoute } from "next";

import { COULEURS } from "@/lib/charte";
import { textes } from "@/textes/fr";

/**
 * Manifeste de l'application installée sur l'écran d'accueil (E01, piège iPhone).
 * Fond et couleur de thème : le noir profond de la charte.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: textes.application.nom,
    short_name: textes.application.nom,
    description: textes.application.description,
    start_url: "/accueil",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "fr",
    dir: "ltr",
    background_color: COULEURS.fond,
    theme_color: COULEURS.fond,
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icones/icone-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
