import type { Icone } from "@/components/Pictos";
import type { ReactNode } from "react";

/**
 * Le titre d'un panneau, précédé de sa tuile d'icône en verre teinté (D113),
 * comme les lignes des Réglages d'un iPhone. `teinte` : verte d'office ; violette
 * pour les matchs et les vidéos, turquoise pour les données et la sécurité.
 * Elle est décorative : le texte du titre, seul, reste ce que lisent les
 * lecteurs d'écran et les parcours.
 */
export function TitrePanneau({
  icone: Icone,
  children,
  className = "",
  id,
  test,
  teinte = "verte",
}: {
  icone: Icone;
  children: ReactNode;
  className?: string;
  id?: string;
  test?: string;
  teinte?: "verte" | "violette" | "turquoise";
}) {
  return (
    <h2 id={id} className={`titre-panneau ${className}`} data-test={test}>
      <span className={`tuile-titre ${teinte === "verte" ? "" : `tuile-${teinte}`}`} aria-hidden="true">
        <Icone className="size-5" weight="fill" />
      </span>
      <span className="min-w-0">{children}</span>
    </h2>
  );
}
