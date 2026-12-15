"use client";

import { Trash2 } from "@/components/Pictos";
import { useState, useSyncExternalStore } from "react";

import { abonnerSuivi, cleSuivi, effacerSuivi, lireSuivi } from "@/lib/sante/telephone";
import { textes } from "@/textes/fr";

/**
 * Effacer le suivi Santé gardé dans CE téléphone (D122), depuis le profil
 * d'Évolution quand le module Santé est fermé (RGPD, D84, D104). Rien ne
 * s'affiche s'il n'y a rien dans ce téléphone pour ce compte et ce club.
 */
export function EffacerSanteTelephone({
  compte,
  club,
  aujourdhui,
  libelle,
}: {
  compte: string;
  club: string;
  aujourdhui: string;
  libelle: string;
}) {
  const cle = cleSuivi(compte, club);
  const suivi = useSyncExternalStore(abonnerSuivi, () => lireSuivi(cle, aujourdhui), () => null);
  const [efface, setEfface] = useState(false);

  if (efface) {
    return (
      <p role="status" className="mt-3 text-sm text-accent" data-test="effacement-message">
        {textes.acces.effacerFerme.santeEffacee}
      </p>
    );
  }
  if (suivi === null || suivi.profil === null) return null;
  return (
    <details className="mt-3" data-test="effacer-sante-ferme">
      <summary className="-my-3 cursor-pointer py-3 text-sm text-texte/80 underline underline-offset-4">{libelle}</summary>
      <p className="mt-2 text-xs text-texte/80">{textes.sante.effacer.aide}</p>
      <button
        type="button"
        className="bouton-secondaire mt-3 w-full text-erreur"
        onClick={() => {
          effacerSuivi(cle);
          setEfface(true);
        }}
        data-test="confirmer-effacer-sante-ferme"
      >
        <Trash2 className="size-4" aria-hidden="true" />
        {textes.sante.effacer.confirmer}
      </button>
    </details>
  );
}
