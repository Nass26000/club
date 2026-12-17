"use client";

import { useSyncExternalStore } from "react";

import { Timer } from "@/components/Pictos";
import { formaterDecompte, secondesAvantMinuit } from "@/lib/quete/minuit";
import { textes } from "@/textes/fr";

/** Une horloge partagée : une seule minuterie, quelle que soit la page. */
const abonnes = new Set<() => void>();
let minuterie: ReturnType<typeof setInterval> | null = null;

function abonner(abonne: () => void): () => void {
  abonnes.add(abonne);
  minuterie ??= setInterval(() => {
    for (const autre of abonnes) autre();
  }, 1000);
  return () => {
    abonnes.delete(abonne);
    if (abonnes.size === 0 && minuterie !== null) {
      clearInterval(minuterie);
      minuterie = null;
    }
  };
}

/** La seconde en cours : la même valeur pendant toute la seconde (rendu stable). */
const seconde = () => Math.floor(Date.now() / 1000);
const secondeServeur = () => null;

/**
 * Le compte à rebours jusqu'à minuit, heure de Paris (D126). Le serveur ne
 * connaît pas l'instant où la page s'affichera : il écrit des tirets, le
 * téléphone prend le relais dès qu'il est prêt.
 */
export function CompteARebours({ libelle }: { libelle: string }) {
  const maintenant = useSyncExternalStore(abonner, seconde, secondeServeur);
  const texte =
    maintenant === null
      ? textes.quete.systeme.decompteAttente
      : formaterDecompte(secondesAvantMinuit(maintenant * 1000));
  return (
    <p className="quete-decompte" data-test="decompte-minuit">
      <Timer className="quete-decompte-icone" aria-hidden="true" weight="fill" />
      <span className="sr-only">{libelle} : </span>
      <time role="timer" aria-live="off">
        {texte}
      </time>
    </p>
  );
}
