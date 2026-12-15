/**
 * Dépôt du centre d'évaluation : le seul endroit qui parle à `protocoles`,
 * `journees_eval`, `ateliers`, `tentatives` et `videos_mesure`.
 *
 * Même discipline que partout : les filtres servent à choisir QUOI afficher,
 * la RLS décide de ce qu'on a le droit de voir. Et aucune de ces fonctions ne
 * calcule une note : il n'y en a pas.
 */

import { cache } from "react";

import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { lireToutesLesLignes } from "@/lib/supabase/pages";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";

import type { MesureEnCours } from "./mesurer";
import {
  type Atelier,
  type Groupe,
  type Journee,
  type Methode,
  type Protocole,
  type RangJoueur,
  type Sens,
  type Source,
  type StatutJournee,
  type Tentative,
  type TypeJournee,
  type VideoMesure,
} from "./types";

// ---------------------------------------------------------------------------
// Formes brutes et traductions
// ---------------------------------------------------------------------------

type LigneProtocole = {
  id: string;
  club_id: string;
  nom: string;
  version: number;
  dimension: string;
  materiel: string | null;
  consignes: string | null;
  nb_tentatives: number;
  unite: string;
  sens: Sens;
  methode: Methode;
  decimales: number;
  erreur_type: string | number;
  erreur_type_mesuree: boolean;
  verrouille: boolean;
  remplace_par: string | null;
  catalogue_code: string | null;
};

type LigneJournee = {
  id: string;
  club_id: string;
  libelle: string;
  date: string;
  lieu: string | null;
  conditions: string | null;
  type: TypeJournee;
  statut: StatutJournee;
  publiee_le: string | null;
};

type LigneAtelier = {
  id: string;
  club_id: string;
  journee_id: string;
  protocole_id: string;
  evaluateur_id: string | null;
  groupe: Groupe;
};

type LigneTentative = {
  id: string;
  atelier_id: string;
  joueur_id: string;
  adversaire_id: string | null;
  valeur_brute: string | number;
  horodatage: string;
  valide: boolean;
  motif_invalide: string | null;
  source: Source;
};

type LigneVideo = {
  id: string;
  tentative_id: string;
  chemin_fichier: string;
  fps_reel: string | number;
  image_depart: number;
  image_arrivee: number;
};

const COLONNES_PROTOCOLE =
  "id, club_id, nom, version, dimension, materiel, consignes, nb_tentatives, unite, " +
  "sens, methode, decimales, erreur_type, erreur_type_mesuree, verrouille, " +
  "remplace_par, catalogue_code";

const COLONNES_JOURNEE =
  "id, club_id, libelle, date, lieu, conditions, type, statut, publiee_le";

const COLONNES_ATELIER = "id, club_id, journee_id, protocole_id, evaluateur_id, groupe";

const COLONNES_TENTATIVE =
  "id, atelier_id, joueur_id, adversaire_id, valeur_brute, horodatage, valide, " +
  "motif_invalide, source";

const COLONNES_VIDEO =
  "id, tentative_id, chemin_fichier, fps_reel, image_depart, image_arrivee";

/**
 * PostgreSQL rend un `numeric` en texte pour ne pas perdre de précision ;
 * supabase-js le laisse tel quel. Une mesure qui arriverait en `"4.21"` et
 * serait comparée comme texte classerait « 10,5 » avant « 9,8 » : on convertit
 * ici, une fois pour toutes.
 */
function enNombre(valeur: string | number): number {
  return typeof valeur === "number" ? valeur : Number(valeur);
}

/** Ce qu'on attend d'une écriture une fois la table choisie : `.from("…").update({…})`… */
type Base = Awaited<ReturnType<typeof clientServeur>>;
type Reponse<T> = PromiseLike<{ data: T | null; error: Parameters<typeof leverSiErreur>[0] }>;
type Ecriture = {
  eq(colonne: "id", valeur: string): { select(colonnes: "id"): Reponse<unknown[]> };
};
type Insertion = { select(colonnes: "id"): { single(): Reponse<{ id: string }> } };

/**
 * Une écriture qui ne touche AUCUNE ligne est un refus, pas un succès.
 *
 * C'est le piège central de PostgreSQL avec la RLS : quand une politique filtre
 * en `using`, la ligne devient simplement invisible. L'`update` porte sur zéro
 * ligne, **aucune erreur n'est levée**, et l'écran enchaînait sur
 * « Enregistré ». Un éducateur voyait sa correction acceptée alors que rien
 * n'avait bougé — et rien n'entrait dans le journal d'audit non plus.
 *
 * Toutes les modifications et suppressions de ce dépôt passent donc par ici :
 * la ligne `id` est demandée en retour, et son absence est un refus.
 */
async function ecrireUneLigne(id: string, ecriture: (base: Base) => Ecriture): Promise<void> {
  const { data, error } = await ecriture(await clientServeur()).eq("id", id).select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

/** Insère une ligne et rend son identifiant. */
async function insererUneLigne(ecriture: (base: Base) => Insertion): Promise<string> {
  const { data, error } = await ecriture(await clientServeur()).select("id").single();
  leverSiErreur(error);
  if (data === null) throw new ErreurBase("INATTENDUE");
  return data.id;
}

function enProtocole(ligne: LigneProtocole): Protocole {
  return {
    id: ligne.id,
    clubId: ligne.club_id,
    nom: ligne.nom,
    version: ligne.version,
    dimension: ligne.dimension,
    materiel: ligne.materiel,
    consignes: ligne.consignes,
    nbTentatives: ligne.nb_tentatives,
    unite: ligne.unite,
    sens: ligne.sens,
    methode: ligne.methode,
    decimales: ligne.decimales,
    erreurType: enNombre(ligne.erreur_type),
    erreurTypeMesuree: ligne.erreur_type_mesuree,
    verrouille: ligne.verrouille,
    remplacePar: ligne.remplace_par,
    catalogueCode: ligne.catalogue_code,
  };
}

function enJournee(ligne: LigneJournee): Journee {
  return {
    id: ligne.id,
    clubId: ligne.club_id,
    libelle: ligne.libelle,
    date: ligne.date,
    lieu: ligne.lieu,
    conditions: ligne.conditions,
    type: ligne.type,
    statut: ligne.statut,
    publieeLe: ligne.publiee_le,
  };
}

function enTentative(ligne: LigneTentative): Tentative {
  return {
    id: ligne.id,
    atelierId: ligne.atelier_id,
    joueurId: ligne.joueur_id,
    adversaireId: ligne.adversaire_id,
    valeurBrute: enNombre(ligne.valeur_brute),
    horodatage: ligne.horodatage,
    valide: ligne.valide,
    motifInvalide: ligne.motif_invalide,
    source: ligne.source,
  };
}

// ---------------------------------------------------------------------------
// Évaluations, onglet « Tests » (D74)
// ---------------------------------------------------------------------------

export type SaisieProtocole = {
  nom: string;
  dimension: string;
  unite: string;
  sens: Sens;
  methode: Methode;
  nbTentatives: number;
  decimales: number;
  erreurType: number;
  erreurTypeMesuree: boolean;
  materiel: string | null;
  consignes: string | null;
};

/**
 * Quels protocoles ont déjà SERVI à mesurer.
 *
 * C'est cette information, et non le drapeau `verrouille`, qui décide de ce que
 * l'écran propose — parce que c'est elle que la base regarde
 * (`proteger_protocole_utilise`). Brancher l'écran sur `verrouille` avait créé
 * une impasse : rien ne posait ce drapeau, donc « créer la version suivante »
 * et « noter l'erreur type mesurée » n'apparaissaient jamais, alors que ce sont
 * les deux seuls gestes encore permis sur un test qui a servi (EVAL-F02, D50).
 */
export async function protocolesUtilises(clubId: string): Promise<Set<string>> {
  const supabase = await clientServeur();
  const { data: ateliers } = await supabase
    .from("ateliers")
    .select("id, protocole_id")
    .eq("club_id", clubId)
    .returns<{ id: string; protocole_id: string }[]>();

  const lignes = ateliers ?? [];
  if (lignes.length === 0) return new Set();

  const { data: tentatives } = await supabase
    .from("tentatives")
    .select("atelier_id")
    .in(
      "atelier_id",
      lignes.map((ligne) => ligne.id)
    )
    .returns<{ atelier_id: string }[]>();

  const protocoleDe = new Map(lignes.map((ligne) => [ligne.id, ligne.protocole_id]));
  const utilises = new Set<string>();
  for (const tentative of tentatives ?? []) {
    const protocole = protocoleDe.get(tentative.atelier_id);
    if (protocole !== undefined) utilises.add(protocole);
  }
  return utilises;
}

/** `cache` : lus une fois par requête, même demandés par plusieurs lectures (D120). */
export const listerProtocoles = cache(async function listerProtocoles(
  clubId: string
): Promise<{ protocoles: Protocole[]; basePasAJour: boolean }> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("protocoles")
    .select(COLONNES_PROTOCOLE)
    .eq("club_id", clubId)
    .order("nom", { ascending: true })
    .order("version", { ascending: false })
    .returns<LigneProtocole[]>();

  if (tableAbsente(error)) return { protocoles: [], basePasAJour: true };
  leverSiErreur(error);
  return { protocoles: (data ?? []).map(enProtocole), basePasAJour: false };
});

export async function lireProtocole(id: string, clubId: string): Promise<Protocole | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("protocoles")
    .select(COLONNES_PROTOCOLE)
    .eq("id", id)
    .eq("club_id", clubId)
    .maybeSingle<LigneProtocole>();

  leverSiErreur(error);
  return data === null ? null : enProtocole(data);
}

/** Un nouveau test (version 1), ou la version suivante d'un test qui a servi. */
export async function creerProtocole(
  clubId: string,
  saisie: SaisieProtocole,
  version = 1
): Promise<string> {
  return insererUneLigne((base) =>
    base.from("protocoles").insert({
      club_id: clubId,
      nom: saisie.nom,
      version,
      dimension: saisie.dimension,
      unite: saisie.unite,
      sens: saisie.sens,
      methode: saisie.methode,
      nb_tentatives: saisie.nbTentatives,
      decimales: saisie.decimales,
      erreur_type: saisie.erreurType,
      erreur_type_mesuree: saisie.erreurTypeMesuree,
      materiel: saisie.materiel,
      consignes: saisie.consignes,
    })
  );
}

export async function modifierProtocole(id: string, saisie: SaisieProtocole): Promise<void> {
  await ecrireUneLigne(id, (base) =>
    base.from("protocoles").update({
      nom: saisie.nom,
      dimension: saisie.dimension,
      unite: saisie.unite,
      sens: saisie.sens,
      methode: saisie.methode,
      nb_tentatives: saisie.nbTentatives,
      decimales: saisie.decimales,
      erreur_type: saisie.erreurType,
      erreur_type_mesuree: saisie.erreurTypeMesuree,
      materiel: saisie.materiel,
      consignes: saisie.consignes,
    })
  );
}

/**
 * La nouvelle version d'un protocole (EVAL-F02).
 *
 * On ne modifie pas un protocole qui a servi : on en crée une version, et
 * l'ancienne se verrouille en pointant vers elle. Les mesures déjà prises
 * restent attachées à la version avec laquelle elles ont été prises — et on ne
 * compare JAMAIS deux versions entre elles.
 */
export async function creerVersionSuivante(id: string, clubId: string): Promise<string> {
  const source = await lireProtocole(id, clubId);
  if (source === null) throw new ErreurBase("ACCES_REFUSE");

  const nouvelle = await creerProtocole(clubId, source, source.version + 1);

  // L'ancienne version se ferme en désignant celle qui la remplace. Si cette
  // écriture échoue, la nouvelle version existe quand même : c'est le bon sens
  // de l'échec — une version en trop se voit, une version perdue non.
  await fermerProtocole(id, nouvelle);
  return nouvelle;
}

export async function fermerProtocole(id: string, remplacePar: string): Promise<void> {
  await ecrireUneLigne(id, (base) =>
    base.from("protocoles").update({ verrouille: true, remplace_par: remplacePar })
  );
}

/**
 * L'erreur type passe d'estimée à MESURÉE (D50).
 *
 * C'est la seule modification qu'un protocole verrouillé accepte, et elle est
 * étroite : la base refuse de cocher « mesurée » sans changer la valeur, parce
 * que ce serait présenter une estimation comme un étalonnage (EVAL-F06).
 */
export async function mesurerErreurType(id: string, erreurType: number): Promise<void> {
  await ecrireUneLigne(id, (base) =>
    base.from("protocoles").update({ erreur_type: erreurType, erreur_type_mesuree: true })
  );
}

export async function supprimerProtocole(id: string): Promise<void> {
  await ecrireUneLigne(id, (base) => base.from("protocoles").delete());
}

// ---------------------------------------------------------------------------
// E09 — les journées d'évaluation
// ---------------------------------------------------------------------------

export type SaisieJournee = {
  libelle: string;
  date: string;
  type: TypeJournee;
  lieu: string | null;
  conditions: string | null;
};

/** `cache` : lues une fois par requête, même demandées par plusieurs lectures (D120). */
export const listerJournees = cache(async function listerJournees(
  clubId: string
): Promise<{ journees: Journee[]; basePasAJour: boolean }> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("journees_eval")
    .select(COLONNES_JOURNEE)
    .eq("club_id", clubId)
    .order("date", { ascending: false })
    .returns<LigneJournee[]>();

  if (tableAbsente(error)) return { journees: [], basePasAJour: true };
  leverSiErreur(error);
  return { journees: (data ?? []).map(enJournee), basePasAJour: false };
});

export async function lireJournee(id: string, clubId: string): Promise<Journee | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("journees_eval")
    .select(COLONNES_JOURNEE)
    .eq("id", id)
    .eq("club_id", clubId)
    .maybeSingle<LigneJournee>();

  leverSiErreur(error);
  return data === null ? null : enJournee(data);
}

export async function creerJournee(clubId: string, saisie: SaisieJournee): Promise<string> {
  return insererUneLigne((base) =>
    base.from("journees_eval").insert({
      club_id: clubId,
      libelle: saisie.libelle,
      date: saisie.date,
      type: saisie.type,
      lieu: saisie.lieu,
      conditions: saisie.conditions,
    })
  );
}

export async function modifierJournee(id: string, saisie: SaisieJournee): Promise<void> {
  await ecrireUneLigne(id, (base) =>
    base.from("journees_eval").update({
      libelle: saisie.libelle,
      date: saisie.date,
      type: saisie.type,
      lieu: saisie.lieu,
      conditions: saisie.conditions,
    })
  );
}

/**
 * Change le statut d'une journée. La date de publication est posée par la base
 * (déclencheur `dater_publication`) : elle ne s'écrit pas à la main, parce que
 * c'est la trace de « à partir de quand les joueurs ont vu leurs résultats ».
 */
export async function changerStatutJournee(id: string, statut: StatutJournee): Promise<void> {
  await ecrireUneLigne(id, (base) => base.from("journees_eval").update({ statut }));
}

/**
 * Supprime une journée, ses ateliers d'abord.
 *
 * Ce n'est pas un détail d'implémentation : le gel d'une journée publiée refuse
 * tout mouvement d'atelier, y compris celui d'une cascade, et une cascade
 * trouve la journée déjà partie — donc statut inconnu, donc refus. On retire
 * donc les ateliers pendant que la journée est encore là pour se faire lire.
 * Une journée qui porte des mesures ne part pas du tout : les tentatives
 * retiennent leur atelier (`on delete restrict`).
 */
export async function supprimerJournee(id: string): Promise<void> {
  const supabase = await clientServeur();
  const { error: erreurAteliers } = await supabase.from("ateliers").delete().eq("journee_id", id);
  leverSiErreur(erreurAteliers);

  await ecrireUneLigne(id, (base) => base.from("journees_eval").delete());
}

// ---------------------------------------------------------------------------
// Les ateliers
// ---------------------------------------------------------------------------

async function nomsDesComptes(identifiants: readonly string[]): Promise<Map<string, string>> {
  const utiles = [...new Set(identifiants)];
  if (utiles.length === 0) return new Map();

  const supabase = await clientServeur();
  // Un JOUEUR ne lit pas le profil des autres membres : la carte revient alors
  // vide, et l'écran dit « évaluateur non communiqué » plutôt que « personne ».
  const { data } = await supabase
    .from("profiles")
    .select("id, nom")
    .in("id", utiles)
    .returns<{ id: string; nom: string | null }[]>();

  return new Map((data ?? []).map((ligne) => [ligne.id, ligne.nom ?? ""]));
}

export async function listerAteliers(journeeId: string): Promise<Atelier[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("ateliers")
    .select(COLONNES_ATELIER)
    .eq("journee_id", journeeId)
    .order("groupe", { ascending: true })
    .returns<LigneAtelier[]>();
  leverSiErreur(error);

  return completerAteliers(data ?? []);
}

/**
 * Les ateliers demandés, quelle que soit leur journée (les résultats d'un joueur).
 *
 * Les tests du club sont lus EN MÊME TEMPS que les ateliers, pas après (D120).
 * Le nom de l'évaluateur n'est pas lu : aucun résultat d'un joueur ne l'affiche,
 * et un joueur ne peut pas le lire.
 */
export async function listerAteliersParIdentifiant(
  clubId: string,
  identifiants: readonly string[]
): Promise<Atelier[]> {
  if (identifiants.length === 0) return [];
  const supabase = await clientServeur();
  const [{ data, error }, { protocoles, basePasAJour }, personne] = await Promise.all([
    supabase
      .from("ateliers")
      .select(COLONNES_ATELIER)
      .eq("club_id", clubId)
      .in("id", [...new Set(identifiants)])
      .order("groupe", { ascending: true })
      .returns<LigneAtelier[]>(),
    listerProtocoles(clubId),
    personneConnectee(),
  ]);
  leverSiErreur(error);
  // Sans les tests, chaque atelier disparaîtrait de l'écran sans un mot.
  if (basePasAJour) throw new ErreurBase("BASE_PAS_A_JOUR");
  // Par nom de test : sans cela, la base rend les tests d'une même journée dans
  // l'ordre qu'elle veut, et il changeait d'une lecture à l'autre.
  return assemblerAteliers(data ?? [], protocoles, new Map(), personne?.id ?? null).sort(
    (a, b) =>
      a.protocoleNom.localeCompare(b.protocoleNom, "fr-FR") ||
      b.protocoleVersion - a.protocoleVersion
  );
}

/** Ajoute à chaque atelier son test et le nom de son évaluateur. */
async function completerAteliers(lignes: readonly LigneAtelier[]): Promise<Atelier[]> {
  if (lignes.length === 0) return [];
  const supabase = await clientServeur();

  const [{ data: protocoles, error }, noms, personne] = await Promise.all([
    supabase
      .from("protocoles")
      .select(COLONNES_PROTOCOLE)
      .in("id", [...new Set(lignes.map((ligne) => ligne.protocole_id))])
      .returns<LigneProtocole[]>(),
    nomsDesComptes(
      lignes
        .map((ligne) => ligne.evaluateur_id)
        .filter((valeur): valeur is string => valeur !== null)
    ),
    personneConnectee(),
  ]);
  // Sans les tests, chaque atelier disparaîtrait de l'écran sans un mot.
  leverSiErreur(error);
  return assemblerAteliers(lignes, (protocoles ?? []).map(enProtocole), noms, personne?.id ?? null);
}

/** Un atelier, son test et son évaluateur réunis. Sans son test, l'atelier n'est pas rendu. */
function assemblerAteliers(
  lignes: readonly LigneAtelier[],
  protocoles: readonly Protocole[],
  noms: ReadonlyMap<string, string>,
  moi: string | null
): Atelier[] {
  const parProtocole = new Map(protocoles.map((protocole) => [protocole.id, protocole]));
  return lignes.flatMap((ligne) => {
    const protocole = parProtocole.get(ligne.protocole_id);
    if (protocole === undefined) return [];
    return [
      {
        id: ligne.id,
        clubId: ligne.club_id,
        journeeId: ligne.journee_id,
        protocoleId: ligne.protocole_id,
        protocoleNom: protocole.nom,
        protocoleVersion: protocole.version,
        dimension: protocole.dimension,
        unite: protocole.unite,
        sens: protocole.sens,
        methode: protocole.methode,
        decimales: protocole.decimales,
        erreurType: protocole.erreurType,
        erreurTypeMesuree: protocole.erreurTypeMesuree,
        nbTentatives: protocole.nbTentatives,
        evaluateurId: ligne.evaluateur_id,
        evaluateurNom: ligne.evaluateur_id === null ? null : noms.get(ligne.evaluateur_id) ?? "",
        groupe: ligne.groupe,
        aMoi: moi !== null && ligne.evaluateur_id === moi,
      },
    ];
  });
}

export async function lireAtelier(id: string): Promise<Atelier | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("ateliers")
    .select("journee_id")
    .eq("id", id)
    .maybeSingle<{ journee_id: string }>();
  leverSiErreur(error);
  if (data === null) return null;

  const ateliers = await listerAteliers(data.journee_id);
  return ateliers.find((atelier) => atelier.id === id) ?? null;
}

export async function creerAtelier(
  clubId: string,
  journeeId: string,
  protocoleId: string,
  groupe: Groupe
): Promise<string> {
  return insererUneLigne((base) =>
    base
      .from("ateliers")
      .insert({ club_id: clubId, journee_id: journeeId, protocole_id: protocoleId, groupe })
  );
}

/**
 * Nomme l'évaluateur d'un atelier. Passe par la fonction de la base, et non
 * par une écriture de colonne : ce lien DONNE le droit de saisir et de lire les
 * résultats de l'atelier, donc seul le responsable le pose, et seulement sur un
 * entraîneur du club (D48).
 */
export async function nommerEvaluateur(
  atelierId: string,
  evaluateurId: string | null
): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("nommer_evaluateur", {
    p_atelier: atelierId,
    p_evaluateur: evaluateurId,
  });
  leverSiErreur(error);
}

export async function supprimerAtelier(id: string): Promise<void> {
  await ecrireUneLigne(id, (base) => base.from("ateliers").delete());
}

/** Les entraîneurs du club, pour choisir qui tient l'atelier. */
export async function listerEntraineurs(
  clubId: string
): Promise<{ userId: string; nom: string }[]> {
  const supabase = await clientServeur();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("adhesions")
    .select("user_id, debut, fin")
    .eq("club_id", clubId)
    .eq("role", "entraineur")
    .lte("debut", aujourdhui)
    .returns<{ user_id: string; debut: string; fin: string | null }[]>();
  leverSiErreur(error);

  const actifs = (data ?? []).filter((ligne) => ligne.fin === null || ligne.fin >= aujourdhui);
  const noms = await nomsDesComptes(actifs.map((ligne) => ligne.user_id));

  return actifs.map((ligne) => ({
    userId: ligne.user_id,
    nom: noms.get(ligne.user_id) ?? "",
  }));
}

// ---------------------------------------------------------------------------
// E10 et E11 — la saisie terrain, et le duel
// ---------------------------------------------------------------------------

export type SaisieMesure = {
  /** Généré par le téléphone (TRD §5) : le renvoi d'une mesure n'en crée pas deux. */
  id: string;
  atelierId: string;
  joueurId: string;
  adversaireId: string | null;
  valeur: number;
  source: Source;
  valide: boolean;
  motifInvalide: string | null;
  video: {
    chemin: string;
    fpsReel: number;
    imageDepart: number;
    imageArrivee: number;
  } | null;
};

/**
 * Enregistre une mesure, et sa vidéo s'il y en a une, en un seul appel.
 *
 * Pas par coquetterie : le garde-fou XI-03 vérifie à la FIN de la transaction
 * qu'un test vidéo porte bien sa vidéo. Deux écritures séparées, ce sont deux
 * transactions, et la première serait refusée faute de vidéo.
 */
export async function enregistrerMesure(saisie: SaisieMesure): Promise<string> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("enregistrer_mesure", {
    p_id: saisie.id,
    p_atelier: saisie.atelierId,
    p_joueur: saisie.joueurId,
    p_valeur: saisie.valeur,
    p_source: saisie.source,
    p_adversaire: saisie.adversaireId,
    p_valide: saisie.valide,
    p_motif: saisie.motifInvalide,
    p_video_chemin: saisie.video?.chemin ?? null,
    p_fps: saisie.video?.fpsReel ?? null,
    p_image_depart: saisie.video?.imageDepart ?? null,
    p_image_arrivee: saisie.video?.imageArrivee ?? null,
  });
  leverSiErreur(error);
  return typeof data === "string" ? data : saisie.id;
}

export async function corrigerTentative(
  id: string,
  valeur: number,
  valide: boolean,
  motifInvalide: string | null
): Promise<void> {
  await ecrireUneLigne(id, (base) =>
    base.from("tentatives").update({
      valeur_brute: valeur,
      valide,
      motif_invalide: valide ? null : motifInvalide,
    })
  );
}

export async function supprimerTentative(id: string): Promise<void> {
  const supabase = await clientServeur();
  /*
   * La vidéo d'abord, la mesure ensuite.
   *
   * La vidéo retient sa mesure (`on delete restrict`) pour la même raison que
   * la mesure retient son atelier : en cascade, le gel cherchait la journée via
   * une tentative déjà partie, ne trouvait pas son statut, et refusait — même
   * sur une journée en brouillon. Le bouton « Retirer » ne pouvait donc jamais
   * retirer une mesure vidéo, c'est-à-dire les tests sprint et détente.
   */
  const { error: erreurVideo } = await supabase
    .from("videos_mesure")
    .delete()
    .eq("tentative_id", id);
  leverSiErreur(erreurVideo);

  await ecrireUneLigne(id, (base) => base.from("tentatives").delete());
}

/**
 * Les tentatives d'un atelier — telles que la RLS les laisse voir.
 *
 * Un joueur n'en voit que les siennes, et seulement une fois la journée
 * publiée : ce n'est pas l'écran qui filtre, c'est la base.
 */
export async function listerTentatives(atelierId: string): Promise<Tentative[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("tentatives")
    .select(COLONNES_TENTATIVE)
    .eq("atelier_id", atelierId)
    .order("horodatage", { ascending: true })
    .returns<LigneTentative[]>();
  leverSiErreur(error);
  return (data ?? []).map(enTentative);
}

/**
 * Les tentatives d'UN joueur, toutes journées confondues, telles que la RLS les
 * laisse voir. Une seule lecture, au lieu d'une par atelier du club.
 */
export async function listerTentativesDuJoueur(
  clubId: string,
  joueurId: string
): Promise<Tentative[]> {
  const supabase = await clientServeur();
  const { data, error } = await lireToutesLesLignes((de, a) =>
    supabase
      .from("tentatives")
      .select(COLONNES_TENTATIVE)
      .eq("club_id", clubId)
      .eq("joueur_id", joueurId)
      .order("horodatage", { ascending: true })
      .order("id", { ascending: true })
      .range(de, a)
      .returns<LigneTentative[]>()
  );
  leverSiErreur(error);
  return data.map(enTentative);
}

/**
 * Les mesures lancées et pas encore publiées (D101) : une ligne par atelier
 * d'une journée non publiée, avec le nombre de joueurs déjà mesurés. C'est la
 * seule entrée vers la saisie depuis que l'onglet « Journées » n'existe plus.
 */
export async function listerMesuresEnCours(clubId: string): Promise<MesureEnCours[]> {
  const { journees } = await listerJournees(clubId);
  const ouvertes = journees.filter((journee) => journee.statut !== "publiee");
  const parJournee = await Promise.all(
    ouvertes.map(async (journee) => {
      const ateliers = await listerAteliers(journee.id);
      return Promise.all(
        ateliers.map(async (atelier): Promise<MesureEnCours> => {
          const tentatives = await listerTentatives(atelier.id);
          return {
            journeeId: journee.id,
            atelierId: atelier.id,
            date: journee.date,
            protocoleId: atelier.protocoleId,
            protocoleNom: atelier.protocoleNom,
            evaluateurId: atelier.evaluateurId,
            evaluateurNom: atelier.evaluateurNom,
            aMoi: atelier.aMoi,
            joueursMesures: new Set(tentatives.map((tentative) => tentative.joueurId)).size,
          };
        })
      );
    })
  );
  return parJournee.flat();
}

/** Les vidéos de ces tentatives, rangées par tentative. */
export async function listerVideos(
  tentatives: readonly Pick<Tentative, "id">[]
): Promise<Map<string, VideoMesure>> {
  if (tentatives.length === 0) return new Map();

  const supabase = await clientServeur();
  const { data } = await supabase
    .from("videos_mesure")
    .select(COLONNES_VIDEO)
    .in(
      "tentative_id",
      tentatives.map((tentative) => tentative.id)
    )
    .returns<LigneVideo[]>();

  return new Map(
    (data ?? []).map((ligne) => [
      ligne.tentative_id,
      {
        id: ligne.id,
        tentativeId: ligne.tentative_id,
        cheminFichier: ligne.chemin_fichier,
        fpsReel: enNombre(ligne.fps_reel),
        imageDepart: ligne.image_depart,
        imageArrivee: ligne.image_arrivee,
      },
    ])
  );
}

/** Journalise la consultation d'une vidéo (CLAUDE.md). */
export async function journaliserAccesVideo(videoId: string): Promise<void> {
  const supabase = await clientServeur();
  await supabase.rpc("journaliser_acces", { p_table: "videos_mesure", p_ligne: videoId });
}

// ---------------------------------------------------------------------------
// E12 et XI-01 — le rapport, et le rang
// ---------------------------------------------------------------------------

export type JoueurMesurable = {
  id: string;
  nom: string;
  numero: number | null;
  postes: string[];
  equipeId: string | null;
};

/**
 * Les joueurs que l'atelier concerne.
 *
 * Le découpage est par POSTE et porte sur tout le club (EVAL-F01, D51) : les
 * trois ateliers sont « gardiens et défenseurs », « milieux », « attaquants ».
 * L'équipe sert à afficher et à classer, pas à choisir qui vient.
 */
export async function listerJoueursDeLAtelier(clubId: string): Promise<JoueurMesurable[]> {
  const supabase = await clientServeur();
  const [{ data, error }, { data: rattachements, error: erreurRattachements }] = await Promise.all([
    supabase
      .from("joueurs")
      .select("id, prenom, nom, numero, postes")
      .eq("club_id", clubId)
      .order("nom", { ascending: true })
      .returns<
        { id: string; prenom: string; nom: string; numero: number | null; postes: string[] }[]
      >(),
    supabase
      .from("joueurs_equipes")
      .select("joueur_id, equipe_id, jusqu")
      .eq("club_id", clubId)
      .returns<{ joueur_id: string; equipe_id: string; jusqu: string | null }[]>(),
  ]);
  leverSiErreur(error);
  leverSiErreur(erreurRattachements);

  const joueurs = data ?? [];
  if (joueurs.length === 0) return [];

  const aujourdhui = aujourdhuiAParis();
  const parJoueur = new Map<string, string>();
  for (const ligne of rattachements ?? []) {
    if (ligne.jusqu !== null && ligne.jusqu < aujourdhui) continue;
    parJoueur.set(ligne.joueur_id, ligne.equipe_id);
  }

  return joueurs.map((joueur) => ({
    id: joueur.id,
    nom: `${joueur.prenom} ${joueur.nom}`,
    numero: joueur.numero,
    postes: joueur.postes,
    equipeId: parJoueur.get(joueur.id) ?? null,
  }));
}

/**
 * Le rang d'un joueur (XI-01), tel que la base le calcule.
 *
 * On passe par la fonction et non par un calcul côté écran : l'écran du joueur
 * n'a PAS les mesures des autres, et il ne doit pas les avoir. Le rang se
 * calcule donc là où les données sont — dans la base.
 */
export async function lireRang(atelierId: string, joueurId: string): Promise<RangJoueur | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("rang_du_joueur", {
    p_atelier: atelierId,
    p_joueur: joueurId,
  });

  if (error !== null) return null;
  const lignes = (data ?? []) as { rang: number; effectif: number; ex_aequo: boolean }[];
  const ligne = lignes[0];
  if (ligne === undefined) return null;
  return { rang: ligne.rang, effectif: ligne.effectif, exAequo: ligne.ex_aequo };
}

/**
 * Toutes les mesures prises avec UNE version d'un protocole, journée par
 * journée. Sert à lire une progression (E12) sans jamais traverser deux
 * versions : deux versions ne se comparent pas, et cette fonction ne peut pas
 * les mélanger puisqu'un `protocole_id` désigne une version.
 */
export async function listerMesuresDuProtocole(
  protocoleId: string
): Promise<{ joueurId: string; valeur: number; journeeId: string; date: string }[]> {
  const supabase = await clientServeur();
  const { data: ateliers, error } = await supabase
    .from("ateliers")
    .select("id, journee_id")
    .eq("protocole_id", protocoleId)
    .returns<{ id: string; journee_id: string }[]>();

  if (tableAbsente(error)) return [];
  leverSiErreur(error);

  const lignes = ateliers ?? [];
  if (lignes.length === 0) return [];

  const [{ data: tentatives, error: erreurTentatives }, { data: journees, error: erreurJournees }] =
    await Promise.all([
      lireToutesLesLignes((de, a) =>
        supabase
          .from("tentatives")
          .select("joueur_id, atelier_id, valeur_brute")
          .in(
            "atelier_id",
            lignes.map((ligne) => ligne.id)
          )
          .eq("valide", true)
          .order("horodatage", { ascending: true })
          .order("id", { ascending: true })
          .range(de, a)
          .returns<{ joueur_id: string; atelier_id: string; valeur_brute: string | number }[]>()
      ),
      supabase
        .from("journees_eval")
        .select("id, date")
        .in("id", [...new Set(lignes.map((ligne) => ligne.journee_id))])
        .returns<{ id: string; date: string }[]>(),
    ]);
  // Une lecture en échec n'est pas « première mesure » : l'écran le dit.
  leverSiErreur(erreurTentatives);
  leverSiErreur(erreurJournees);

  const dateDe = new Map((journees ?? []).map((ligne) => [ligne.id, ligne.date]));
  const journeeDe = new Map(lignes.map((ligne) => [ligne.id, ligne.journee_id]));

  return tentatives.flatMap((tentative) => {
    const journeeId = journeeDe.get(tentative.atelier_id);
    if (journeeId === undefined) return [];
    const date = dateDe.get(journeeId);
    if (date === undefined) return [];
    return [
      {
        joueurId: tentative.joueur_id,
        valeur: enNombre(tentative.valeur_brute),
        journeeId,
        date,
      },
    ];
  });
}

/**
 * Les dimensions que le club mesure, dans l'ordre alphabétique.
 *
 * Ce sont les axes du profil d'un joueur (`profil.ts`). Elles viennent de la
 * liste des tests : le club décide de ce qu'il mesure, l'application ne
 * lui impose pas une liste.
 */
export async function listerDimensionsDuClub(clubId: string): Promise<string[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("protocoles")
    .select("dimension")
    .eq("club_id", clubId)
    .returns<{ dimension: string }[]>();

  if (tableAbsente(error)) return [];
  leverSiErreur(error);

  return [...new Set((data ?? []).map((ligne) => ligne.dimension))].sort((a, b) =>
    a.localeCompare(b, "fr-FR")
  );
}
