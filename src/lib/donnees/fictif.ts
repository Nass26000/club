/**
 * Valeurs FICTIVES proposées par défaut dans le formulaire de création d'un club.
 *
 * Pourquoi : le club pilote est encore « À COMPLÉTER » dans `docs/PRD.md` (nom,
 * ville, effectif). Plutôt que de bloquer, l'écran propose un club inventé que
 * l'on remplace par le vrai dès qu'il est connu. Rien n'est écrit en base avant
 * que quelqu'un clique : ce sont des propositions, pas des données.
 *
 * Aucun nom de club réel, aucune ville réelle, aucun logo tiers.
 */

export const CLUB_FICTIF = {
  nom: "CLUB DÉMO",
  ville: "Villeneuve-sur-Exemple",
  pays: "France",
} as const;

export const EQUIPES_FICTIVES = {
  seniors: "Seniors R3",
  reserve: "Réserve",
} as const;

export type SaisonProposee = {
  libelle: string;
  debut: string;
  fin: string;
};

/**
 * La saison de football qui contient la date donnée : du 1er juillet au
 * 30 juin suivant. Prend une date en paramètre pour rester testable.
 *
 * @param aujourdhui date ISO (AAAA-MM-JJ)
 */
export function saisonProposee(aujourdhui: string): SaisonProposee {
  const annee = Number(aujourdhui.slice(0, 4));
  const mois = Number(aujourdhui.slice(5, 7));
  const debut = mois >= 7 ? annee : annee - 1;

  return {
    libelle: `Saison ${debut}-${debut + 1}`,
    debut: `${debut}-07-01`,
    fin: `${debut + 1}-06-30`,
  };
}
