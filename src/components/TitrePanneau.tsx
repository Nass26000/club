import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Le titre d'un panneau, une icône verte devant (D77), comme « Votre groupe
 * aujourd'hui » sur la maquette. L'icône est décorative : le texte du titre,
 * seul, reste ce que lisent les lecteurs d'écran et les parcours.
 */
export function TitrePanneau({
  icone: Icone,
  children,
  className = "",
  id,
  test,
}: {
  icone: LucideIcon;
  children: ReactNode;
  className?: string;
  id?: string;
  test?: string;
}) {
  return (
    <h2 id={id} className={`titre-panneau ${className}`} data-test={test}>
      <Icone className="icone-titre" aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </h2>
  );
}
