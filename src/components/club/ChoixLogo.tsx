"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { reduire } from "@/components/ChoixPhoto";
import { enleverLogo, envoyerLogo, type ResultatLogo } from "@/lib/club/actions-logo";
import { textes } from "@/textes/fr";

const T = textes.parametres;

/**
 * Choisir le logo du club (D110), dans la fiche du club. Comme la photo d'un
 * joueur : l'image est recadrée en carré et réduite à 512 px DANS LE
 * NAVIGATEUR (WebP, JPEG si le navigateur ne sait pas), puis envoyée.
 */
export function ChoixLogo({ clubId, aUnLogo }: { clubId: string; aUnLogo: boolean }) {
  const router = useRouter();
  const champ = useRef<HTMLInputElement>(null);
  const [enCours, demarrer] = useTransition();
  const [illisible, setIllisible] = useState(false);

  function suivre(resultat: ResultatLogo) {
    demarrer(() => {
      if (resultat.ok) router.refresh();
      else router.push(`/club/parametres?erreur=${resultat.code}`);
    });
  }

  async function envoyer(fichier: File) {
    setIllisible(false);
    const image = await reduire(fichier);
    if (image === null) {
      setIllisible(true);
      return;
    }
    const donnees = new FormData();
    donnees.set("clubId", clubId);
    donnees.set("logo", image, "logo");
    demarrer(async () => suivre(await envoyerLogo(donnees)));
  }

  return (
    <div>
      <input
        ref={champ}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(evenement) => {
          const fichier = evenement.target.files?.[0];
          evenement.target.value = "";
          if (fichier !== undefined) void envoyer(fichier);
        }}
        data-test="champ-logo"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="bouton-secondaire px-3 py-2 text-sm"
          disabled={enCours}
          onClick={() => champ.current?.click()}
          data-test="choisir-logo"
        >
          {enCours ? T.logoEnvoi : aUnLogo ? T.logoChanger : T.logoChoisir}
        </button>
        {aUnLogo ? (
          <button
            type="button"
            className="bouton-secondaire px-3 py-2 text-sm text-secondaire"
            disabled={enCours}
            onClick={() => demarrer(async () => suivre(await enleverLogo(clubId)))}
            data-test="retirer-logo"
          >
            {T.logoRetirer}
          </button>
        ) : null}
      </div>
      {illisible ? (
        <p className="mt-2 text-xs text-erreur" data-test="logo-illisible">
          {T.logoIllisible}
        </p>
      ) : null}
    </div>
  );
}
