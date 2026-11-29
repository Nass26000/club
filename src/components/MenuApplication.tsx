"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { BoutonDeconnexion } from "@/components/BoutonDeconnexion";
import { estActive, type EntreeMenu } from "@/lib/navigation/menu";
import { textes } from "@/textes/fr";

type Proprietes = { entrees: readonly EntreeMenu[]; email: string | null };

/** En pixels, marge haute d'un iPhone comprise. */
const HAUTEUR_MAXIMALE_BARRE = 120;

/**
 * La barre du haut et son menu ☰.
 *
 * Fermé, le menu ne prend aucune place : il ne reste que la barre. Il se ferme
 * quand on choisit une ligne, quand on touche à côté et avec la touche Échap.
 */
export function MenuApplication(proprietes: Proprietes) {
  const chemin = usePathname();

  // Next remonte la FENÊTRE, et seulement s'il juge le haut du nouvel écran
  // invisible. L'intérieur du faux téléphone gardait donc son défilement : après
  // un petit coup de molette, l'écran suivant s'ouvrait le titre caché.
  useEffect(() => {
    document.getElementById("appareil-ecran")?.scrollTo(0, 0);
    // Sur un vrai téléphone, on ne corrige que ce petit décalage : au-delà, le
    // « retour » du navigateur doit retrouver sa place dans la page.
    if (window.scrollY <= HAUTEUR_MAXIMALE_BARRE) window.scrollTo(0, 0);
  }, [chemin]);

  // Changer d'écran — même avec le bouton « retour » du téléphone — repart
  // d'un menu fermé : la clé remet l'état à zéro.
  return <Barre key={chemin} chemin={chemin} {...proprietes} />;
}

function Barre({ chemin, entrees, email }: Proprietes & { chemin: string }) {
  const [ouvert, setOuvert] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.key !== "Escape") return;
      setOuvert(false);
      bouton.current?.focus();
    }
    document.addEventListener("keydown", surTouche);
    return () => document.removeEventListener("keydown", surTouche);
  }, [ouvert]);

  return (
    <header
      className="barre-application"
      data-test="barre-application"
      // Au clavier, quitter la barre referme le menu : sinon on tabulerait
      // dans l'écran caché derrière le voile.
      onBlur={(evenement) => {
        const suivant = evenement.relatedTarget;
        if (suivant !== null && !evenement.currentTarget.contains(suivant)) setOuvert(false);
      }}
    >
      {ouvert ? (
        <div
          className="fixed inset-0 bg-fond/70"
          aria-hidden="true"
          onClick={() => setOuvert(false)}
          data-test="voile-menu"
        />
      ) : null}

      <div className="relative flex items-center justify-between gap-3 border-b border-secondaire/20 bg-fond px-4 py-1">
        <Link
          href="/accueil"
          className="flex min-h-11 items-center font-titre text-base font-black italic text-accent"
        >
          {textes.application.nom}
        </Link>

        <button
          ref={bouton}
          type="button"
          className="-mr-2 flex size-11 flex-col items-center justify-center gap-[5px] rounded-lg"
          aria-expanded={ouvert}
          aria-controls={ouvert ? "menu-application" : undefined}
          aria-label={ouvert ? textes.menu.fermer : textes.menu.ouvrir}
          onClick={() => setOuvert((etat) => !etat)}
          data-test="bouton-menu"
        >
          <span aria-hidden="true" className="h-0.5 w-6 rounded bg-texte" />
          <span aria-hidden="true" className="h-0.5 w-6 rounded bg-texte" />
          <span aria-hidden="true" className="h-0.5 w-6 rounded bg-texte" />
        </button>
      </div>

      {ouvert ? (
        <nav
          id="menu-application"
          className="menu-deroulant"
          aria-label={textes.menu.titre}
          data-test="menu-application"
        >
          <ul>
            {entrees.map((entree) => {
              const active = estActive(entree, chemin);
              return (
                <li key={entree.cle}>
                  <Link
                    href={entree.href}
                    className={`flex min-h-11 items-center rounded-lg px-3 font-semibold ${
                      active ? "bg-accent text-fond" : "text-texte"
                    }`}
                    aria-current={active ? "page" : undefined}
                    // Choisir la ligne de l'écran où l'on est ne change pas
                    // d'adresse : il faut refermer à la main.
                    onClick={() => setOuvert(false)}
                    data-test={`lien-${entree.cle}`}
                  >
                    {entree.libelle}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-3 border-t border-secondaire/20 px-3 pt-3">
            {email === null ? null : (
              <p className="mb-3 truncate text-sm text-secondaire" data-test="email-personne">
                {email}
              </p>
            )}
            <BoutonDeconnexion />
          </div>
        </nav>
      ) : null}
    </header>
  );
}
