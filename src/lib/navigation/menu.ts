/**
 * Les lignes du menu ☰, selon le rôle ACTIF (S-03).
 *
 * Calcul pur, sans navigateur ni base, pour être testable. Comme le reste de
 * l'affichage, il ne protège rien : il choisit ce qu'on montre. Ce qu'une
 * personne a le droit de lire ou d'écrire, c'est la base qui le décide (RLS).
 */

import type { Role } from "@/lib/club/types";
import { textes } from "@/textes/fr";

export type EntreeMenu = {
  /** Sert aussi de repère aux parcours : `lien-<cle>`. */
  cle: string;
  libelle: string;
  href: string;
  /** Les autres écrans qui appartiennent à ce module : la ligne reste allumée. */
  aussi?: readonly string[];
};

const ACCUEIL: EntreeMenu = { cle: "accueil", libelle: textes.menu.accueil, href: "/accueil" };
const CALENDRIER: EntreeMenu = {
  cle: "calendrier",
  libelle: textes.menu.calendrier,
  href: "/calendrier",
  aussi: ["/evenements"],
};
const LABO: EntreeMenu = { cle: "labo", libelle: textes.menu.labo, href: "/labo/video" };
const CONTEXTE: EntreeMenu = { cle: "contexte", libelle: textes.menu.contexte, href: "/contexte" };
const PARAMETRES: EntreeMenu = {
  cle: "parametres",
  libelle: textes.menu.parametres,
  href: "/club/parametres",
};
const CREER_CLUB: EntreeMenu = {
  cle: "creer-club",
  libelle: textes.menu.creerClub,
  href: "/club/nouveau",
};

const MODULES_DU_STAFF: readonly EntreeMenu[] = [
  { cle: "effectif", libelle: textes.menu.effectif, href: "/effectif", aussi: ["/joueurs"] },
  CALENDRIER,
  { cle: "presence", libelle: textes.menu.presence, href: "/presence" },
  {
    cle: "evaluations",
    libelle: textes.menu.evaluations,
    href: "/evaluations",
    aussi: ["/ateliers"],
  },
  { cle: "protocoles", libelle: textes.menu.protocoles, href: "/protocoles" },
  { cle: "statistiques", libelle: textes.menu.statistiques, href: "/statistiques" },
];

/**
 * `null` : la personne est connectée mais n'appartient à aucun club.
 * `"inconnu"` : la base n'a pas pu le dire (panne, migration manquante). On ne
 * devine pas : proposer « Créer un club » à qui en a déjà un serait faux. Il
 * reste l'accueil, qui explique le problème, et la déconnexion.
 */
export function entreesDuMenu(role: Role | null | "inconnu"): EntreeMenu[] {
  if (role === "inconnu") return [ACCUEIL];
  if (role === null) return [ACCUEIL, CREER_CLUB, LABO];
  if (role === "joueur") return [ACCUEIL, CALENDRIER, CONTEXTE];

  const entrees = [ACCUEIL, ...MODULES_DU_STAFF, LABO, CONTEXTE];
  return role === "responsable" ? [...entrees, PARAMETRES] : entrees;
}

/** La ligne allumée : l'écran lui-même, ou un écran rangé sous ce module. */
export function estActive(entree: EntreeMenu, chemin: string): boolean {
  return [entree.href, ...(entree.aussi ?? [])].some(
    (racine) => chemin === racine || chemin.startsWith(`${racine}/`)
  );
}
