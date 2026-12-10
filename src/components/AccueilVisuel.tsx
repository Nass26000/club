import { textes } from "@/textes/fr";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  ClipboardList,
  Dumbbell,
  Shirt,
  TrendingUp,
  Trophy,
  type Icone,
} from "@/components/Pictos";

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
}: {
  nom: string;
  detail: string;
  href: string;
  action: string;
}) {
  return (
    <section className="hero-club">
      <TerrainDecoratif />
      <div className="hero-contenu">
        <div className="surtitre">
          <span />
          {nom}
        </div>
        <h2>
          {textes.interface.collectif}
          <br />
          <em>{textes.interface.tempsAvance}</em>
        </h2>
        <p>{detail}</p>
        <Link href={href} className="bouton-secondaire">
          {action}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

type Raccourci = { titre: string; detail: string; href: string; icone: Icone };

export function RaccourcisAccueil({
  joueur = false,
  demo = false,
}: {
  joueur?: boolean;
  demo?: boolean;
}) {
  const raccourcis: Raccourci[] = demo
    ? [
        {
          titre: textes.interface.effectif,
          detail: textes.interface.chaqueJoueur,
          href: "/demo/effectif",
          icone: Shirt,
        },
        {
          titre: textes.interface.evolution,
          detail: textes.interface.progressionDetail,
          href: "/demo/evolution",
          icone: TrendingUp,
        },
        {
          titre: textes.interface.quetes,
          detail: textes.interface.objectifJour,
          href: "/demo/quete",
          icone: Trophy,
        },
        {
          titre: textes.interface.evaluations,
          detail: textes.interface.mesuresAvancer,
          href: "/demo/evolution?onglet=evaluations",
          icone: ClipboardList,
        },
      ]
    : joueur
      ? [
          {
            titre: textes.interface.monCalendrier,
            detail: textes.interface.prochainsRendezVous,
            href: "/calendrier",
            icone: CalendarDays,
          },
          {
            titre: textes.interface.evolution,
            detail: textes.interface.mesProgres,
            href: "/evolution",
            icone: TrendingUp,
          },
          {
            titre: textes.interface.mesEntrainements,
            detail: textes.interface.pretEtape,
            href: "/entrainement",
            icone: Dumbbell,
          },
          {
            titre: textes.interface.mesQuetes,
            detail: textes.interface.progresserJour,
            href: "/quete",
            icone: Trophy,
          },
        ]
      : [
          {
            titre: textes.interface.effectif,
            detail: textes.interface.joueursCompositions,
            href: "/effectif",
            icone: Shirt,
          },
          {
            titre: textes.interface.calendrier,
            detail: textes.interface.memeRythme,
            href: "/calendrier",
            icone: CalendarDays,
          },
          {
            titre: textes.interface.entrainements,
            detail: textes.interface.preparerEtape,
            href: "/entrainement",
            icone: Dumbbell,
          },
          {
            titre: textes.interface.evaluations,
            detail: textes.interface.mesurerProgresser,
            href: "/evaluations/tests",
            icone: ClipboardList,
          },
        ];
  return (
    <section aria-label={textes.interface.accesModules}>
      <div className="accueil-section-titre">
        <h2>{textes.interface.clubPortee}</h2>
        <span>{textes.interface.accesRapide}</span>
      </div>
      <div className="raccourcis-grille">
        {raccourcis.map(({ titre, detail, href, icone: Icone }) => (
          <Link className="carte-raccourci" href={href} key={href}>
            <span>
              <Icone className="size-5" aria-hidden="true" />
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
