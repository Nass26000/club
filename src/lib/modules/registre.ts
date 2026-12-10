/**
 * Le registre des modules (D103) : la SEULE liste des modules de CLUB XI.
 *
 * Le menu du cercle XI, les raccourcis de l'accueil, les onglets du supporter,
 * la rangée de Statistiques, la grille Autorisations et le garde des pages
 * (`src/lib/modules/acces.ts`) se calculent tous depuis ce tableau. Ajouter un
 * module, c'est ajouter une ligne ici, pas une liste de plus ailleurs.
 *
 * Calcul pur, sans base, sans serveur, sans React : testable
 * (`tests/unit/registre-modules.test.ts`). Comme le menu, il choisit ce qu'on
 * montre et ce qu'on ouvre ; ce qu'une personne a le droit de lire ou d'écrire,
 * c'est la base qui le décide (RLS, migration 0025 pour les modules fermés).
 *
 * Vocabulaire :
 *  - une COLONNE de la grille : `entraineur` (affichée « Staff »), `joueur`,
 *    `supporter`. Le responsable n'est pas une colonne : c'est l'Admin, qui voit
 *    toujours tous les modules (D104), sauf ce qu'une règle refuse à tout le
 *    staff (Santé, D83) ;
 *  - un ESPACE : l'interface où l'on navigue. `staff` (responsable et
 *    entraîneurs), `joueur`, `supporter`. Le menu connaît en plus `sans-club`
 *    (connecté, sans club ni espace supporter), qui n'a aucune colonne ;
 *  - le PLAFOND d'un module : les colonnes que les règles ET l'accès
 *    d'aujourd'hui permettent (relevé dans l'inventaire du 10 déc. 2026,
 *    `docs/specs/acces-autorisations-indicateurs.md`). La grille ne peut que
 *    FERMER sous ce plafond, jamais ouvrir au-dessus ;
 *  - un VERROU : une case grisée, toujours cochée (`toujours`) ou jamais
 *    (`jamais`), avec sa raison.
 */

import { textes } from "@/textes/fr";

// ---------------------------------------------------------------------------
// Les types
// ---------------------------------------------------------------------------

/** Les colonnes de la grille Autorisations, dans l'ordre d'affichage. */
export const COLONNES = ["entraineur", "joueur", "supporter"] as const;
export type Colonne = (typeof COLONNES)[number];

/** Le responsable : il voit tous les modules, il n'a pas de colonne. */
export type Admin = "admin";

export const ESPACES = ["staff", "joueur", "supporter"] as const;
export type Espace = (typeof ESPACES)[number];
/** Les interfaces du menu : les trois espaces, plus qui n'a pas encore de club. */
export type EspaceMenu = Espace | "sans-club";

/** Les rôles qui naviguent dans un espace : ceux d'un club, plus le supporter (D87). */
export type RoleModule = "responsable" | "entraineur" | "joueur" | "supporter";

/** Les identifiants, stables : ce sont eux que la base garde (`modules_fermes.module`). */
export const IDS_MODULES = [
  "accueil",
  "creer-club",
  "effectif",
  "statistiques",
  "actus",
  "matchs",
  "calendrier",
  "classement",
  "fiche-club",
  "entrainement",
  "evaluations",
  "evolution",
  "quete",
  "sante",
  "labo",
  "shorts",
  "shorts-club",
  "reglages",
  "autorisations",
  "compte-supporter",
] as const;
export type IdModule = (typeof IDS_MODULES)[number];

/** Les onglets de l'espace supporter (Résultats et Calendrier fusionnés en Matchs). */
export const ONGLETS_SUPPORTER = ["accueil", "actus", "matchs", "classement", "club"] as const;
export type OngletSupporter = (typeof ONGLETS_SUPPORTER)[number];

/**
 * Les anciens onglets du supporter, pour qu'un lien gardé avant la fusion
 * (`?onglet=resultats`, `?onglet=calendrier`) arrive au bon endroit.
 */
export const ANCIENS_ONGLETS_SUPPORTER: Readonly<Record<string, OngletSupporter>> = {
  resultats: "matchs",
  calendrier: "matchs",
};

/**
 * La clé du pictogramme d'un module : `src/components/IconeModule.tsx` est la
 * seule table clé → pictogramme (D103). Deux modules peuvent partager une clé.
 */
export type CleIconeModule =
  | "maison"
  | "ajouter-club"
  | "maillot"
  | "graphique"
  | "journal"
  | "ballon"
  | "calendrier"
  | "classement"
  | "bouclier"
  | "plot"
  | "presse-papiers"
  | "courbe"
  | "trophee"
  | "coeur"
  | "video"
  | "shorts"
  | "reglages"
  | "cadenas"
  | "compte";

/**
 * Une entrée du menu dans un espace. `cle` sert de repère aux parcours
 * (`lien-<cle>`) : elle ne change jamais. `libelle`, s'il manque, est celui du
 * module ; `aussi` : les autres écrans qui gardent la ligne allumée.
 */
export type EntreeModule = {
  readonly cle: string;
  readonly href: string;
  readonly libelle?: string;
  readonly aussi?: readonly string[];
};

export type Verrou = "toujours" | "jamais";

export type DefinitionModule = {
  readonly id: IdModule;
  /** Le nom du module dans la grille (et dans le menu, si l'entrée n'en a pas). */
  readonly libelle: string;
  readonly icone: CleIconeModule;
  /**
   * Les débuts d'adresse qui appartiennent au module, par espace. Le plus
   * long l'emporte (`moduleDuChemin`). Une adresse qu'aucun module ne possède
   * dans un espace n'est pas gardée par le registre (connexion, invitation…).
   */
  readonly routes: Partial<Record<Espace, readonly string[]>>;
  /** L'onglet de l'espace supporter qui porte ce module. */
  readonly ongletSupporter?: OngletSupporter;
  /** Un module qui n'est qu'un onglet d'un autre (`/quete?onglet=sante`). */
  readonly ongletDe?: { readonly module: IdModule; readonly onglet: string };
  /** L'entrée du menu du cercle XI, par interface. Absente : pas dans ce menu. */
  readonly entrees?: Partial<Record<EspaceMenu, EntreeModule>>;
  /** Rangé dans la rangée « Statistiques du club » du staff (D98). */
  readonly rangeeStatistiques?: true;
  /** Les colonnes que les règles et l'accès d'aujourd'hui permettent. */
  readonly plafond: readonly Colonne[];
  /** Ouvert à l'installation : aujourd'hui, le plafond (rien ne change). */
  readonly parDefaut: readonly Colonne[];
  /** Les cases grisées. */
  readonly verrous?: Partial<Record<Colonne, Verrou>>;
  /** Pourquoi la case est grisée (un texte de `textes.autorisations.raisons`). */
  readonly raisonVerrou?: Partial<Record<Colonne, string>>;
  /** Réglages, Shorts du club, Autorisations : le responsable seul, hors grille. */
  readonly responsableSeul?: true;
  /** Pas une ligne de la grille (Créer un club : pour qui n'a pas de club). */
  readonly horsGrille?: true;
};

// ---------------------------------------------------------------------------
// Le tableau
// ---------------------------------------------------------------------------

const M = textes.menu;
const A = textes.autorisations;

/** Une entrée d'onglet du supporter : `/supporter?onglet=…`, `/supporter` fait le relais. */
function entreeSupporter(onglet: OngletSupporter, libelle: string): EntreeModule {
  return { cle: `supporter-${onglet}`, href: `/supporter?onglet=${onglet}`, libelle };
}

const PARTOUT = ["entraineur", "joueur", "supporter"] as const satisfies readonly Colonne[];
const CLUB = ["entraineur", "joueur"] as const satisfies readonly Colonne[];

/**
 * L'ORDRE compte : c'est celui de chaque menu (filtré par espace) et de la
 * grille. Il reproduit les menus d'avant le registre, entrée pour entrée :
 *  - staff : Accueil, Effectif, Statistiques, Actus, Entraînement,
 *    Évaluations, Quête, Labo, (responsable :) Shorts du club, Réglages ;
 *  - joueur : Accueil, Calendrier, Classement, Entraînement, Évolution, Quête ;
 *  - supporter : Mon club, Actus, Matchs, Classement, Le club, Mon compte ;
 *  - sans club : Accueil, Créer un club, Labo.
 */
export const MODULES: readonly DefinitionModule[] = [
  {
    id: "accueil",
    libelle: M.accueil,
    icone: "maison",
    // Pour le supporter, l'accueil est l'onglet « Mon club » ; `/supporter`
    // et `/supporter/choisir` sont la porte de son espace.
    routes: { staff: ["/accueil"], joueur: ["/accueil"], supporter: ["/supporter"] },
    ongletSupporter: "accueil",
    entrees: {
      staff: { cle: "accueil", href: "/accueil" },
      joueur: { cle: "accueil", href: "/accueil" },
      "sans-club": { cle: "accueil", href: "/accueil" },
      supporter: entreeSupporter("accueil", M.supporterAccueil),
    },
    plafond: PARTOUT,
    parDefaut: PARTOUT,
    verrous: { entraineur: "toujours", joueur: "toujours", supporter: "toujours" },
    raisonVerrou: {
      entraineur: A.raisons.toujoursOuvert,
      joueur: A.raisons.toujoursOuvert,
      supporter: A.raisons.toujoursOuvert,
    },
  },
  {
    // Pour qui est connecté sans club : jamais une ligne de la grille.
    id: "creer-club",
    libelle: M.creerClub,
    icone: "ajouter-club",
    routes: {},
    entrees: { "sans-club": { cle: "creer-club", href: "/club/nouveau" } },
    plafond: [],
    parDefaut: [],
    horsGrille: true,
  },
  {
    id: "effectif",
    libelle: M.effectif,
    icone: "maillot",
    routes: { staff: ["/effectif", "/joueurs"] },
    entrees: { staff: { cle: "effectif", href: "/effectif", aussi: ["/joueurs"] } },
    plafond: ["entraineur"],
    parDefaut: ["entraineur"],
  },
  {
    // D98 : pour le staff, « Statistiques » range aussi le calendrier et le
    // classement : la ligne du menu reste allumée sur ces écrans.
    id: "statistiques",
    libelle: M.statistiques,
    icone: "graphique",
    routes: { staff: ["/statistiques"] },
    entrees: {
      staff: {
        cle: "statistiques",
        href: "/statistiques",
        aussi: ["/calendrier", "/evenements", "/classement"],
      },
    },
    rangeeStatistiques: true,
    plafond: ["entraineur"],
    parDefaut: ["entraineur"],
  },
  {
    // Écrites par le staff (D96), lues par les supporters (D88).
    id: "actus",
    libelle: M.actus,
    icone: "journal",
    routes: { staff: ["/club/actus"] },
    ongletSupporter: "actus",
    entrees: {
      staff: { cle: "actus", href: "/club/actus" },
      supporter: entreeSupporter("actus", M.supporterActus),
    },
    plafond: ["entraineur", "supporter"],
    parDefaut: ["entraineur", "supporter"],
  },
  {
    // Les anciens onglets Résultats et Calendrier du supporter, fusionnés.
    id: "matchs",
    libelle: A.libelles.matchs,
    icone: "ballon",
    routes: {},
    ongletSupporter: "matchs",
    entrees: { supporter: entreeSupporter("matchs", A.libelles.matchs) },
    plafond: ["supporter"],
    parDefaut: ["supporter"],
  },
  {
    id: "calendrier",
    libelle: M.calendrier,
    icone: "calendrier",
    routes: { staff: ["/calendrier", "/evenements"], joueur: ["/calendrier", "/evenements"] },
    entrees: { joueur: { cle: "calendrier", href: "/calendrier", aussi: ["/evenements"] } },
    rangeeStatistiques: true,
    plafond: CLUB,
    parDefaut: CLUB,
  },
  {
    // Recopié de la FFF par le responsable (D85) : tout le club le voit.
    id: "classement",
    libelle: M.classement,
    icone: "classement",
    routes: { staff: ["/classement"], joueur: ["/classement"] },
    ongletSupporter: "classement",
    entrees: {
      joueur: { cle: "classement", href: "/classement" },
      supporter: entreeSupporter("classement", M.supporterClassement),
    },
    rangeeStatistiques: true,
    plafond: PARTOUT,
    parDefaut: PARTOUT,
  },
  {
    // La fiche publique du club, onglet « Le club » du supporter.
    id: "fiche-club",
    libelle: A.libelles.ficheClub,
    icone: "bouclier",
    routes: {},
    ongletSupporter: "club",
    entrees: { supporter: entreeSupporter("club", M.supporterClub) },
    plafond: ["supporter"],
    parDefaut: ["supporter"],
  },
  {
    id: "entrainement",
    libelle: M.entrainement,
    icone: "plot",
    routes: { staff: ["/entrainement"], joueur: ["/entrainement"] },
    entrees: {
      staff: { cle: "entrainement", href: "/entrainement" },
      joueur: { cle: "entrainement", href: "/entrainement" },
    },
    plafond: CLUB,
    parDefaut: CLUB,
  },
  {
    // D97 : l'écran Évaluations ne garde que les tests.
    id: "evaluations",
    libelle: M.evaluations,
    icone: "presse-papiers",
    routes: { staff: ["/evaluations", "/ateliers"] },
    entrees: {
      staff: {
        cle: "evaluations",
        href: "/evaluations/tests",
        aussi: ["/evaluations", "/ateliers"],
      },
    },
    plafond: ["entraineur"],
    parDefaut: ["entraineur"],
  },
  {
    // L'espace du joueur (D78). Sa fiche (`/joueurs/<la sienne>`, « Mes
    // résultats ») lui appartient dans l'espace joueur : il y arrive depuis
    // l'accueil, Évolution et le classement de la Quête.
    id: "evolution",
    libelle: textes.evolution.module,
    icone: "courbe",
    routes: { joueur: ["/evolution", "/joueurs"] },
    entrees: { joueur: { cle: "evolution", href: "/evolution", libelle: M.evolution } },
    plafond: ["joueur"],
    parDefaut: ["joueur"],
  },
  {
    // Le staff n'y voit que les exercices et le guide, jamais la quête d'un joueur (D79).
    id: "quete",
    libelle: textes.quete.module,
    icone: "trophee",
    routes: { staff: ["/quete"], joueur: ["/quete"] },
    entrees: {
      staff: { cle: "quete", href: "/quete", libelle: M.quete },
      joueur: { cle: "quete", href: "/quete", libelle: M.quete },
    },
    plafond: CLUB,
    parDefaut: CLUB,
  },
  {
    // Un onglet de la Quête, au joueur seul (D83, D84) : jamais au staff,
    // pas même au responsable.
    id: "sante",
    libelle: A.libelles.sante,
    icone: "coeur",
    routes: {},
    ongletDe: { module: "quete", onglet: "sante" },
    plafond: ["joueur"],
    parDefaut: ["joueur"],
    verrous: { entraineur: "jamais" },
    raisonVerrou: { entraineur: A.raisons.santeJamaisAuStaff },
  },
  {
    // La page reste ouverte aux visiteurs (refusé de la fermer, 10 déc.) :
    // le registre ne la possède que dans l'espace du staff.
    id: "labo",
    libelle: M.labo,
    icone: "video",
    routes: { staff: ["/labo"] },
    entrees: {
      staff: { cle: "labo", href: "/labo/video" },
      "sans-club": { cle: "labo", href: "/labo/video" },
    },
    plafond: ["entraineur"],
    parDefaut: ["entraineur"],
  },
  {
    // La page `/shorts` (D89, D92), ouverte par l'icône en haut à droite :
    // pas d'entrée de menu.
    id: "shorts",
    libelle: A.libelles.shorts,
    icone: "shorts",
    routes: { staff: ["/shorts"], joueur: ["/shorts"], supporter: ["/shorts"] },
    plafond: PARTOUT,
    parDefaut: PARTOUT,
  },
  {
    id: "shorts-club",
    libelle: M.shorts,
    icone: "shorts",
    routes: { staff: ["/club/shorts"] },
    entrees: { staff: { cle: "shorts", href: "/club/shorts" } },
    plafond: [],
    parDefaut: [],
    verrous: { entraineur: "jamais" },
    raisonVerrou: { entraineur: A.raisons.responsableSeul },
    responsableSeul: true,
  },
  {
    id: "reglages",
    libelle: M.parametres,
    icone: "reglages",
    routes: { staff: ["/club/parametres"] },
    entrees: { staff: { cle: "parametres", href: "/club/parametres" } },
    plafond: [],
    parDefaut: [],
    verrous: { entraineur: "jamais" },
    raisonVerrou: { entraineur: A.raisons.responsableSeul },
    responsableSeul: true,
  },
  {
    // Un onglet de Réglages, relié depuis Réglages : pas d'entrée de menu.
    id: "autorisations",
    libelle: A.libelles.autorisations,
    icone: "cadenas",
    routes: { staff: ["/club/autorisations"] },
    plafond: [],
    parDefaut: [],
    verrous: { entraineur: "jamais" },
    raisonVerrou: { entraineur: A.raisons.responsableSeul },
    responsableSeul: true,
  },
  {
    id: "compte-supporter",
    libelle: A.libelles.compteSupporter,
    icone: "compte",
    routes: { supporter: ["/supporter/compte"] },
    entrees: { supporter: { cle: "supporter-compte", href: "/supporter/compte", libelle: M.supporterCompte } },
    plafond: ["supporter"],
    parDefaut: ["supporter"],
    verrous: { supporter: "toujours" },
    raisonVerrou: { supporter: A.raisons.compteToujours },
  },
];

// ---------------------------------------------------------------------------
// Les questions
// ---------------------------------------------------------------------------

const PAR_ID: ReadonlyMap<string, DefinitionModule> = new Map(
  MODULES.map((definition) => [definition.id, definition])
);

/** Le definition de cet identifiant, ou `null` (identifiant inconnu, venu d'ailleurs). */
export function moduleParId(id: string): DefinitionModule | null {
  return PAR_ID.get(id) ?? null;
}

export function estIdModule(id: string): id is IdModule {
  return PAR_ID.has(id);
}

export function estColonne(valeur: string): valeur is Colonne {
  return (COLONNES as readonly string[]).includes(valeur);
}

/** L'adresse sans `?…` ni `#…`. */
function sansRequete(chemin: string): string {
  const fin = chemin.search(/[?#]/u);
  return fin === -1 ? chemin : chemin.slice(0, fin);
}

/** `/evaluations/tests` est sous `/evaluations` ; `/evaluationsX` ne l'est pas. */
export function estSous(chemin: string, prefixe: string): boolean {
  const propre = sansRequete(chemin);
  return propre === prefixe || propre.startsWith(`${prefixe}/`);
}

/**
 * Parmi des préfixes, le plus long qui couvre l'adresse, ou `null`. Exporté
 * pour être testé seul : c'est la règle « le plus long l'emporte ».
 */
export function plusLongPrefixe(chemin: string, prefixes: readonly string[]): string | null {
  let meilleur: string | null = null;
  for (const prefixe of prefixes) {
    if (estSous(chemin, prefixe) && (meilleur === null || prefixe.length > meilleur.length)) {
      meilleur = prefixe;
    }
  }
  return meilleur;
}

/**
 * Le definition qui possède cette adresse dans cet espace (le préfixe le plus
 * long l'emporte), ou `null` si aucun ne la possède. La chaîne de requête est
 * ignorée : les onglets (`?onglet=sante`, onglets du supporter) se lisent à
 * part (`ongletDe`, `moduleDeLOngletSupporter`).
 *
 * Une même adresse peut appartenir à deux modules dans deux espaces :
 * `/joueurs/<id>` est l'Effectif pour le staff, l'Évolution pour le joueur.
 */
export function moduleDuChemin(chemin: string, espace: Espace): DefinitionModule | null {
  let trouve: DefinitionModule | null = null;
  let longueur = -1;
  for (const definition of MODULES) {
    const prefixe = plusLongPrefixe(chemin, definition.routes[espace] ?? []);
    if (prefixe !== null && prefixe.length > longueur) {
      trouve = definition;
      longueur = prefixe.length;
    }
  }
  return trouve;
}

/** Le definition d'un onglet du supporter (les anciens noms d'onglets sont compris). */
export function moduleDeLOngletSupporter(onglet: string): DefinitionModule | null {
  const nom = ANCIENS_ONGLETS_SUPPORTER[onglet] ?? onglet;
  return MODULES.find((definition) => definition.ongletSupporter === nom) ?? null;
}

/** La colonne d'un rôle ; le responsable est l'Admin. */
export function colonneDuRole(role: RoleModule): Colonne | Admin {
  return role === "responsable" ? "admin" : role;
}

/** L'espace d'un rôle : le responsable et les entraîneurs sont le staff. */
export function espaceDuRole(role: RoleModule): Espace {
  return role === "responsable" || role === "entraineur" ? "staff" : role;
}

/** La clé d'une case fermée, telle qu'on la range dans un `Set` : `effectif:joueur`. */
export function cleFermeture(id: string, colonne: Colonne): string {
  return `${id}:${colonne}`;
}

/** Les cases fermées : les lignes de `modules_fermes`, ou un `Set` de `cleFermeture`. */
export type Fermes = readonly { module: string; role: Colonne }[] | ReadonlySet<string>;

function enEnsemble(fermes: Fermes): ReadonlySet<string> {
  if (fermes instanceof Set) return fermes;
  return new Set(
    (fermes as readonly { module: string; role: Colonne }[]).map((ligne) =>
      cleFermeture(ligne.module, ligne.role)
    )
  );
}

/**
 * Ce qu'une case de la grille peut être :
 *  - `modifiable` : une case à cocher ;
 *  - `toujours` / `jamais` : grisée, avec sa raison ;
 *  - `sans-objet` : le definition n'existe pas dans cet espace.
 */
export type EtatCase = "modifiable" | Verrou | "sans-objet";

export function etatCase(definition: DefinitionModule, colonne: Colonne): EtatCase {
  const verrou = definition.verrous?.[colonne];
  if (verrou !== undefined) return verrou;
  if (definition.responsableSeul === true || !definition.plafond.includes(colonne)) return "sans-objet";
  return "modifiable";
}

/** La grille ne bascule que les cases modifiables (`basculerModule` le revérifie). */
export function peutBasculer(id: string, colonne: string): boolean {
  const trouve = moduleParId(id);
  return trouve !== null && estColonne(colonne) && etatCase(trouve, colonne) === "modifiable";
}

/**
 * Le responsable (Admin) voit tous les modules, quoi qu'on ait fermé, sauf
 * ceux qu'une règle refuse à tout le staff (Santé, D83) : un verrou `jamais`
 * sur la colonne Staff qui n'est pas un « responsable seul ».
 */
function ouvertAuResponsable(definition: DefinitionModule): boolean {
  return definition.responsableSeul === true || definition.verrous?.entraineur !== "jamais";
}

/**
 * Le definition est-il ouvert à cette colonne (ou à l'Admin), compte tenu des
 * cases fermées par le responsable ? Hors plafond : fermé ; verrou
 * `toujours` : ouvert quoi qu'on ait fermé ; verrou `jamais` : fermé.
 */
export function moduleOuvert(
  definition: DefinitionModule,
  qui: Colonne | Admin,
  fermes: Fermes = []
): boolean {
  if (qui === "admin") return ouvertAuResponsable(definition);
  const verrou = definition.verrous?.[qui];
  if (verrou === "toujours") return true;
  if (verrou === "jamais") return false;
  if (definition.responsableSeul === true || !definition.plafond.includes(qui)) return false;
  return !enEnsemble(fermes).has(cleFermeture(definition.id, qui));
}

/** Tous les modules ouverts à cette colonne (ou à l'Admin), dans l'ordre du registre. */
export function modulesOuverts(qui: Colonne | Admin, fermes: Fermes = []): DefinitionModule[] {
  const ensemble = enEnsemble(fermes);
  return MODULES.filter((definition) => moduleOuvert(definition, qui, ensemble));
}

/**
 * Les modules du menu d'une interface, dans l'ordre du menu. `qui` vaut
 * `null` pour qui n'a pas de club (`sans-club`) : rien ne s'y ferme.
 */
export function modulesDuMenu(
  espace: EspaceMenu,
  qui: Colonne | Admin | null,
  fermes: Fermes = []
): DefinitionModule[] {
  const ensemble = enEnsemble(fermes);
  return MODULES.filter(
    (definition) =>
      definition.entrees?.[espace] !== undefined &&
      (qui === null || moduleOuvert(definition, qui, ensemble))
  );
}

/** Les écrans de la rangée « Statistiques du club » du staff (D98), ouverts. */
export function modulesDeLaRangeeStatistiques(
  qui: Colonne | Admin,
  fermes: Fermes = []
): DefinitionModule[] {
  const ensemble = enEnsemble(fermes);
  return MODULES.filter(
    (definition) => definition.rangeeStatistiques === true && moduleOuvert(definition, qui, ensemble)
  );
}

/** Les lignes de la grille Autorisations, dans l'ordre du registre. */
export function modulesDeLaGrille(): DefinitionModule[] {
  return MODULES.filter((definition) => definition.horsGrille !== true);
}
