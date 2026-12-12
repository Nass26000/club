"use client";

import "./globals.css";
import "./apple.css";

import PageErreur from "./error";

/** La panne a touché le cadre de l'application lui-même : la même page, seule. */
export default function ErreurGenerale(proprietes: { error: Error; reset: () => void }) {
  return (
    <html lang="fr">
      <body className="min-h-dvh bg-fond font-texte text-texte antialiased">
        <PageErreur {...proprietes} />
      </body>
    </html>
  );
}
