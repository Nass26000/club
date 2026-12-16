/**
 * Les entrées du menu du cercle XI (D90), selon le rôle ACTIF (S-03),
 * calculées depuis le registre des modules (D103, `src/lib/modules/registre.ts`).
 *
 * Calcul pur, sans navigateur ni base, pour être testable. Comme le reste de
 * l'affichage, il ne protège rien : il choisit ce qu'on montre. Ce qu'une
 * personne a le droit d'ouvrir, c'est le garde des pages (`acces.ts`) ; ce
 * qu'elle a le droit de lire ou d'écrire, c'est la base (RLS).
 */

import type { Role } from "@/lib/club/types";
import {
  ANCIENS_ONGLETS_SUPPORTER,
  colonneDuRole,
  espaceDuRole,
  moduleOuvert,
  moduleParId,
  modulesDuMenu,
  type Admin,
  type CleIconeModule,
  type Colonne,
  type DefinitionModule,
  type EspaceMenu,
  type Fermes,
  type IdModule,
} from "@/lib/modules/registre";
import type { MonSuivi } from "@/lib/supporter/types";

export type EntreeMenu = {
  /** Sert aussi de repère aux parcours : `lien-<cle>`. */
  cle: string;
  libelle: string;
  href: string;
  /** Les autres écrans qui appartiennent à ce module : la ligne reste allumée. */
  aussi?: readonly string[];
  /** Le dessin de la tuile (`src/components/IconeModule.tsx`). */
  icone?: CleIconeModule;
  /** Le module du registre derrière l'entrée. */
  module?: IdModule;
  /**
   * Où mène vraiment l'entrée, quand ce n'est pas `href` : un onglet du
   * supporter mène tout droit à l'espace de son club, sans le relais de
   * `/supporter` (une page de moins à chaque appui). `href` reste la clé
   * qui allume la ligne.
   */
  cible?: string;
};

/**
 * Les onglets du supporter (`/supporter?onglet=…`) pointés tout droit sur
 * l'espace du club suivi (`/supporter/<club>?onglet=…`). Sans club suivi,
 * rien ne change : `/supporter` envoie vers le choix du club.
 */
export function versLeClubSuivi(entrees: readonly EntreeMenu[], clubSuivi: string | null): EntreeMenu[] {
  if (clubSuivi === null || !/^[0-9a-f-]{36}$/u.test(clubSuivi)) return [...entrees];
  return entrees.map((entree) => {
    const onglet = /^\/supporter\?onglet=([a-z]+)$/u.exec(entree.href)?.[1];
    if (onglet === undefined) return entree;
    const base = `/supporter/${clubSuivi}`;
    return { ...entree, cible: onglet === "accueil" ? base : `${base}?onglet=${onglet}` };
  });
}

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

/** L'interface (espace du menu) et la colonne de la grille d'un mode de navigation. */
export function espaceEtColonne(mode: Exclude<ModeNavigation, "inconnu">): {
  espace: EspaceMenu;
  qui: Colonne | Admin | null;
} {
  if (mode === null) return { espace: "sans-club", qui: null };
  return { espace: espaceDuRole(mode), qui: colonneDuRole(mode) };
}

/** L'entrée du menu d'un module dans une interface (le registre la porte). */
function entreeDe(definition: DefinitionModule, espace: EspaceMenu): EntreeMenu | null {
  const entree = definition.entrees?.[espace];
  if (entree === undefined) return null;
  return {
    cle: entree.cle,
    libelle: entree.libelle ?? definition.libelle,
    href: entree.href,
    ...(entree.aussi === undefined ? {} : { aussi: entree.aussi }),
    icone: definition.icone,
    module: definition.id,
  };
}

/**
 * D98 : pour le staff, Calendrier et Classement sont rangés dans Statistiques.
 * Si le responsable ferme Statistiques aux entraîneurs en leur laissant
 * Calendrier ou Classement, plus rien n'y mènerait : ils reprennent alors
 * LEUR PROPRE entrée (celle du joueur : même clé, même adresse), à la place
 * de Statistiques dans le menu.
 */
function entreesRangeesSousStatistiques(qui: Colonne | Admin, fermes: Fermes): EntreeMenu[] {
  const rangees: EntreeMenu[] = [];
  for (const id of ["calendrier", "classement"] as const) {
    const definition = moduleParId(id);
    if (definition === null || !moduleOuvert(definition, qui, fermes)) continue;
    const entree = entreeDe(definition, "joueur");
    if (entree !== null) rangees.push(entree);
  }
  return rangees;
}

/**
 * `null` : la personne est connectée mais n'appartient à aucun club.
 * `"inconnu"` : la base n'a pas pu le dire (panne, migration manquante). On ne
 * devine pas : proposer « Créer un club » à qui en a déjà un serait faux. Il
 * reste l'accueil, qui explique le problème, et la déconnexion.
 *
 * `fermes` : les cases décochées dans Autorisations (`cleFermeture`, ou les
 * lignes de `modules_fermes`). Un module fermé quitte le menu de sa colonne ;
 * le responsable (Admin) garde toujours tout (D104).
 */
export function entreesDuMenu(
  mode: ModeNavigation,
  fermes: Fermes = new Set<string>()
): EntreeMenu[] {
  if (mode === "inconnu") {
    const accueil = moduleParId("accueil");
    const entree = accueil === null ? null : entreeDe(accueil, "staff");
    return entree === null ? [] : [entree];
  }
  const { espace, qui } = espaceEtColonne(mode);
  const entrees: EntreeMenu[] = [];
  for (const definition of modulesDuMenu(espace, qui, fermes)) {
    const entree = entreeDe(definition, espace);
    if (entree !== null) entrees.push(entree);
  }
  // Statistiques fermé au staff : Calendrier et Classement prennent sa place.
  if (espace === "staff" && qui !== null) {
    const statistiques = moduleParId("statistiques");
    if (statistiques !== null && !moduleOuvert(statistiques, qui, fermes)) {
      const apres = entrees.findIndex((entree) => entree.module === "effectif");
      const place = apres === -1 ? Math.min(1, entrees.length) : apres + 1;
      entrees.splice(place, 0, ...entreesRangeesSousStatistiques(qui, fermes));
    }
  }
  return entrees;
}

/** Les écrans de l'espace supporter qui ne sont pas l'espace d'un club. */
const ECRANS_SUPPORTER_HORS_CLUB = ["/supporter/choisir", "/supporter/compte"];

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
    // Un ancien lien (`?onglet=resultats`, `calendrier`) ouvre l'onglet Matchs.
    const ouvert = onglet === null ? "accueil" : (ANCIENS_ONGLETS_SUPPORTER[onglet] ?? onglet);
    return espaceDUnClub && ouvert === ongletDeLEntree;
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
