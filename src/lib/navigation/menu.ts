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
const ENTRAINEMENT: EntreeMenu = {
  cle: "entrainement",
  libelle: textes.menu.entrainement,
  href: "/entrainement",
};
/** L'espace du joueur (D78) : son profil, ses courbes, son classement. */
const EVOLUTION: EntreeMenu = {
  cle: "evolution",
  libelle: textes.menu.evolution,
  href: "/evolution",
};
/** Le classement de la poule de chaque équipe (D85) : tout le club le voit. */
const CLASSEMENT: EntreeMenu = {
  cle: "classement",
  libelle: textes.menu.classement,
  href: "/classement",
};
/** Le protocole de montée en niveau (D79) : la quête du jour, à faire chez soi. */
const QUETE: EntreeMenu = { cle: "quete", libelle: textes.menu.quete, href: "/quete" };
const LABO: EntreeMenu = { cle: "labo", libelle: textes.menu.labo, href: "/labo/video" };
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

const EFFECTIF: EntreeMenu = {
  cle: "effectif",
  libelle: textes.menu.effectif,
  href: "/effectif",
  aussi: ["/joueurs"],
};
const STATISTIQUES: EntreeMenu = {
  cle: "statistiques",
  libelle: textes.menu.statistiques,
  href: "/statistiques",
};

const MODULES_DU_STAFF: readonly EntreeMenu[] = [
  EFFECTIF,
  CALENDRIER,
  CLASSEMENT,
  ENTRAINEMENT,
  {
    cle: "evaluations",
    libelle: textes.menu.evaluations,
    href: "/evaluations",
    aussi: ["/ateliers"],
  },
  STATISTIQUES,
  // Le staff n'y voit que les exercices et le guide, jamais la quête d'un joueur (D79).
  QUETE,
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
  if (role === "joueur") return [ACCUEIL, CALENDRIER, CLASSEMENT, ENTRAINEMENT, EVOLUTION, QUETE];

  const entrees = [ACCUEIL, ...MODULES_DU_STAFF, LABO];
  return role === "responsable" ? [...entrees, PARAMETRES] : entrees;
}

/**
 * Les raccourcis de la barre du bas (D77) : les écrans de tous les jours, en
 * plus du menu ☰ qui garde la liste complète. Sans club, ou si la base ne
 * répond pas, il n'y a pas de barre : le ☰ suffit.
 */
export function raccourcisDuBas(role: Role | null | "inconnu"): EntreeMenu[] {
  if (role === "inconnu" || role === null) return [];
  if (role === "joueur") {
    return [
      ACCUEIL,
      CALENDRIER,
      ENTRAINEMENT,
      { ...EVOLUTION, libelle: textes.menu.evolutionCourt },
      { ...QUETE, libelle: textes.menu.queteCourt },
    ];
  }
  return [
    ACCUEIL,
    CALENDRIER,
    ENTRAINEMENT,
    EFFECTIF,
    { ...STATISTIQUES, libelle: textes.menu.statistiquesCourt },
  ];
}

/** La ligne allumée : l'écran lui-même, ou un écran rangé sous ce module. */
export function estActive(entree: EntreeMenu, chemin: string): boolean {
  return [entree.href, ...(entree.aussi ?? [])].some(
    (racine) => chemin === racine || chemin.startsWith(`${racine}/`)
  );
}

/** Les raccourcis s'ouvrent en arc au-dessus du cercle : de gauche (170°) à droite (10°). */
const ANGLE_DEBUT = 170;
const ANGLE_FIN = 10;
/** Rayon de l'arc, en rem, depuis le centre du cercle XI. */
const RAYON = 7.8;

export function positionDansLArc(index: number, nombre: number): { x: number; y: number } {
  const angle =
    nombre <= 1 ? 90 : ANGLE_DEBUT - (index * (ANGLE_DEBUT - ANGLE_FIN)) / (nombre - 1);
  const radians = (angle * Math.PI) / 180;
  return {
    x: Math.round(Math.cos(radians) * RAYON * 100) / 100,
    y: Math.round(-Math.sin(radians) * RAYON * 100) / 100,
  };
}
