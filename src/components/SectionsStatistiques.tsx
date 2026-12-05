import { CalendarDays, ChartColumn, ListOrdered } from "@/components/Pictos";
import { RangeeOnglets } from "@/components/EnTeteModule";
import { textes } from "@/textes/fr";

export type SectionStatistiques = "statistiques" | "calendrier" | "classement";

/**
 * Le module « Statistiques du club » range trois écrans (D98, Nassim, 5 déc.
 * 2026) : ses statistiques, le calendrier et le classement de la poule. Cette
 * rangée passe de l'un à l'autre ; elle s'affiche pour le staff, dont le menu
 * n'a plus d'entrées Calendrier et Classement. Le joueur garde les siennes.
 */
export function SectionsStatistiques({ actif }: { actif: SectionStatistiques }) {
  const sections = [
    { cle: "statistiques", libelle: textes.menu.statistiques, href: "/statistiques", icone: ChartColumn },
    { cle: "calendrier", libelle: textes.menu.calendrier, href: "/calendrier", icone: CalendarDays },
    { cle: "classement", libelle: textes.menu.classement, href: "/classement", icone: ListOrdered },
  ] as const;
  return (
    <RangeeOnglets
      marge="mb-4"
      onglets={sections.map((section) => ({
        libelle: section.libelle,
        href: section.href,
        icone: section.icone,
        actif: section.cle === actif,
      }))}
      tests={{ rangee: "sections-statistiques", actif: "section-active", lien: "section" }}
    />
  );
}

/** Le staff voit la rangée ; le joueur, qui a ses propres entrées de menu, non. */
export function avecSectionsStatistiques(role: string | undefined): boolean {
  return role !== undefined && role !== "joueur";
}
