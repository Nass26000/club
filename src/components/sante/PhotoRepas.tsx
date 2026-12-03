"use client";

import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { textes } from "@/textes/fr";

const T = textes.sante.nutrition;

/**
 * La photo du repas (D83) : le téléphone propose l'appareil photo ou une photo
 * déjà prise (de midi, par exemple) ; l'image
 * s'affiche en aperçu. Elle reste DANS LE TÉLÉPHONE : le champ n'a pas de nom,
 * donc le formulaire ne l'envoie pas. Seul `source=photo` part avec le repas.
 */
export function PhotoRepas() {
  const champ = useRef<HTMLInputElement>(null);
  const [apercu, setApercu] = useState<string | null>(null);

  // L'adresse locale de l'aperçu est libérée dès qu'elle ne sert plus.
  useEffect(
    () => () => {
      if (apercu !== null) URL.revokeObjectURL(apercu);
    },
    [apercu]
  );

  function choisir(fichiers: FileList | null) {
    const fichier = fichiers?.[0];
    setApercu(fichier === undefined ? null : URL.createObjectURL(fichier));
  }

  function retirer() {
    if (champ.current !== null) champ.current.value = "";
    setApercu(null);
  }

  return (
    <div data-test="photo-repas">
      <input type="hidden" name="source" value={apercu === null ? "saisie" : "photo"} />
      <input
        ref={champ}
        id="photo-repas"
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(evenement) => choisir(evenement.target.files)}
        data-test="champ-photo"
      />
      {apercu === null ? (
        <label htmlFor="photo-repas" className="bouton-secondaire w-full cursor-pointer" data-test="prendre-photo">
          <Camera className="size-4" aria-hidden="true" />
          {T.prendrePhoto}
        </label>
      ) : (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- image locale, jamais envoyée */}
          <img src={apercu} alt="" className="h-44 w-full rounded-xl object-cover" data-test="apercu-photo" />
          <div className="mt-2 flex gap-2">
            <label htmlFor="photo-repas" className="bouton-secondaire flex-1 cursor-pointer text-xs">
              <Camera className="size-4" aria-hidden="true" />
              {T.reprendrePhoto}
            </label>
            <button type="button" className="bouton-secondaire text-xs" onClick={retirer} data-test="retirer-photo">
              <X className="size-4" aria-hidden="true" />
              {T.retirerPhoto}
            </button>
          </div>
        </div>
      )}
      <p className="mt-2 text-[0.7rem] text-secondaire">{T.photoAide}</p>
    </div>
  );
}
