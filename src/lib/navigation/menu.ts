/**
 * Les lignes du menu ☰, selon le rôle ACTIF (S-03).
 *
 * Calcul pur, sans navigateur ni base, pour être testable. Comme le reste de
 * l'affichage, il ne protège rien : il choisit ce qu'on montre. Ce qu'une
 * personne a le droit de lire ou d'écrire, c'est la base qui le décide (RLS).
 */

import type { Role } from "@/lib/club/types";
import type { MonSuivi } from "@/lib/supporter/types";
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
/** Les Shorts du club pour l'espace supporter (D89) : le responsable seul. */
const SHORTS: EntreeMenu = { cle: "shorts", libelle: textes.menu.shorts, href: "/club/shorts" };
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
 * L'interface du supporter (D87) : un compte sans adhésion qui suit un club.
 * Chaque ligne mène à un onglet du club suivi ; `/supporter` fait le relais.
 */
function ongletSupporter(cle: string, libelle: string, onglet: string): EntreeMenu {
  return { cle: `supporter-${cle}`, libelle, href: `/supporter?onglet=${onglet}` };
}
const SUPPORTER_ACCUEIL = ongletSupporter("accueil", textes.menu.supporterAccueil, "accueil");
const SUPPORTER_ACTUS = ongletSupporter("actus", textes.menu.supporterActus, "actus");
const SUPPORTER_RESULTATS = ongletSupporter(
  "resultats",
  textes.menu.supporterResultats,
  "resultats"
);
const SUPPORTER_CALENDRIER = ongletSupporter(
  "calendrier",
  textes.menu.supporterCalendrier,
  "calendrier"
);
const SUPPORTER_CLASSEMENT = ongletSupporter(
  "classement",
  textes.menu.supporterClassement,
  "classement"
);
const SUPPORTER_CLUB = ongletSupporter("club", textes.menu.supporterClub, "club");
const SUPPORTER_CHANGER: EntreeMenu = {
  cle: "supporter-changer",
  libelle: textes.menu.supporterChanger,
  href: "/supporter/choisir",
};
const SUPPORTER_COMPTE: EntreeMenu = {
  cle: "supporter-compte",
  libelle: textes.menu.supporterCompte,
  href: "/supporter/compte",
};

/**
 * Qui navigue : un rôle dans un club, `"supporter"` (D87), `null` (connecté,
 * sans club ni espace supporter) ou `"inconnu"` (la base n'a pas pu le dire).
 */
export type ModeNavigation = Role | null | "inconnu" | "supporter";

/**
 * Quelle interface montrer (D87). Un membre d'un club garde la sienne, même
 * s'il suit aussi un club en supporter ; sans club, un compte supporter a la
 * sienne ; sinon, l'interface de qui n'a pas encore de club.
 */
export function modeNavigation(
  role: Role | null | "inconnu",
  suivi: MonSuivi | "inconnu"
): ModeNavigation {
  if (role !== null) return role;
  return typeof suivi === "object" ? "supporter" : null;
}

/**
 * `null` : la personne est connectée mais n'appartient à aucun club.
 * `"inconnu"` : la base n'a pas pu le dire (panne, migration manquante). On ne
 * devine pas : proposer « Créer un club » à qui en a déjà un serait faux. Il
 * reste l'accueil, qui explique le problème, et la déconnexion.
 */
export function entreesDuMenu(role: ModeNavigation): EntreeMenu[] {
  if (role === "inconnu") return [ACCUEIL];
  if (role === "supporter") {
    return [
      SUPPORTER_ACCUEIL,
      SUPPORTER_ACTUS,
      SUPPORTER_RESULTATS,
      SUPPORTER_CALENDRIER,
      SUPPORTER_CLASSEMENT,
      SUPPORTER_CLUB,
      SUPPORTER_CHANGER,
      SUPPORTER_COMPTE,
    ];
  }
  if (role === null) return [ACCUEIL, CREER_CLUB, LABO];
  if (role === "joueur")
    return [ACCUEIL, CALENDRIER, CLASSEMENT, ENTRAINEMENT, EVOLUTION, QUETE];

  const entrees = [ACCUEIL, ...MODULES_DU_STAFF, LABO];
  return role === "responsable" ? [...entrees, SHORTS, PARAMETRES] : entrees;
}

/**
 * Les raccourcis de la barre du bas (D77) : les écrans de tous les jours, en
 * plus du menu ☰ qui garde la liste complète. Sans club, ou si la base ne
 * répond pas, il n'y a pas de barre : le ☰ suffit.
 */
export function raccourcisDuBas(role: ModeNavigation): EntreeMenu[] {
  if (role === "inconnu" || role === null) return [];
  // Le cercle XI du supporter (D81, D87) : 5 raccourcis, comme les autres.
  if (role === "supporter") {
    return [
      { ...SUPPORTER_ACCUEIL, libelle: textes.menu.accueil },
      SUPPORTER_ACTUS,
      { ...SUPPORTER_CALENDRIER, libelle: textes.menu.supporterMatchs },
      SUPPORTER_CLASSEMENT,
      { ...SUPPORTER_CLUB, libelle: textes.menu.supporterClubCourt },
    ];
  }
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

/** Les écrans de l'espace supporter qui ne sont pas l'espace d'un club. */
const ECRANS_SUPPORTER_HORS_CLUB = [
  "/supporter/choisir",
  "/supporter/compte",
  "/supporter/connexion",
];

/**
 * La ligne allumée : l'écran lui-même, ou un écran rangé sous ce module.
 * Les onglets du supporter (`/supporter?onglet=…`) s'ouvrent sur l'espace du
 * club suivi (`/supporter/<club>?onglet=…`) : on compare alors l'onglet.
 */
export function estActive(
  entree: EntreeMenu,
  chemin: string,
  onglet: string | null = null
): boolean {
  const ongletDeLEntree = /^\/supporter\?onglet=([a-z]+)$/u.exec(entree.href)?.[1];
  if (ongletDeLEntree !== undefined) {
    const espaceDUnClub =
      chemin.startsWith("/supporter/") &&
      !ECRANS_SUPPORTER_HORS_CLUB.some((ecran) => chemin.startsWith(ecran));
    return espaceDUnClub && (onglet ?? "accueil") === ongletDeLEntree;
  }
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
