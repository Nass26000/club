import type { ReactNode } from "react";

import { KpiInfo } from "@/components/KpiInfo";
import type { IdIndicateur } from "@/textes/indicateurs";

/** Une tuile de mesure de la course (D131) : icône, titre, bulle ⓘ, valeur en vert. */
export function TuileCourse({
  icone,
  titre,
  kpi,
  children,
}: {
  icone: ReactNode;
  titre: string;
  kpi: IdIndicateur;
  children: ReactNode;
}) {
  return (
    <div className="course-tuile">
      <p className="course-tuile-titre">
        {icone}
        <span className="min-w-0 flex-1 truncate">{titre}</span>
        <KpiInfo id={kpi} />
      </p>
      <p className="course-tuile-valeur">{children}</p>
    </div>
  );
}
