import Link from "next/link";

import { textes } from "@/textes/fr";

export type Onglet = {
  libelle: string;
  href: string;
  /** L'onglet de l'écran qu'on regarde : il est mis en avant, et n'est pas un lien. */
  actif?: boolean;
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
    <header className="mb-6">
      <Link
        href={retour?.href ?? "/accueil"}
        className="text-sm text-secondaire underline"
        data-test="retour"
      >
        {retour?.libelle ?? textes.accueil.titre}
      </Link>

      <h1 className="titre-ecran mt-2 text-accent" data-test="titre-module">
        {module}
      </h1>

      {sousTitre === undefined ? null : (
        <p className="mt-1 text-sm text-secondaire">{sousTitre}</p>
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
      className={`-mx-4 ${marge} flex gap-2 overflow-x-auto px-4 pb-1`}
      data-test={tests.rangee}
    >
      {onglets.map((onglet) =>
        onglet.actif === true ? (
          <span
            key={onglet.href}
            className="shrink-0 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-fond"
            data-test={tests.actif}
            aria-current="page"
          >
            {onglet.libelle}
          </span>
        ) : (
          <Link
            key={onglet.href}
            href={onglet.href}
            className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-secondaire"
            data-test={tests.lien}
          >
            {onglet.libelle}
          </Link>
        )
      )}
    </nav>
  );
}

/** Le cadre de page commun : largeur de téléphone, marges, place pour le pouce. */
export function CadreEcran({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">{children}</main>;
}
