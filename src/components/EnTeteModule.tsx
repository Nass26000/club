import { OngletVisible } from "@/components/OngletVisible";
import { ChevronRight, type Icone } from "@/components/Pictos";
import Link from "next/link";

import { textes } from "@/textes/fr";

export type Onglet = {
  libelle: string;
  href: string;
  /** L'onglet de l'écran qu'on regarde : il est mis en avant, et n'est pas un lien. */
  actif?: boolean;
  /** Une icône devant le libellé (D77), facultative. */
  icone?: Icone;
};

/**
 * L'en-tête commun à tous les écrans (règle de mise en page du 27 nov. 2026).
 *
 * Trois choses, toujours au même endroit : d'où l'on vient, dans quel module on
 * est, et les sous-onglets de ce module. C'est ce qui manquait le plus à
 * l'application : chaque écran était une colonne de panneaux sans repère, et on
 * ne savait jamais ce qu'il y avait à côté.
 *
 * Les sous-onglets défilent horizontalement (`RangeeOnglets`).
 */
export function EnTeteModule({
  module,
  sousTitre,
  retour,
  onglets = [],
}: {
  /** Le nom du module, en gros : « Effectif », « Statistiques du club »… */
  module: string;
  sousTitre?: string;
  /** Le lien de retour, en petit au-dessus du titre. */
  retour?: { libelle: string; href: string };
  onglets?: readonly Onglet[];
}) {
  return (
    <header className="entete-module mb-6">
      {/* Le fil d'Ariane : « Accueil › Entraînement » (D77). */}
      <p className="flex min-w-0 items-center gap-1.5 text-sm">
        <Link
          href={retour?.href ?? "/accueil"}
          className="lien-fil -my-2.5 inline-block shrink-0 py-2.5 text-texte/75 underline-offset-4 hover:underline"
          data-test="retour"
        >
          {retour?.libelle ?? textes.accueil.titre}
        </Link>
        <ChevronRight className="size-4 shrink-0 text-texte/50" aria-hidden="true" />
        <span className="truncate font-medium text-texte">{module}</span>
      </p>

      <h1 className="titre-ecran mt-2 text-accent" data-test="titre-module">
        {module}
      </h1>

      {sousTitre === undefined ? null : (
        <p className="mt-1 text-sm text-texte/80">{sousTitre}</p>
      )}

      {onglets.length === 0 ? null : (
        <RangeeOnglets
          marge="mt-4"
          onglets={onglets}
          tests={{ rangee: "onglets-module", actif: "onglet-actif", lien: "onglet" }}
        />
      )}
    </header>
  );
}

/**
 * Une rangée d'onglets. Elle défile horizontalement sur un téléphone plutôt que
 * de passer à la ligne : la rangée reste une rangée, comme sur la capture.
 */
export function RangeeOnglets({
  onglets,
  marge,
  tests,
}: {
  onglets: readonly Onglet[];
  marge: string;
  /** Les `data-test` de la rangée, de l'onglet actif et des autres onglets. */
  tests: { rangee: string; actif: string; lien: string };
}) {
  return (
    <nav
      className={`onglets-segmentes -mx-4 ${marge} flex gap-2 overflow-x-auto px-4 pb-1`}
      aria-label={textes.interface.sections}
      data-test={tests.rangee}
    >
      {onglets.map((onglet) => {
        const Icone = onglet.icone;
        const contenu = (
          <>
            {/* L'onglet choisi prend l'icône pleine, comme la barre d'onglets d'un iPhone. */}
            {Icone === undefined ? null : (
              <Icone
                className="size-4"
                weight={onglet.actif === true ? "fill" : undefined}
                aria-hidden="true"
              />
            )}
            {onglet.libelle}
          </>
        );
        return onglet.actif === true ? (
          <span
            key={onglet.href}
            className="onglet-module onglet-module-actif shrink-0 px-3.5"
            data-test={tests.actif}
            aria-current="page"
          >
            {contenu}
          </span>
        ) : (
          <Link
            key={onglet.href}
            href={onglet.href}
            className="onglet-module shrink-0 px-3.5"
            data-test={tests.lien}
          >
            {contenu}
          </Link>
        );
      })}
      <OngletVisible cle={onglets.find((onglet) => onglet.actif === true)?.href ?? ""} />
    </nav>
  );
}

/** Le cadre de page commun : largeur de téléphone, marges, place pour le pouce. */
export function CadreEcran({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">{children}</main>;
}
