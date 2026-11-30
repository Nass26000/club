import type { ReactNode } from "react";

/**
 * Un champ de formulaire : son étiquette (reliée par `htmlFor`, ce que lisent
 * les lecteurs d'écran et les parcours `getByLabel`), puis le contrôle lui-même,
 * puis une aide ou une erreur facultative. Défini au niveau du module : un
 * composant recréé à chaque rendu ferait perdre le focus pendant la frappe.
 */
export function Champ({
  id,
  libelle,
  className,
  aide,
  children,
}: {
  id: string;
  libelle: ReactNode;
  className?: string | undefined;
  aide?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label className="etiquette" htmlFor={id}>
        {libelle}
      </label>
      {children}
      {aide}
    </div>
  );
}
