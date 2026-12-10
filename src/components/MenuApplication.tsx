"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { LogoCercle, LogoClubXI } from "@/components/Icones";
import {
  AjouterClub,
  ChevronRight,
  Ballon,
  CalendarDays,
  ChartColumn,
  ClipboardList,
  Compte,
  Deconnexion,
  House,
  ListOrdered,
  Newspaper,
  Reglages,
  Shield,
  Shirt,
  Shorts,
  TrafficCone,
  TrendingUp,
  Trophy,
  Video,
  type Icone,
} from "@/components/Pictos";
import { dispositionDuCercle, estActive, type EntreeMenu } from "@/lib/navigation/menu";
import { clientNavigateur } from "@/lib/supabase/navigateur";
import { textes } from "@/textes/fr";

type Proprietes = {
  /** Tout le menu (D90) : le cercle XI en porte toutes les entrées. */
  entrees: readonly EntreeMenu[];
  email: string | null;
  /** Où mène la déconnexion : la porte des supporters ou celle du club (D87). */
  deconnexionVers?: string;
  /** L'icône des Shorts en haut à droite (D92). */
  avecShorts?: boolean;
  demonstration?: boolean;
};

const ICONES: Record<string, Icone> = {
  accueil: House,
  actus: Newspaper,
  effectif: Shirt,
  calendrier: CalendarDays,
  classement: ListOrdered,
  entrainement: TrafficCone,
  evaluations: ClipboardList,
  statistiques: ChartColumn,
  evolution: TrendingUp,
  quete: Trophy,
  labo: Video,
  shorts: Shorts,
  parametres: Reglages,
  "creer-club": AjouterClub,
  "supporter-accueil": House,
  "supporter-actus": Newspaper,
  "supporter-resultats": Ballon,
  "supporter-calendrier": CalendarDays,
  "supporter-classement": ListOrdered,
  "supporter-club": Shield,
  "supporter-compte": Compte,
};

/** L'accueil de l'aperçu n'englobe pas les modules placés sous /demo. */
function entreeActive(entree: EntreeMenu, chemin: string, onglet: string | null) {
  return entree.href === "/demo" ? chemin === "/demo" : estActive(entree, chemin, onglet);
}

/**
 * La barre du haut (le logo, et à droite l'icône des Shorts, D92) et le cercle
 * XI, seul menu de l'application (D90). Le ☰ a disparu : tout ce qu'il
 * contenait est dans le cercle ; sa place est prise par les Shorts.
 */
export function MenuApplication({ avecShorts = false, ...proprietes }: Proprietes) {
  const chemin = usePathname();
  const onglet = useSearchParams().get("onglet");
  const ecran = onglet === null ? chemin : `${chemin}?onglet=${onglet}`;
  const active = proprietes.entrees.find((entree) => entreeActive(entree, chemin, onglet));
  const raccourcis = proprietes.entrees.slice(0, 3);

  useEffect(() => {
    document.getElementById("appareil-ecran")?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [ecran]);

  if (chemin.startsWith("/demo") !== (proprietes.demonstration === true)) return null;
  const accueilHref = proprietes.demonstration ? "/demo" : "/accueil";

  return (
    <>
      <aside className="navigation-laterale" aria-label={textes.interface.navigationPrincipale}>
        <Link
          href={accueilHref}
          className="marque-laterale"
          aria-label={textes.application.nom}
        >
          <LogoClubXI />
        </Link>
        <p className="navigation-legende">
          {proprietes.demonstration
            ? textes.interface.decouvrirClub
            : textes.interface.votreEspaceClub}
        </p>
        <nav aria-label={textes.interface.modules}>
          {proprietes.entrees.map((entree) => {
            const Dessin = ICONES[entree.cle] ?? House;
            const selectionnee = entreeActive(entree, chemin, onglet);
            return (
              <Link
                key={entree.cle}
                href={entree.href}
                className="navigation-lien"
                aria-current={selectionnee ? "page" : undefined}
              >
                <Dessin
                  className="size-5"
                  weight={selectionnee ? "fill" : "regular"}
                  aria-hidden="true"
                />
                <span>{entree.libelle}</span>
                {selectionnee ? <span className="navigation-point" /> : null}
              </Link>
            );
          })}
        </nav>
        <div className="profil-lateral">
          <span className="avatar-compte" aria-hidden="true">
            {(proprietes.email?.[0] ?? "C").toUpperCase()}
          </span>
          <div className="min-w-0">
            <p>{textes.interface.monEspace}</p>
            <p className="truncate text-xs text-secondaire">
              {proprietes.email ?? textes.application.nom}
            </p>
          </div>
          <Compte className="size-5 shrink-0 text-secondaire" aria-hidden="true" />
        </div>
      </aside>
      <header className="barre-application" data-test="barre-application">
        <div className="barre-interieure relative flex items-center gap-3 px-4 py-1.5">
          <Link
            href={accueilHref}
            className="logo-barre flex min-h-11 items-center"
            aria-label={textes.application.nom}
            data-test="logo"
          >
            <LogoClubXI />
          </Link>
          <div className="chemin-application">
            <span>{textes.interface.espaceClub}</span>
            <ChevronRight className="size-3" aria-hidden="true" />
            <span>{active?.libelle ?? textes.application.nom}</span>
          </div>
          <span className="statut-application">
            <span />
            {textes.interface.clubConnecte}
          </span>
          {avecShorts ? (
            <Link
              href="/shorts"
              className="icone-shorts absolute top-1/2 right-3 -translate-y-1/2"
              aria-label={textes.menu.iconeShorts}
              aria-current={chemin === "/shorts" ? "page" : undefined}
              data-test="icone-shorts"
            >
              <Shorts className="size-5" weight="fill" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </header>
      <nav className="dock-mobile" aria-label={textes.interface.accesRapide}>
        {raccourcis.map((entree) => {
          const Dessin = ICONES[entree.cle] ?? House;
          const selectionnee = entreeActive(entree, chemin, onglet);
          return (
            <Link
              key={entree.cle}
              href={entree.href}
              aria-current={selectionnee ? "page" : undefined}
            >
              <Dessin
                className="size-5"
                weight={selectionnee ? "fill" : "regular"}
                aria-hidden="true"
              />
              <span>{entree.libelle}</span>
            </Link>
          );
        })}
        <span className="dock-emplacement" aria-hidden="true" />
      </nav>
      {/* `key` : changer d'écran referme le menu. */}
      <MenuCercle key={`cercle-${ecran}`} chemin={chemin} onglet={onglet} {...proprietes} />
    </>
  );
}

/**
 * La place où le disque doit tenir, en rem : le plus petit côté de l'écran (ou
 * du faux téléphone), moins une marge — et, en hauteur, la barre du haut.
 */
function placeDisponible(): number {
  const ecran = document.getElementById("appareil-ecran");
  const largeur = ecran?.clientWidth ?? window.innerWidth;
  const hauteur = ecran?.clientHeight ?? window.innerHeight;
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return Math.min(largeur / rem - 1, hauteur / rem - 7);
}

/**
 * Le cercle XI (D81, D90). Au repos, seul le petit cercle est visible, en bas
 * au centre. Un toucher ouvre un disque de verre qui sort du cercle :
 *   · 6 entrées au plus : elles s'ouvrent en ARC au-dessus du XI ;
 *   · au-delà : le disque monte au milieu de l'écran et les entrées en font
 *     tout le TOUR, le disque grandissant avec leur nombre.
 * La dernière tuile déconnecte ; l'e-mail du compte est écrit sous le disque.
 * Un toucher à côté, Échap ou un changement d'écran le referme.
 */
function MenuCercle({
  chemin,
  onglet,
  entrees,
  email,
  deconnexionVers = "/connexion",
  demonstration = false,
}: Proprietes & { chemin: string; onglet: string | null }) {
  const router = useRouter();
  // « fermeture » : le disque rentre dans le XI (200 ms), puis disparaît.
  const [etat, setEtat] = useState<"ferme" | "ouvert" | "fermeture">("ferme");
  const ouvert = etat === "ouvert";
  const [place, setPlace] = useState(24);
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  const premiereTuile = useRef<HTMLAnchorElement>(null);

  function fermer(rendreLaMain = false) {
    setEtat((avant) => (avant === "ouvert" ? "fermeture" : avant));
    if (rendreLaMain) bouton.current?.focus();
  }

  useEffect(() => {
    if (etat !== "fermeture") return;
    const minuterie = window.setTimeout(() => setEtat("ferme"), 200);
    return () => window.clearTimeout(minuterie);
  }, [etat]);

  useEffect(() => {
    if (!ouvert) return;
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.key !== "Escape") return;
      fermer(true);
    }
    document.addEventListener("keydown", surTouche);
    premiereTuile.current?.focus({ preventScroll: true });
    return () => document.removeEventListener("keydown", surTouche);
  }, [ouvert]);

  async function seDeconnecter() {
    setDeconnexionEnCours(true);
    if (demonstration) {
      router.push("/connexion");
      return;
    }
    try {
      await clientNavigateur().auth.signOut();
    } catch {
      // Déjà déconnecté, ou pas de réseau : on repart vers la porte de toute façon.
    }
    router.replace(deconnexionVers);
    router.refresh();
  }

  if (entrees.length === 0) return null;
  // Les entrées du menu, puis « Se déconnecter ».
  const nombre = entrees.length + 1;
  const disposition = dispositionDuCercle(nombre, place);
  const diametre = disposition.diametre * disposition.echelle;
  const style = {
    "--diametre-disque": `${diametre}rem`,
    "--echelle-tuile": disposition.echelle,
  } as CSSProperties;

  function tuile(index: number): CSSProperties {
    const { x, y } = disposition.positions[index] ?? { x: 0, y: 0 };
    return {
      "--x": `${x}rem`,
      "--y": `${y}rem`,
      "--rang": index,
    } as CSSProperties;
  }

  return (
    <>
      {ouvert ? (
        <div
          className="voile-raccourcis"
          aria-hidden="true"
          onClick={() => fermer()}
          data-test="voile-raccourcis"
        />
      ) : null}
      {etat === "ferme" ? null : (
        <div
          className="menu-cercle"
          data-mode={disposition.mode}
          data-etat={etat}
          // Le focus clavier qui sort du menu le referme (Tab après la dernière
          // tuile), comme l'ancien ☰ : il ne se perd pas derrière le voile.
          onBlur={(evenement) => {
            const suivant = evenement.relatedTarget;
            if (suivant === null || suivant === bouton.current) return;
            if (!evenement.currentTarget.contains(suivant)) fermer();
          }}
          style={style}
          data-test="menu-cercle"
        >
          <div className="menu-cercle-centre">
            <div className="menu-cercle-disque" aria-hidden="true" />
            <nav
              id="menu-application"
              aria-label={textes.menu.titre}
              data-test="menu-application"
            >
              <ul>
                {entrees.map((entree, index) => {
                  const Dessin = ICONES[entree.cle] ?? House;
                  const active = entreeActive(entree, chemin, onglet);
                  return (
                    <li key={entree.cle} className="menu-cercle-place" style={tuile(index)}>
                      <Link
                        ref={index === 0 ? premiereTuile : undefined}
                        href={entree.href}
                        className="tuile-menu"
                        aria-current={active ? "page" : undefined}
                        onClick={() => fermer()}
                        data-test={`lien-${entree.cle}`}
                      >
                        <span className="tuile-icone">
                          <Dessin className="size-7" weight="fill" aria-hidden="true" />
                        </span>
                        <span className="tuile-libelle">{entree.libelle}</span>
                      </Link>
                    </li>
                  );
                })}
                <li className="menu-cercle-place" style={tuile(entrees.length)}>
                  <button
                    type="button"
                    className="tuile-menu tuile-deconnexion"
                    onClick={() => void seDeconnecter()}
                    disabled={deconnexionEnCours}
                    data-test="deconnexion"
                  >
                    <span className="tuile-icone">
                      <Deconnexion className="size-7" weight="fill" aria-hidden="true" />
                    </span>
                    <span className="tuile-libelle">
                      {deconnexionEnCours
                        ? textes.connexion.enCours
                        : demonstration
                          ? textes.interface.quitterApercu
                          : textes.menu.deconnexion}
                    </span>
                  </button>
                </li>
              </ul>
            </nav>
            {disposition.mode === "cercle" ? (
              <button
                type="button"
                className="bouton-xi bouton-xi-centre"
                aria-label={textes.menu.fermer}
                onClick={() => fermer(true)}
                data-test="fermer-menu"
              >
                <LogoCercle />
              </button>
            ) : null}
          </div>
          {email === null ? null : (
            <p className="menu-cercle-email" data-test="email-personne">
              {email}
            </p>
          )}
        </div>
      )}
      <div
        className="cercle-raccourcis"
        data-ouvert={ouvert ? "oui" : "non"}
        data-mode={disposition.mode}
      >
        <button
          ref={bouton}
          type="button"
          // Disque au milieu : ce XI-ci s'efface, il sort aussi de l'ordre du clavier.
          tabIndex={ouvert && disposition.mode === "cercle" ? -1 : undefined}
          className="bouton-xi"
          aria-expanded={ouvert}
          aria-controls={ouvert ? "menu-application" : undefined}
          aria-label={ouvert ? textes.menu.fermer : textes.menu.ouvrir}
          onClick={() => {
            if (ouvert) {
              fermer();
              return;
            }
            setPlace(placeDisponible());
            setEtat("ouvert");
          }}
          data-test="bouton-xi"
        >
          <LogoCercle />
        </button>
      </div>
    </>
  );
}
