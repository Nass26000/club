"use client";

import {
  CalendarDays,
  ChartColumn,
  House,
  ListOrdered,
  Newspaper,
  Shield,
  Shirt,
  TrafficCone,
  TrendingUp,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { BoutonDeconnexion } from "@/components/BoutonDeconnexion";
import { LogoCercle, LogoClubXI } from "@/components/Icones";
import { estActive, type EntreeMenu, positionDansLArc } from "@/lib/navigation/menu";
import { textes } from "@/textes/fr";

type Proprietes = {
  entrees: readonly EntreeMenu[];
  /** Les raccourcis du cercle XI (D81) ; vide : pas de cercle. */
  raccourcis: readonly EntreeMenu[];
  email: string | null;
  /** Où mène la déconnexion : la porte des supporters ou celle du club (D87). */
  deconnexionVers?: string;
};

const ICONES: Record<string, LucideIcon> = {
  accueil: House,
  calendrier: CalendarDays,
  entrainement: TrafficCone,
  effectif: Shirt,
  statistiques: ChartColumn,
  evolution: TrendingUp,
  quete: Trophy,
  // L'interface du supporter (D87).
  "supporter-accueil": House,
  "supporter-actus": Newspaper,
  "supporter-calendrier": CalendarDays,
  "supporter-classement": ListOrdered,
  "supporter-club": Shield,
};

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
  // Les onglets de l'espace supporter ne changent que l'adresse après le `?`
  // (D87) : ils comptent comme un changement d'écran.
  const onglet = useSearchParams().get("onglet");
  const ecran = onglet === null ? chemin : `${chemin}?onglet=${onglet}`;

  // Next remonte la FENÊTRE, et seulement s'il juge le haut du nouvel écran
  // invisible. L'intérieur du faux téléphone gardait donc son défilement : après
  // un petit coup de molette, l'écran suivant s'ouvrait le titre caché.
  useEffect(() => {
    document.getElementById("appareil-ecran")?.scrollTo(0, 0);
    // Sur un vrai téléphone, on ne corrige que ce petit décalage : au-delà, le
    // « retour » du navigateur doit retrouver sa place dans la page.
    if (window.scrollY <= HAUTEUR_MAXIMALE_BARRE) window.scrollTo(0, 0);
  }, [ecran]);

  // Changer d'écran — même avec le bouton « retour » du téléphone — repart
  // d'un menu fermé : la clé remet l'état à zéro.
  return (
    <>
      <Barre key={ecran} chemin={chemin} onglet={onglet} {...proprietes} />
      <CercleRaccourcis
        key={`cercle-${ecran}`}
        chemin={chemin}
        onglet={onglet}
        raccourcis={proprietes.raccourcis}
      />
    </>
  );
}

/**
 * Le cercle XI, en bas au centre (D81, remplace la barre du bas de D77). Au
 * repos, seul le petit cercle est visible : il ne cache rien. Un toucher
 * déploie les raccourcis en arc AUTOUR du cercle ; chacun mène au même écran
 * que l'ancienne barre. Un toucher à côté, Échap ou un changement d'écran le
 * referme.
 */
function CercleRaccourcis({
  chemin,
  onglet,
  raccourcis,
}: {
  chemin: string;
  onglet: string | null;
  raccourcis: readonly EntreeMenu[];
}) {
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

  if (raccourcis.length === 0) return null;
  return (
    <>
      {ouvert ? (
        <div
          className="voile-raccourcis"
          aria-hidden="true"
          onClick={() => setOuvert(false)}
          data-test="voile-raccourcis"
        />
      ) : null}
      <div className="cercle-raccourcis" data-ouvert={ouvert ? "oui" : "non"}>
        {ouvert ? (
          <nav
            id="raccourcis-application"
            aria-label={textes.menu.raccourcis}
            data-test="raccourcis"
          >
            <ul>
              {raccourcis.map((entree, index) => {
                const Icone = ICONES[entree.cle] ?? House;
                const active = estActive(entree, chemin, onglet);
                const { x, y } = positionDansLArc(index, raccourcis.length);
                return (
                  <li
                    key={entree.cle}
                    className="raccourci-arc"
                    style={{ transform: `translate(calc(${x}rem - 50%), calc(${y}rem - 50%))` }}
                  >
                    <Link
                      href={entree.href}
                      className="raccourci"
                      aria-current={active ? "page" : undefined}
                      // Toucher le raccourci de l'écran où l'on est ne change pas
                      // d'adresse : on referme à la main.
                      onClick={() => setOuvert(false)}
                      data-test={`raccourci-${entree.cle}`}
                    >
                      <span className="raccourci-icone">
                        <Icone className="size-6" strokeWidth={1.8} aria-hidden="true" />
                      </span>
                      <span className="raccourci-libelle">{entree.libelle}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}
        <button
          ref={bouton}
          type="button"
          className="bouton-xi"
          aria-expanded={ouvert}
          aria-controls={ouvert ? "raccourcis-application" : undefined}
          aria-label={ouvert ? textes.menu.fermerRaccourcis : textes.menu.ouvrirRaccourcis}
          onClick={() => setOuvert((etat) => !etat)}
          data-test="bouton-xi"
        >
          <LogoCercle />
        </button>
      </div>
    </>
  );
}

function Barre({
  chemin,
  onglet,
  entrees,
  email,
  deconnexionVers,
}: Omit<Proprietes, "raccourcis"> & { chemin: string; onglet: string | null }) {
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

      <div className="relative flex items-center justify-between gap-3 px-4 py-1.5">
        <Link
          href="/accueil"
          className="logo-barre flex min-h-11 items-center"
          aria-label={textes.application.nom}
          data-test="logo"
        >
          <LogoClubXI />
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
              const active = estActive(entree, chemin, onglet);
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
            <BoutonDeconnexion destination={deconnexionVers} />
          </div>
        </nav>
      ) : null}
    </header>
  );
}
