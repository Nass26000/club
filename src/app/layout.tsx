import type { Metadata, Viewport } from "next";
import { Inter, Montserrat } from "next/font/google";
import type { ReactNode } from "react";

import { BarreApplication } from "@/components/BarreApplication";
import { COULEURS } from "@/lib/charte";
import { textes } from "@/textes/fr";

import "./globals.css";
import "./apple.css";

// Texte courant et chiffres : Inter. Titres : Montserrat Black Italique (DESIGN.md).
const inter = Inter({
  subsets: ["latin"],
  variable: "--police-texte",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: "900",
  style: "italic",
  variable: "--police-titre",
  display: "swap",
});

export const metadata: Metadata = {
  title: textes.application.nom,
  description: textes.application.description,
  applicationName: textes.application.nom,
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: textes.application.nom,
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: COULEURS.fond,
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  // Sans « cover », env(safe-area-inset-*) vaut zéro : sur l'application ajoutée
  // à l'écran d'accueil, le logo passerait sous l'heure et la batterie, et le
  // cercle XI sous la barre d'accueil de l'iPhone.
  viewportFit: "cover",
};

export default function MiseEnPageRacine({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${montserrat.variable}`}>
      <body className="min-h-dvh bg-fond font-texte text-texte antialiased">
        <a className="aller-au-contenu" href="#appareil-ecran">
          {textes.interface.allerContenu}
        </a>
        <div className="appareil" data-test="appareil">
          <BarreApplication />
          <div
            id="appareil-ecran"
            tabIndex={-1}
            className="appareil-ecran"
            data-test="appareil-ecran"
          >
            {children}
          </div>
        </div>
      </body>
    </html>
  );
}
