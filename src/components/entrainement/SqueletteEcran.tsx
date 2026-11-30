import { CadreEcran } from "@/components/EnTeteModule";
import { textes } from "@/textes/fr";

/**
 * Ce qui s'affiche INSTANTANÉMENT après un toucher, pendant que le serveur
 * prépare l'écran (fichiers `loading.tsx`). Sans lui, le doigt touche et rien
 * ne bouge tant que la réponse n'est pas arrivée : c'est cette impression de
 * latence qu'il supprime.
 */
export function SqueletteEcran({ titre }: { titre: string }) {
  return (
    <CadreEcran>
      <div aria-busy="true" aria-live="polite" data-test="squelette">
        <p className="h-4 w-20 rounded bg-carte" />
        <h1 className="titre-ecran mt-3 text-accent">{titre}</h1>
        <p className="sr-only">{textes.application.chargement}</p>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <div className="h-11 animate-pulse rounded-xl bg-carte" />
          <div className="h-11 animate-pulse rounded-xl bg-carte" />
        </div>
        <div className="mt-5 space-y-3">
          <div className="h-28 animate-pulse rounded-2xl bg-carte" />
          <div className="h-28 animate-pulse rounded-2xl bg-carte" />
          <div className="h-28 animate-pulse rounded-2xl bg-carte" />
        </div>
      </div>
    </CadreEcran>
  );
}
