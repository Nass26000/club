/**
 * Les entrées du menu du cercle XI (D90), selon le rôle ACTIF (S-03).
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
/**
 * Pour le staff, « Statistiques du club » range aussi le calendrier (et ses
 * événements) et le classement (D98) : la ligne reste allumée sur ces écrans.
 */
const STATISTIQUES: EntreeMenu = {
  cle: "statistiques",
  libelle: textes.menu.statistiques,
  href: "/statistiques",
  aussi: ["/calendrier", "/evenements", "/classement"],
};

/** Les actus du club, écrites par le staff, lues par les supporters (D87, rouvert par D96). */
const ACTUS: EntreeMenu = { cle: "actus", libelle: textes.menu.actus, href: "/club/actus" };

// D98 (5 déc. 2026) : Calendrier et Classement ne sont plus des entrées du menu
// du staff, ils sont rangés dans Statistiques (rangée en tête de ses écrans).
const MODULES_DU_STAFF: readonly EntreeMenu[] = [
  EFFECTIF,
  STATISTIQUES,
  ACTUS,
  ENTRAINEMENT,
  {
    cle: "evaluations",
    libelle: textes.menu.evaluations,
    // D97 : l'écran Évaluations ne garde que les tests.
    href: "/evaluations/tests",
    aussi: ["/evaluations", "/ateliers"],
  },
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
 * L'icône des Shorts en haut à droite (D92) : pour qui a un club ou est
 * supporter. Un compte sans club n'a aucun Short à voir ; si la base n'a pas
 * pu dire le rôle, on ne montre rien de plus que l'accueil.
 */
export function avecIconeShorts(role: ModeNavigation): boolean {
  return role !== null && role !== "inconnu";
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
      SUPPORTER_COMPTE,
    ];
  }
  if (role === null) return [ACCUEIL, CREER_CLUB, LABO];
  if (role === "joueur")
    return [ACCUEIL, CALENDRIER, CLASSEMENT, ENTRAINEMENT, EVOLUTION, QUETE];

  const entrees = [ACCUEIL, ...MODULES_DU_STAFF, LABO];
  return role === "responsable" ? [...entrees, SHORTS, PARAMETRES] : entrees;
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

/**
 * Le menu du cercle XI (D90, remplace l'arc de D81) : toutes les entrées du
 * menu, plus « Se déconnecter », autour du XI.
 *   · 6 au plus : en ARC au-dessus du cercle, de gauche (170°) à droite (10°) ;
 *   · au-delà : en CERCLE complet, dans le sens des aiguilles d'une montre, en
 *     partant du haut (ou d'un demi-pas à droite du haut, si le cercle y gagne
 *     en taille). Le rayon grandit avec le nombre d'entrées, juste assez pour
 *     que deux tuiles (icône ET nom) ne se touchent jamais.
 * S'il ne tient pas dans la place, tout se réduit d'une même échelle.
 */
export const ENTREES_MAX_EN_ARC = 6;
/** L'emprise d'une tuile (icône, nom dessous, un peu d'air), en rem. */
export const LARGEUR_TUILE = 4.9;
export const HAUTEUR_TUILE = 4.6;
/** Demi-emprise d'une tuile, en rem, pour le bord du disque. */
export const DEMI_TUILE = 2.45;
const ARC_DEBUT = 170;
const ARC_FIN = 10;
const RAYON_MIN_ARC = 7.8;
/** Assez pour laisser le grand XI du centre (6,33 rem) respirer. */
const RAYON_MIN_CERCLE = 7;

export type DispositionCercle = {
  mode: "arc" | "cercle";
  /** Rayon, en rem, du centre du XI au centre des tuiles (avant réduction). */
  rayon: number;
  /** Diamètre du disque de verre, en rem (avant réduction). */
  diametre: number;
  /** Réduction pour tenir dans la place : 1 si tout tient. */
  echelle: number;
  /** Place de chaque tuile, en rem, depuis le centre du XI (y vers le bas), réduction comprise. */
  positions: { x: number; y: number }[];
};

const arrondi = (valeur: number) => Math.round(valeur * 100) / 100;
const radians = (degres: number) => (degres * Math.PI) / 180;

/**
 * Le plus petit rayon où aucune tuile n'en touche une autre : deux boîtes ne se
 * chevauchent pas si elles sont séparées en largeur OU en hauteur.
 */
function rayonSansChevauchement(angles: readonly number[]): number {
  let rayon = 0;
  for (let i = 0; i < angles.length; i += 1) {
    for (let j = i + 1; j < angles.length; j += 1) {
      const a = radians(angles[i] ?? 0);
      const b = radians(angles[j] ?? 0);
      const ecartX = Math.abs(Math.cos(a) - Math.cos(b));
      const ecartY = Math.abs(Math.sin(a) - Math.sin(b));
      const parX = ecartX > 1e-9 ? LARGEUR_TUILE / ecartX : Number.POSITIVE_INFINITY;
      const parY = ecartY > 1e-9 ? HAUTEUR_TUILE / ecartY : Number.POSITIVE_INFINITY;
      rayon = Math.max(rayon, Math.min(parX, parY));
    }
  }
  return rayon;
}

/**
 * `place` : la place où le disque doit tenir, en rem (le plus petit côté de
 * l'écran, moins une marge). Fonction pure : testée sans navigateur.
 */
export function dispositionDuCercle(nombre: number, place: number): DispositionCercle {
  const mode = nombre <= ENTREES_MAX_EN_ARC ? "arc" : "cercle";
  let angles: number[];
  if (mode === "arc") {
    const pas = nombre <= 1 ? 0 : (ARC_DEBUT - ARC_FIN) / (nombre - 1);
    angles = Array.from({ length: nombre }, (_, i) => (nombre <= 1 ? 90 : ARC_DEBUT - i * pas));
  } else {
    const pas = 360 / nombre;
    const tour = (decalage: number) =>
      Array.from({ length: nombre }, (_, i) => 90 - decalage - i * pas);
    // Un demi-pas de décalage évite parfois deux tuiles en diagonale : on garde
    // le cercle le plus petit, le haut exact à égalité.
    const auHaut = tour(0);
    const decale = tour(pas / 2);
    angles =
      rayonSansChevauchement(decale) < rayonSansChevauchement(auHaut) - 0.01 ? decale : auHaut;
  }
  const minimum = mode === "arc" ? RAYON_MIN_ARC : RAYON_MIN_CERCLE;
  // Arrondi vers le haut : la garantie « rien ne se touche » tient après l'arrondi.
  const rayon = Math.ceil(Math.max(minimum, rayonSansChevauchement(angles)) * 100) / 100;
  const diametre = arrondi(2 * (rayon + DEMI_TUILE));
  const echelle = Math.floor(Math.min(1, place / diametre) * 100) / 100;
  const positions = angles.map((angle) => ({
    x: arrondi(Math.cos(radians(angle)) * rayon * echelle),
    y: arrondi(-Math.sin(radians(angle)) * rayon * echelle),
  }));
  return { mode, rayon, diametre, echelle, positions };
}
