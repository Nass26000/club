import type { Icone } from "@/components/Pictos";
import type { ReactNode } from "react";

/**
 * Le titre d'un panneau, une icône verte devant (D77), comme « Votre groupe
 * aujourd'hui » sur la maquette. Depuis D90, l'icône est pleine, dans une petite
 * tuile arrondie teintée de vert, comme les lignes des Réglages d'un iPhone.
 * Elle est décorative : le texte du titre, seul, reste ce que lisent les
 * lecteurs d'écran et les parcours.
 */
export function TitrePanneau({
  icone: Icone,
  children,
  className = "",
  id,
  test,
}: {
  icone: Icone;
  children: ReactNode;
  className?: string;
  id?: string;
  test?: string;
}) {
  return (
    <h2 id={id} className={`titre-panneau ${className}`} data-test={test}>
      <span className="tuile-titre" aria-hidden="true">
        <Icone className="size-5" weight="fill" />
      </span>
      <span className="min-w-0">{children}</span>
    </h2>
  );
}
