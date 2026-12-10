import { RangeeOnglets } from "@/components/EnTeteModule";
import { iconeDuModule } from "@/components/IconeModule";
import { lireAcces, moduleOuvertPour } from "@/lib/modules/acces";
import { MODULES, moduleParId, type DefinitionModule } from "@/lib/modules/registre";
import { textes } from "@/textes/fr";

export type SectionStatistiques = "statistiques" | "calendrier" | "classement";

/** L'adresse et le nom de chaque écran de la rangée (le dessin vient du registre). */
const ECRANS: Record<SectionStatistiques, { libelle: string; href: string }> = {
  statistiques: { libelle: textes.menu.statistiques, href: "/statistiques" },
  calendrier: { libelle: textes.menu.calendrier, href: "/calendrier" },
  classement: { libelle: textes.menu.classement, href: "/classement" },
};

function estSection(id: string): id is SectionStatistiques {
  return id in ECRANS;
}

/**
 * Le module « Statistiques du club » range trois écrans (D98, Nassim, 5 déc.
 * 2026) : ses statistiques, le calendrier et le classement de la poule. Cette
 * rangée passe de l'un à l'autre ; elle s'affiche pour le staff, dont le menu
 * n'a pas d'entrées Calendrier et Classement. Le joueur garde les siennes.
 *
 * Les écrans viennent du registre (`rangeeStatistiques`), moins ceux que le
 * responsable a fermés au staff (D103). Si Statistiques lui-même est fermé,
 * la rangée disparaît : Calendrier et Classement reprennent alors leurs
 * propres entrées dans le menu du cercle XI (`entreesDuMenu`).
 *
 * Composant serveur : il relit l'accès de la requête (`lireAcces`, en cache).
 */
export async function SectionsStatistiques({ actif }: { actif: SectionStatistiques }) {
  const acces = await lireAcces().catch(() => null);
  if (acces !== null && (acces.qui === "joueur" || acces.qui === "supporter")) return null;
  // Base muette ou personne inconnue : la rangée d'avant, entière.
  const ouvert = (definition: DefinitionModule) =>
    acces === null || moduleOuvertPour(acces, definition);
  const statistiques = moduleParId("statistiques");
  if (statistiques === null || !ouvert(statistiques)) return null;

  const sections = MODULES.filter(
    (definition) =>
      definition.rangeeStatistiques === true && estSection(definition.id) && ouvert(definition)
  );
  if (sections.length < 2) return null;
  return (
    <RangeeOnglets
      marge="mb-4"
      onglets={sections.map((definition) => {
        const ecran = ECRANS[definition.id as SectionStatistiques];
        return {
          libelle: ecran.libelle,
          href: ecran.href,
          icone: iconeDuModule(definition.icone),
          actif: definition.id === actif,
        };
      })}
      tests={{ rangee: "sections-statistiques", actif: "section-active", lien: "section" }}
    />
  );
}

/** Le staff voit la rangée ; le joueur, qui a ses propres entrées de menu, non. */
export function avecSectionsStatistiques(role: string | undefined): boolean {
  return role !== undefined && role !== "joueur";
}
