"use client";

import { Plus, X } from "@/components/Pictos";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { EnvoiShort } from "@/components/shorts/EnvoiShort";
import type { OngletShorts } from "@/lib/shorts/regles";
import type { DestinationShort } from "@/lib/shorts/types";
import { textes } from "@/textes/fr";
import { empilerEchap } from "@/lib/interface/echap";

const P = textes.pageShorts;

/**
 * Le « + » de la page Shorts (D92), pour le responsable seul (la base refuse
 * tout autre compte de toute façon, D89). Un rectangle blanc aux coins
 * arrondis, deux ombres décalées (vert de la charte, blanc) : l'esprit du
 * réseau social, avec nos couleurs.
 *
 * Le toucher ouvre un panneau qui monte du bas : « Importer depuis
 * l'appareil » (photothèque ou fichiers sur iPhone, explorateur sur
 * ordinateur), la case d'accord des personnes filmées, puis « Publier ».
 * Échap ou toucher à côté le referme, et la main revient au « + ».
 */
export function PublierShort({ fil }: { fil: OngletShorts }) {
  const routeur = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const panneau = useRef<HTMLDivElement>(null);

  function fermer() {
    setOuvert(false);
    bouton.current?.focus();
  }

  useEffect(() => {
    if (!ouvert) return;
    panneau.current?.focus();
    // Échap par la pile des fenêtres (`empilerEchap`) : une couche à la fois.
    const retirerEchap = empilerEchap(() => {
      setOuvert(false);
      bouton.current?.focus();
    });
    function echap(evenement: KeyboardEvent) {
      // Fenêtre modale : Tab tourne dans le panneau, sans en sortir.
      const cadre = panneau.current;
      if (evenement.key !== "Tab" || cadre === null) return;
      const focusables = [
        ...cadre.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        ),
      ];
      const premier = focusables[0];
      const dernier = focusables[focusables.length - 1];
      if (premier === undefined || dernier === undefined) return;
      const actif = document.activeElement;
      if (evenement.shiftKey && (actif === premier || actif === cadre)) {
        evenement.preventDefault();
        dernier.focus();
      } else if (!evenement.shiftKey && (actif === dernier || !cadre.contains(actif))) {
        evenement.preventDefault();
        premier.focus();
      }
    }
    window.addEventListener("keydown", echap);
    return () => {
      retirerEchap();
      window.removeEventListener("keydown", echap);
    };
  }, [ouvert]);

  // Publié : le panneau se ferme, et l'on va à l'onglet choisi (D99), où la
  // vidéo apparaît en tête.
  function publie(destination: DestinationShort) {
    setOuvert(false);
    if (fil !== destination) routeur.replace(`/shorts?fil=${destination}`);
  }

  return (
    <>
      <button
        ref={bouton}
        type="button"
        className="bouton-plus-short"
        onClick={() => setOuvert(true)}
        aria-label={P.publier}
        aria-haspopup="dialog"
        aria-expanded={ouvert}
        data-test="bouton-plus-short"
      >
        <Plus className="size-6" weight="bold" aria-hidden="true" />
      </button>
      {ouvert ? (
        <div className="feuille-shorts-fond" data-test="publier-short-ouvert">
          <button
            type="button"
            className="absolute inset-0 cursor-default"
            onClick={fermer}
            aria-label={P.fermer}
            tabIndex={-1}
            data-test="voile-publier"
          />
          <div
            ref={panneau}
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-publier-short"
            tabIndex={-1}
            className="feuille-shorts"
            data-test="panneau-publier"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="titre-publier-short" className="text-base font-semibold text-texte">
                {P.publierTitre}
              </h2>
              <button
                type="button"
                onClick={fermer}
                aria-label={P.fermer}
                className="flex size-11 items-center justify-center rounded-full text-texte"
                data-test="fermer-publier"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-xs text-secondaire" data-test="qui-verra-le-short">
              {P.publierQuiVoit}
            </p>
            <EnvoiShort surPublie={publie} />
          </div>
        </div>
      ) : null}
    </>
  );
}
