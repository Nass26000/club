import { BulleInfo } from "@/components/BulleInfo";
import { textes } from "@/textes/fr";
import type { IdIndicateur } from "@/textes/indicateurs";

/**
 * Le ⓘ d'un indicateur (D106) : `<KpiInfo id="stats.points" />`, posé juste
 * après le nom ou le chiffre qu'il explique (titre, en-tête de colonne, carte).
 *
 * Le nom et l'explication viennent de `textes.indicateurs.entrees[id]` : un
 * concept = un identifiant, le même texte partout où l'indicateur paraît.
 * L'identifiant est typé : une faute de frappe ne compile pas.
 *
 * Utilisable dans un composant serveur comme client (pas d'état ici : c'est
 * `BulleInfo` qui s'ouvre et se ferme). Repères pour les parcours : le bouton
 * porte `data-test="kpi-info"` et `data-repere="<id>"`, la bulle
 * `data-test="kpi-info-bulle"`.
 */
export function KpiInfo({
  id,
  className,
}: {
  id: IdIndicateur;
  className?: string | undefined;
}) {
  const { nom, texte } = textes.indicateurs.entrees[id];
  return (
    <BulleInfo titre={nom} test="kpi-info" repere={id} className={className}>
      {texte}
    </BulleInfo>
  );
}
