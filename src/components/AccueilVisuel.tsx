import type React from "react";
import { textes } from "@/textes/fr";
import Link from "next/link";
import { ArrowUpRight } from "@/components/Pictos";
import { IconeModule } from "@/components/IconeModule";
import {
  moduleOuvert,
  moduleParId,
  type Admin,
  type Colonne,
  type Fermes,
  type IdModule,
} from "@/lib/modules/registre";

/** Illustration décorative, sans valeur tactique ni donnée simulée. */
export function TerrainDecoratif() {
  return (
    <div className="hero-terrain" aria-hidden="true">
      <svg viewBox="0 0 300 440" fill="none">
        <rect x="20" y="20" width="260" height="400" rx="3" stroke="currentColor" />
        <path
          d="M20 220h260M90 20v65h120V20M90 420v-65h120v65M115 20v25h70V20M115 420v-25h70v25"
          stroke="currentColor"
        />
        <circle cx="150" cy="220" r="47" stroke="currentColor" />
        <circle cx="150" cy="220" r="3" fill="currentColor" />
        <circle cx="150" cy="65" r="2" fill="currentColor" />
        <circle cx="150" cy="375" r="2" fill="currentColor" />
        <path d="M110 85a47 47 0 0 0 80 0M110 355a47 47 0 0 1 80 0" stroke="currentColor" />
        {[
          [65, 130],
          [150, 145],
          [235, 130],
          [95, 235],
          [205, 235],
          [65, 320],
          [150, 310],
          [235, 320],
        ].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="12" fill="currentColor" fillOpacity="0.16" />
            <circle cx={x} cy={y} r="4" fill="currentColor" />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function HeroClub({
  nom,
  detail,
  href,
  action,
  logo,
}: {
  nom: string;
  detail: string;
  /** Le logo du club (D110), à la place du point vert ; absent sans logo. */
  logo?: React.ReactNode;
  /** Le bouton du héros ; absent si son module est fermé (D103). */
  href?: string | undefined;
  action?: string | undefined;
}) {
  return (
    <section className="hero-club">
      <TerrainDecoratif />
      <div className="hero-contenu">
        <div className="surtitre">
          {logo ?? <span />}
          {nom}
        </div>
        <h2>
          {textes.interface.collectif}
          <br />
          <em>{textes.interface.tempsAvance}</em>
        </h2>
        <p>{detail}</p>
        {href === undefined || action === undefined ? null : (
          <Link href={href} className="bouton-secondaire">
            {action}
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>
    </section>
  );
}

/**
 * Un raccourci de l'accueil : un module du registre (son dessin, et s'il est
 * ouvert), avec un titre et une phrase propres à l'accueil.
 */
type Raccourci = { module: IdModule; titre: string; detail: string; href: string };

/** Les raccourcis de chaque accueil, dans l'ordre affiché. */
const RACCOURCIS: Record<"staff" | "joueur", readonly Raccourci[]> = {
  staff: [
    {
      module: "effectif",
      titre: textes.interface.effectif,
      detail: textes.interface.joueursCompositions,
      href: "/effectif",
    },
    {
      module: "calendrier",
      titre: textes.interface.calendrier,
      detail: textes.interface.memeRythme,
      href: "/calendrier",
    },
    {
      module: "entrainement",
      titre: textes.interface.entrainements,
      detail: textes.interface.preparerEtape,
      href: "/entrainement",
    },
    {
      module: "evaluations",
      titre: textes.interface.evaluations,
      detail: textes.interface.mesurerProgresser,
      href: "/evaluations/tests",
    },
  ],
  joueur: [
    {
      module: "calendrier",
      titre: textes.interface.monCalendrier,
      detail: textes.interface.prochainsRendezVous,
      href: "/calendrier",
    },
    {
      module: "evolution",
      titre: textes.interface.evolution,
      detail: textes.interface.mesProgres,
      href: "/evolution",
    },
    {
      module: "entrainement",
      titre: textes.interface.mesEntrainements,
      detail: textes.interface.pretEtape,
      href: "/entrainement",
    },
    {
      module: "quete",
      titre: textes.interface.mesQuetes,
      detail: textes.interface.progresserJour,
      href: "/quete",
    },
    {
      module: "sante",
      titre: textes.interface.maSante,
      detail: textes.interface.santeDetail,
      href: "/sante",
    },
  ],
};

/**
 * Les raccourcis de l'accueil (staff ou joueur), moins les
 * modules fermés dans Autorisations pour `qui` (D103). Sans `qui` (un
 * appel d'avant le registre), rien n'est retiré.
 */
export function RaccourcisAccueil({
  joueur = false,
  qui = null,
  fermes,
}: {
  joueur?: boolean;
  /** La colonne de la personne (`"admin"` pour le responsable). */
  qui?: Colonne | Admin | null;
  fermes?: Fermes | undefined;
}) {
  const raccourcis = RACCOURCIS[joueur ? "joueur" : "staff"].flatMap(
    (raccourci) => {
      const definition = moduleParId(raccourci.module);
      if (definition === null) return [];
      if (qui !== null && !moduleOuvert(definition, qui, fermes)) return [];
      return [{ ...raccourci, icone: definition.icone }];
    }
  );
  if (raccourcis.length === 0) return null;
  return (
    <section aria-label={textes.interface.accesModules}>
      <div className="accueil-section-titre">
        <h2>{textes.interface.clubPortee}</h2>
        <span>{textes.interface.accesRapide}</span>
      </div>
      <div className="raccourcis-grille">
        {raccourcis.map(({ titre, detail, href, icone, module }) => (
          <Link
            className="carte-raccourci"
            href={href}
            key={href}
            data-test={`raccourci-${module}`}
          >
            <span>
              <IconeModule cle={icone} className="size-5" aria-hidden="true" />
            </span>
            <div>
              <strong>{titre}</strong>
              <p>{detail}</p>
            </div>
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
