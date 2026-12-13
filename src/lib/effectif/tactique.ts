/**
 * La tactique d'une équipe (D72) : présélections, consignes, rôles et zones
 * d'activité. Fonctions pures, testées sans base.
 *
 * Tout ici est une INTENTION de jeu posée par l'entraîneur : rien n'est déduit
 * de la valeur des joueurs. Chaque réglage a un effet visible et calculé :
 *   · l'approche défensive et certaines consignes déplacent les joueurs ;
 *   · le rôle, l'objectif et d'autres consignes dessinent la zone d'activité.
 *
 * Les listes fermées ont leur double exact dans la migration 0011.
 */

import { dansLaListe } from "@/lib/forme";

import { CASES, type Case, type Formation, type PosteTerrain } from "./types";

export const STYLES_CONSTRUCTION = ["passes_courtes", "equilibre", "jeu_direct"] as const;
export type StyleConstruction = (typeof STYLES_CONSTRUCTION)[number];
export const estStyleConstruction = dansLaListe(STYLES_CONSTRUCTION);

export const APPROCHES = ["haute", "moyenne", "basse"] as const;
export type Approche = (typeof APPROCHES)[number];
export const estApproche = dansLaListe(APPROCHES);

export const OBJECTIFS_ROLE = ["defendre", "equilibre", "attaquer"] as const;
export type ObjectifRole = (typeof OBJECTIFS_ROLE)[number];
export const estObjectifRole = dansLaListe(OBJECTIFS_ROLE);

// ---------------------------------------------------------------------------
// Consignes d'équipe
// ---------------------------------------------------------------------------

export const CONSIGNES = [
  "pressing_apres_perte",
  "bloc_compact",
  "largeur_max",
  "lateraux_offensifs",
  "repli_rapide",
  "rester_en_position",
  "jouer_court_gardien",
  "patience_construction",
  "jeu_dans_le_dos",
  "chercher_pivot",
] as const;
export type Consigne = (typeof CONSIGNES)[number];
export const estConsigne = dansLaListe(CONSIGNES);

/** Les consignes proposées selon le style : on ne demande pas une construction patiente à un jeu direct. */
export const CONSIGNES_PAR_STYLE: Record<StyleConstruction, readonly Consigne[]> = {
  passes_courtes: [
    "pressing_apres_perte", "bloc_compact", "largeur_max", "lateraux_offensifs",
    "repli_rapide", "rester_en_position", "jouer_court_gardien", "patience_construction",
  ],
  equilibre: [
    "pressing_apres_perte", "bloc_compact", "largeur_max", "lateraux_offensifs",
    "repli_rapide", "rester_en_position", "jouer_court_gardien", "jeu_dans_le_dos",
  ],
  jeu_direct: [
    "pressing_apres_perte", "bloc_compact", "largeur_max", "lateraux_offensifs",
    "repli_rapide", "rester_en_position", "jeu_dans_le_dos", "chercher_pivot",
  ],
};

/** Deux consignes contraires ne se cochent pas ensemble : cocher l'une décoche l'autre. */
export const CONSIGNES_CONTRAIRES: readonly (readonly [Consigne, Consigne])[] = [
  ["bloc_compact", "largeur_max"],
  ["rester_en_position", "lateraux_offensifs"],
  ["patience_construction", "jeu_dans_le_dos"],
];

export function basculerConsigne(
  actuelles: readonly Consigne[],
  consigne: Consigne,
  style: StyleConstruction
): Consigne[] {
  if (actuelles.includes(consigne)) return actuelles.filter((c) => c !== consigne);
  if (!CONSIGNES_PAR_STYLE[style].includes(consigne)) return [...actuelles];
  const contraires = CONSIGNES_CONTRAIRES.flatMap(([a, b]) =>
    a === consigne ? [b] : b === consigne ? [a] : []
  );
  return [...actuelles.filter((c) => !contraires.includes(c)), consigne];
}

/** Retire ce que le style ne propose plus, et les contradictions. */
export function nettoyerConsignes(
  consignes: readonly Consigne[],
  style: StyleConstruction
): Consigne[] {
  let suite: Consigne[] = [];
  for (const consigne of new Set(consignes)) {
    if (CONSIGNES_PAR_STYLE[style].includes(consigne)) suite = basculerConsigne(suite, consigne, style);
  }
  return suite;
}

// ---------------------------------------------------------------------------
// Présélections
// ---------------------------------------------------------------------------

export const PRESELECTIONS = ["pressing_haut", "possession", "contre_attaque", "bloc_equilibre"] as const;
export type Preselection = (typeof PRESELECTIONS)[number];
export const estPreselection = dansLaListe(PRESELECTIONS);

export const REGLAGES_PRESELECTION: Record<
  Preselection,
  { dispositif: Formation; style: StyleConstruction; approche: Approche; consignes: Consigne[] }
> = {
  pressing_haut: {
    dispositif: "4-3-3",
    style: "equilibre",
    approche: "haute",
    consignes: ["pressing_apres_perte", "lateraux_offensifs"],
  },
  possession: {
    dispositif: "4-2-3-1",
    style: "passes_courtes",
    approche: "moyenne",
    consignes: ["jouer_court_gardien", "patience_construction", "largeur_max"],
  },
  contre_attaque: {
    dispositif: "4-4-2",
    style: "jeu_direct",
    approche: "basse",
    consignes: ["bloc_compact", "jeu_dans_le_dos", "repli_rapide"],
  },
  bloc_equilibre: {
    dispositif: "4-2-3-1",
    style: "equilibre",
    approche: "moyenne",
    consignes: ["repli_rapide", "rester_en_position"],
  },
};

// ---------------------------------------------------------------------------
// Rôles par case
// ---------------------------------------------------------------------------

type Famille = "gardien" | "lateral" | "central" | "sentinelle" | "milieu" | "offensif" | "ailier" | "pointe";

const FAMILLE_DE_CASE: Record<PosteTerrain, Famille> = {
  GB: "gardien",
  DG: "lateral",
  DD: "lateral",
  DLG: "lateral",
  DLD: "lateral",
  DC: "central",
  MDC: "sentinelle",
  MG: "milieu",
  MC: "milieu",
  MD: "milieu",
  MOC: "offensif",
  AG: "ailier",
  AD: "ailier",
  BU: "pointe",
};

/**
 * Le motif de chaque rôle : les cases de la grille occupées, relatives à la
 * case de base. `x` : « i » vers l'axe, « e » vers la ligne de touche, ou un
 * nombre ; `y` : négatif = vers le but adverse.
 */
type Decalage = readonly [number | "i" | "e", number];

export const ROLES: Record<string, { famille: Famille; motif: readonly Decalage[] }> = {
  gardien: { famille: "gardien", motif: [[0, 0]] },
  gardien_libero: { famille: "gardien", motif: [[0, 0], [0, -1]] },
  lateral: { famille: "lateral", motif: [[0, 0], [0, -1]] },
  lateral_offensif: { famille: "lateral", motif: [[0, 0], [0, -1], [0, -2]] },
  faux_lateral: { famille: "lateral", motif: [[0, 0], ["i", 0], ["i", -1]] },
  piston: { famille: "lateral", motif: [[0, 0], [0, -1], [0, -2], [0, -3]] },
  defenseur_central: { famille: "central", motif: [[0, 0]] },
  stoppeur: { famille: "central", motif: [[0, 0], [0, -1]] },
  relanceur: { famille: "central", motif: [[0, 0], ["i", 0]] },
  sentinelle: { famille: "sentinelle", motif: [[0, 0], [0, 1]] },
  recuperateur: { famille: "sentinelle", motif: [[0, 0], [-1, 0], [1, 0]] },
  meneur_recule: { famille: "sentinelle", motif: [[0, 0], [0, -1]] },
  box_to_box: { famille: "milieu", motif: [[0, 1], [0, 0], [0, -1], [0, -2]] },
  relayeur: { famille: "milieu", motif: [[0, 0], [0, -1]] },
  meneur_de_jeu: { famille: "milieu", motif: [[0, 0], ["i", 0], [0, -1]] },
  mezzala: { famille: "milieu", motif: [[0, 0], ["e", 0], ["e", -1]] },
  meneur_offensif: { famille: "offensif", motif: [[0, 0], [0, -1]] },
  faux_10: { famille: "offensif", motif: [[0, 0], [0, 1], [-1, 0], [1, 0]] },
  ombre_attaquant: { famille: "offensif", motif: [[0, 0], [0, -1], [0, -2]] },
  ailier: { famille: "ailier", motif: [[0, 0], [0, -1], [0, 1]] },
  ailier_interieur: { famille: "ailier", motif: [[0, 0], ["i", 0], ["i", -1]] },
  attaquant_de_cote: { famille: "ailier", motif: [[0, 0], ["i", -1], [0, -1]] },
  avant_centre: { famille: "pointe", motif: [[0, 0], [0, 1]] },
  pivot: { famille: "pointe", motif: [[0, 0], [0, 1], [-1, 0], [1, 0]] },
  renard: { famille: "pointe", motif: [[0, 0]] },
  faux_9: { famille: "pointe", motif: [[0, 0], [0, 1], [0, 2]] },
};
export const IDS_ROLES = Object.keys(ROLES);

const ROLE_PAR_DEFAUT: Record<Famille, string> = {
  gardien: "gardien",
  lateral: "lateral",
  central: "defenseur_central",
  sentinelle: "sentinelle",
  milieu: "relayeur",
  offensif: "meneur_offensif",
  ailier: "ailier",
  pointe: "avant_centre",
};

/** Les rôles possibles sur une case, dans l'ordre où ◀ ▶ les fait défiler. */
export function rolesPour(poste: PosteTerrain): string[] {
  const famille = FAMILLE_DE_CASE[poste];
  return IDS_ROLES.filter((role) => ROLES[role]?.famille === famille);
}

export type RoleCase = { role: string; objectif: ObjectifRole };
export type RolesTactique = Record<string, RoleCase>;

/**
 * Les rôles de chaque case de la formation : ceux enregistrés quand ils
 * conviennent encore au poste de la case, le rôle par défaut sinon. Changer
 * de dispositif ne laisse jamais un « gardien » en attaque.
 */
export function rolesComplets(formation: Formation, roles: RolesTactique): RolesTactique {
  const suite: RolesTactique = {};
  CASES[formation].forEach((laCase, emplacement) => {
    const actuel = roles[String(emplacement)];
    const possibles = rolesPour(laCase.poste);
    suite[String(emplacement)] =
      actuel !== undefined && possibles.includes(actuel.role)
        ? actuel
        : { role: ROLE_PAR_DEFAUT[FAMILLE_DE_CASE[laCase.poste]], objectif: actuel?.objectif ?? "equilibre" };
  });
  return suite;
}

// ---------------------------------------------------------------------------
// La tactique, et son effet sur le terrain
// ---------------------------------------------------------------------------

export type Tactique = {
  id: string | null;
  nom: string;
  active: boolean;
  preselection: Preselection | null;
  dispositif: Formation;
  style: StyleConstruction;
  approche: Approche;
  consignes: Consigne[];
  roles: RolesTactique;
};

const est = (laCase: Case, ...familles: Famille[]) => familles.includes(FAMILLE_DE_CASE[laCase.poste]);
const borne = (valeur: number) => Math.min(94, Math.max(6, valeur));

/**
 * Où se tient chaque joueur, une fois l'approche défensive et les consignes
 * appliquées à sa case de base. C'est ce terrain-là que montrent les onglets
 * Tactique et Consignes.
 */
export function positionsTactiques(
  tactique: Pick<Tactique, "dispositif" | "approche" | "consignes" | "style">
): Case[] {
  const { approche, consignes, style } = tactique;
  return CASES[tactique.dispositif].map((laCase) => {
    if (est(laCase, "gardien")) return { ...laCase };
    let { x, y } = laCase;
    const defense = est(laCase, "lateral", "central");
    const milieu = est(laCase, "sentinelle", "milieu", "offensif");
    const attaque = est(laCase, "ailier", "pointe");

    if (approche === "haute") y -= defense ? 9 : milieu ? 7 : 3;
    if (approche === "basse") y += defense ? 4 : milieu ? 9 : 12;
    // Le style de construction : passes courtes = milieux rapprochés et plus bas
    // pour offrir des solutions ; jeu direct = attaquants plus hauts.
    if (style === "passes_courtes" && milieu) {
      y += 3;
      x = 50 + (x - 50) * 0.92;
    }
    if (style === "jeu_direct" && attaque) y -= 3;
    if (consignes.includes("jouer_court_gardien") && est(laCase, "central")) {
      // Les centraux s'écartent et descendent pour recevoir du gardien.
      x = 50 + (x - 50) * 1.25;
      y += 4;
    }
    if (consignes.includes("patience_construction") && milieu) y += 4;
    if (consignes.includes("pressing_apres_perte") && (milieu || attaque)) y -= 4;
    if (consignes.includes("repli_rapide") && attaque) y += 5;
    if (consignes.includes("rester_en_position") && est(laCase, "lateral")) y += 4;
    if (consignes.includes("lateraux_offensifs") && est(laCase, "lateral")) y -= 14;
    if (consignes.includes("chercher_pivot") && est(laCase, "pointe")) y -= 4;
    if (consignes.includes("jeu_dans_le_dos") && attaque) y -= 3;
    if (consignes.includes("largeur_max")) x = 50 + (x - 50) * 1.15;
    if (consignes.includes("bloc_compact")) {
      x = 50 + (x - 50) * 0.84;
      y = 50 + (y - 50) * 0.88;
    }
    return { ...laCase, x: Math.round(borne(x)), y: Math.round(borne(y)) };
  });
}

/**
 * La grille des zones (D113) : 4 colonnes (gauche → droite) × 5 lignes
 * (attaque → but), soit 20 zones collées qui couvrent toute la surface de jeu.
 */
export const COLONNES = 4;
export const LIGNES = 5;

/**
 * Avec 4 colonnes, aucune n'est au milieu : un joueur qui tient l'axe (à moins
 * de 8 % du centre) occupe les DEUX colonnes centrales, sa zone reste centrée.
 */
const DEMI_AXE = 8;

function ligneDe(laCase: Case): number {
  return Math.min(LIGNES - 1, Math.floor((laCase.y / 100) * LIGNES));
}

function colonnesDe(laCase: Case): number[] {
  if (Math.abs(laCase.x - 50) < DEMI_AXE) return [COLONNES / 2 - 1, COLONNES / 2];
  // Compté depuis la touche la plus proche : la droite est le miroir de la gauche,
  // même pour un joueur posé pile sur la limite de deux colonnes (x = 25 et 75).
  const depuisLaTouche = Math.floor((Math.min(laCase.x, 100 - laCase.x) / 100) * COLONNES);
  return [laCase.x < 50 ? depuisLaTouche : COLONNES - 1 - depuisLaTouche];
}

/**
 * La zone d'activité d'un joueur : les cellules de la grille où son rôle le
 * mène, depuis sa position tactique, étendues par son objectif et par les
 * consignes d'équipe. Rend des clés « colonne:ligne ».
 */
export function zonesActivite(
  emplacement: number,
  tactique: Pick<Tactique, "dispositif" | "approche" | "consignes" | "style" | "roles">
): Set<string> {
  const positions = positionsTactiques(tactique);
  const laCase = positions[emplacement];
  if (laCase === undefined) return new Set();
  const role = rolesComplets(tactique.dispositif, tactique.roles)[String(emplacement)];
  const motif = ROLES[role?.role ?? ""]?.motif ?? [[0, 0]];
  const colonnes = colonnesDe(laCase);
  const ligne = ligneDe(laCase);
  // Dans l'axe, « vers l'axe » et « vers la touche » ne bougent pas.
  const versAxe = colonnes.length > 1 ? 0 : (colonnes[0] ?? 0) < COLONNES / 2 ? 1 : -1;

  const cellules = colonnes.flatMap((colonne) =>
    motif.map(([dx, dy]) => {
      const decalage = dx === "i" ? versAxe : dx === "e" ? -versAxe : dx;
      return [colonne + decalage, ligne + dy] as const;
    })
  );

  const plusHaute = Math.min(...cellules.map(([, l]) => l));
  const plusBasse = Math.max(...cellules.map(([, l]) => l));
  const ajouts: (readonly [number, number])[] = [];
  const ajouterLigne = (suivante: number) => {
    for (const colonne of colonnes) ajouts.push([colonne, suivante]);
  };
  const reste = tactique.consignes.includes("rester_en_position");
  if (!reste && role?.objectif === "attaquer") ajouterLigne(plusHaute - 1);
  if (!reste && role?.objectif === "defendre") ajouterLigne(plusBasse + 1);
  const offensif = est(laCase, "milieu", "offensif", "ailier", "pointe");
  if (tactique.consignes.includes("pressing_apres_perte") && offensif) ajouterLigne(plusHaute - 1);
  if (tactique.consignes.includes("repli_rapide") && est(laCase, "ailier", "pointe", "offensif")) {
    ajouterLigne(plusBasse + 1);
  }

  return new Set(
    [...cellules, ...ajouts]
      .filter(([c, l]) => c >= 0 && c < COLONNES && l >= 0 && l < LIGNES)
      .map(([c, l]) => `${c}:${l}`)
  );
}

/** Applique une présélection : les quatre réglages, rôles gardés là où ils conviennent. */
export function appliquerPreselection(tactique: Tactique, preselection: Preselection): Tactique {
  const reglages = REGLAGES_PRESELECTION[preselection];
  return {
    ...tactique,
    preselection,
    dispositif: reglages.dispositif,
    style: reglages.style,
    approche: reglages.approche,
    consignes: nettoyerConsignes(reglages.consignes, reglages.style),
    roles: rolesComplets(reglages.dispositif, tactique.roles),
  };
}

/** Une tactique neuve, cohérente avec la formation de la composition. */
export function tactiqueParDefaut(dispositif: Formation, nom: string): Tactique {
  return {
    id: null,
    nom,
    active: true,
    preselection: null,
    dispositif,
    style: "equilibre",
    approche: "moyenne",
    consignes: [],
    roles: rolesComplets(dispositif, {}),
  };
}
