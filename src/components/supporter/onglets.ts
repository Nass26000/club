/**
 * Les onglets de l'espace supporter d'un club (D86 à D88), tirés du registre
 * des modules (D103) : Accueil, Actus, Matchs (Résultats et Calendrier
 * fusionnés le 10 déc. 2026), Classement, Club.
 *
 * Calcul pur (aucun appel à la base) : la page passe l'accès de la requête.
 * Ce qui protège les données reste la base (fonctions `supporter_*`).
 */

import type { Acces } from "@/lib/modules/acces";
import {
  ANCIENS_ONGLETS_SUPPORTER,
  moduleDeLOngletSupporter,
  moduleOuvert,
  ONGLETS_SUPPORTER,
  type OngletSupporter,
} from "@/lib/modules/registre";

export function estOngletSupporter(valeur: string): valeur is OngletSupporter {
  return (ONGLETS_SUPPORTER as readonly string[]).includes(valeur);
}

/**
 * L'onglet demandé par l'adresse. Un ancien nom (`resultats`, `calendrier`)
 * mène à `matchs` ; rien ou un nom inconnu, à l'accueil (comme avant).
 */
export function ongletSupporterDemande(brut: string | undefined): OngletSupporter {
  if (brut === undefined) return "accueil";
  const nom = ANCIENS_ONGLETS_SUPPORTER[brut] ?? brut;
  return estOngletSupporter(nom) ? nom : "accueil";
}

/**
 * Les cases fermées qui s'appliquent ici : celles du supporter, pour le club
 * qu'il suit. Ailleurs (un autre club, un membre de club qui passe par
 * l'espace supporter), aucune case n'est connue : seuls les plafonds du
 * registre s'appliquent, et la base garde ses propres contrôles.
 */
function fermesIci(acces: Acces | null, clubId: string): ReadonlySet<string> {
  return acces !== null && acces.qui === "supporter" && acces.clubId === clubId
    ? acces.fermes
    : new Set<string>();
}

/** Cet onglet est-il ouvert aux supporters de ce club ? */
export function ongletSupporterOuvert(
  onglet: OngletSupporter,
  acces: Acces | null,
  clubId: string
): boolean {
  const definition = moduleDeLOngletSupporter(onglet);
  return definition !== null && moduleOuvert(definition, "supporter", fermesIci(acces, clubId));
}

/** Les onglets ouverts, dans l'ordre du registre, avec leur module (nom, dessin). */
export function ongletsSupporterOuverts(acces: Acces | null, clubId: string) {
  return ONGLETS_SUPPORTER.flatMap((onglet) => {
    const definition = moduleDeLOngletSupporter(onglet);
    return definition !== null && ongletSupporterOuvert(onglet, acces, clubId)
      ? [{ onglet, definition }]
      : [];
  });
}
