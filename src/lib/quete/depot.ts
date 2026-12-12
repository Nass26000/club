/**
 * XI Quête sur la vraie base (D79, migration 0013).
 *
 * Tout est lu et écrit AVEC LES DROITS DE LA PERSONNE CONNECTÉE : les trois
 * tables sont privées au joueur (RLS). Aucune fonction ne prend l'identifiant
 * d'une personne : on ne lit que « mes » lignes.
 */

import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { adressesPhotos } from "@/lib/joueurs/depot";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";

import type { LigneBrute } from "./classement";

import {
  DEFIS_BONUS,
  type DefiBonus,
  type DonneesQuete,
  type JourneeQuete,
  type ResultatsTests,
  type StatutJournee,
  type TestQuete,
} from "./types";

export type LectureQuete = { etat: "base-pas-a-jour" } | { etat: "pret"; donnees: DonneesQuete };

type LigneProfil = { palier_depart: number; commence_le: string; visible_classement?: boolean };
type LigneTest = {
  id: string;
  fait_le: string;
  pompes: number;
  squats: number;
  gainage: number;
  saut: number;
  navette: number;
  course: number;
};
type LigneJournee = {
  id: string;
  jour: string;
  statut: StatutJournee;
  exercices: number[] | null;
  defis: string[] | null;
};

const estDefi = (valeur: string): valeur is DefiBonus =>
  (DEFIS_BONUS as readonly string[]).includes(valeur);

function enJournee(ligne: LigneJournee): JourneeQuete {
  return {
    id: ligne.id,
    jour: ligne.jour,
    statut: ligne.statut,
    exercices: ligne.exercices ?? [],
    defis: (ligne.defis ?? []).filter(estDefi),
  };
}

function enTest(ligne: LigneTest): TestQuete {
  return {
    id: ligne.id,
    jour: ligne.fait_le,
    resultats: {
      pompes: ligne.pompes,
      squats: ligne.squats,
      gainage: ligne.gainage,
      saut: ligne.saut,
      navette: ligne.navette,
      course: ligne.course,
    },
  };
}

/** Le profil, avec le choix d'apparaître au classement si la 0014 est jouée. */
async function lireProfil(clubId: string) {
  const supabase = await clientServeur();
  const complet = await supabase
    .from("quete_profils")
    .select("palier_depart, commence_le, visible_classement")
    .eq("club_id", clubId)
    .returns<LigneProfil[]>();
  if (!colonneAbsente(complet.error)) return complet;
  return supabase
    .from("quete_profils")
    .select("palier_depart, commence_le")
    .eq("club_id", clubId)
    .returns<LigneProfil[]>();
}

export async function lireQuete(clubId: string): Promise<LectureQuete> {
  const supabase = await clientServeur();
  const [profils, tests, journees] = await Promise.all([
    lireProfil(clubId),
    supabase
      .from("quete_tests")
      .select("id, fait_le, pompes, squats, gainage, saut, navette, course")
      .eq("club_id", clubId)
      .order("fait_le", { ascending: true })
      .returns<LigneTest[]>(),
    supabase
      .from("quete_journees")
      .select("id, jour, statut, exercices, defis")
      .eq("club_id", clubId)
      .order("jour", { ascending: true })
      .returns<LigneJournee[]>(),
  ]);
  for (const reponse of [profils, tests, journees]) {
    if (tableAbsente(reponse.error)) return { etat: "base-pas-a-jour" };
    leverSiErreur(reponse.error);
  }
  const profil = profils.data?.[0];
  return {
    etat: "pret",
    donnees: {
      profil:
        profil === undefined
          ? null
          : {
              palierDepart: profil.palier_depart,
              commenceLe: profil.commence_le,
              ...(profil.visible_classement === undefined
                ? {}
                : { visibleClassement: profil.visible_classement }),
            },
      tests: (tests.data ?? []).map(enTest),
      journees: (journees.data ?? []).map(enJournee),
    },
  };
}

export async function creerProfil(clubId: string, palierDepart: number): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase
    .from("quete_profils")
    .insert({ club_id: clubId, palier_depart: palierDepart });
  // Un profil déjà créé (double toucher) n'est pas une erreur.
  if (error?.code === "23505") return;
  leverSiErreur(error);
}

export async function ajouterTest(
  clubId: string,
  id: string,
  resultats: ResultatsTests
): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.from("quete_tests").insert({ id, club_id: clubId, ...resultats });
  if (error?.code === "23505") return;
  leverSiErreur(error);
}

export type JourneeAEcrire = Omit<JourneeQuete, "id"> & { id: string };

/**
 * Écrit la journée : une seule par jour. Si ce jour existe déjà (deuxième
 * toucher, autre téléphone), on la corrige au lieu d'en créer une seconde.
 */
export async function enregistrerJournee(clubId: string, journee: JourneeAEcrire): Promise<void> {
  const supabase = await clientServeur();
  const valeurs = {
    statut: journee.statut,
    exercices: [...journee.exercices],
    defis: [...journee.defis],
  };
  const { data: existantes, error: lecture } = await supabase
    .from("quete_journees")
    .select("id")
    .eq("club_id", clubId)
    .eq("jour", journee.jour)
    .returns<{ id: string }[]>();
  leverSiErreur(lecture);
  const existante = existantes?.[0];
  if (existante !== undefined) {
    // Une écriture refusée par la RLS ne lève rien : elle touche zéro ligne (D60).
    const { data, error } = await supabase
      .from("quete_journees")
      .update(valeurs)
      .eq("id", existante.id)
      .select("id");
    leverSiErreur(error);
    if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
    return;
  }
  const { error } = await supabase
    .from("quete_journees")
    .insert({ id: journee.id, club_id: clubId, jour: journee.jour, ...valeurs });
  if (error?.code === "23505") return;
  leverSiErreur(error);
}

export async function supprimerJournee(clubId: string, id: string): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("quete_journees")
    .delete()
    .eq("club_id", clubId)
    .eq("id", id)
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

/**
 * Effacer toute MA quête dans ce club (RGPD, TRD §9 : suppression sur demande).
 * La base n'efface que les lignes de la personne connectée, même partie du club.
 */
export async function effacerMaQuete(clubId: string): Promise<void> {
  const supabase = await clientServeur();
  for (const table of ["quete_journees", "quete_tests", "quete_profils"] as const) {
    const { error } = await supabase.from(table).delete().eq("club_id", clubId);
    leverSiErreur(error);
  }
}

// ------------------------------------------------------------------ Classement (D80)

/** Cinq minutes : assez pour regarder le classement, pas plus. */
const DUREE_ADRESSE_PHOTO_CLASSEMENT = 300;

/** Ce que l'onglet « Classement » reçoit, de la base ou de la maquette. */
export type DonneesClassement = {
  equipes: readonly { id: string; nom: string }[];
  /** L'équipe affichée, ou `null` pour tout le club. */
  equipe: string | null;
  lignes: readonly LigneBrute[];
  /** Les adresses signées des photos visibles, par fiche. */
  photos: ReadonlyMap<string, string>;
};

export type LectureClassement =
  | { etat: "base-pas-a-jour" }
  | { etat: "pret"; donnees: DonneesClassement };

type LigneClassementBase = {
  est_moi: boolean;
  visible: boolean;
  joueur_id: string | null;
  prenom: string | null;
  nom: string | null;
  photo_le: string | null;
  points: number;
  points_semaine: number;
  serie: number;
  validees: number;
  palier: number;
};

function colonneAbsente(erreur: { code?: string } | null): boolean {
  return erreur?.code === "42703" || erreur?.code === "PGRST204";
}

/** Les équipes où je suis rattaché aujourd'hui (pour un joueur), la plus récente d'abord. */
async function mesEquipes(clubId: string): Promise<string[]> {
  const moi = (await personneConnectee())?.id;
  if (moi === undefined) return [];
  const supabase = await clientServeur();
  const { data: fiches } = await supabase
    .from("joueurs")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", moi)
    .is("archive_le", null)
    .returns<{ id: string }[]>();
  const fiche = fiches?.[0];
  if (fiche === undefined) return [];
  const aujourdhui = aujourdhuiAParis();
  const { data } = await supabase
    .from("joueurs_equipes")
    .select("equipe_id, depuis, jusqu")
    .eq("joueur_id", fiche.id)
    .lte("depuis", aujourdhui)
    .order("depuis", { ascending: false })
    .returns<{ equipe_id: string; depuis: string; jusqu: string | null }[]>();
  return (data ?? [])
    .filter((ligne) => ligne.jusqu === null || ligne.jusqu >= aujourdhui)
    .map((ligne) => ligne.equipe_id);
}

/** Les équipes que le staff connecté encadre, d'après la base. */
async function equipesEncadrees(equipes: readonly { id: string }[]): Promise<string[]> {
  const supabase = await clientServeur();
  const reponses = await Promise.all(
    equipes.map((equipe) => supabase.rpc("voit_l_equipe", { p_equipe: equipe.id }))
  );
  return equipes.filter((_, index) => reponses[index]?.data === true).map((equipe) => equipe.id);
}

/**
 * Le classement d'une équipe (ou du club), lu par la fonction `classement_quete`
 * (migration 0014) avec les droits de la personne connectée. Les photos sont
 * signées de même : la base ne signe que celles qu'on a le droit de voir.
 * `equipeDemandee` : `"club"`, l'identifiant d'une équipe, ou rien (par défaut :
 * l'équipe du joueur, ou la première du club pour le staff).
 */
export async function lireClassement(
  clubId: string,
  equipeDemandee: string | undefined,
  estJoueur: boolean
): Promise<LectureClassement> {
  const supabase = await clientServeur();
  const { data: equipes, error: erreurEquipes } = await supabase
    .from("equipes")
    .select("id, nom")
    .eq("club_id", clubId)
    // Les seniors avant la réserve : « seniors_r3 » vient après « reserve ».
    .order("categorie", { ascending: false })
    .order("nom", { ascending: true })
    .returns<{ id: string; nom: string }[]>();
  leverSiErreur(erreurEquipes);
  // Un joueur voit ses équipes ; le staff, celles qu'il encadre (toutes pour le
  // responsable). La base décide (`voit_l_equipe`), l'écran ne fait que suivre.
  const miennes = estJoueur ? await mesEquipes(clubId) : await equipesEncadrees(equipes ?? []);
  const proposees = (equipes ?? []).filter((equipe) => miennes.includes(equipe.id));
  // Une seule liste (demande de Nassim) : l'équipe du joueur, ou celle de
  // l'entraîneur ; le club entier pour qui encadre plusieurs équipes (le
  // responsable) ou pour un joueur rattaché à aucune.
  const parDefaut =
    !estJoueur && proposees.length > 1
      ? null
      : (miennes.find((id) => proposees.some((equipe) => equipe.id === id)) ?? null);
  const equipe =
    equipeDemandee === "club"
      ? null
      : proposees.some((choix) => choix.id === equipeDemandee)
        ? (equipeDemandee ?? null)
        : parDefaut;

  const { data, error } = await supabase.rpc("classement_quete", { p_club: clubId, p_equipe: equipe });
  if (tableAbsente(error)) return { etat: "base-pas-a-jour" };
  leverSiErreur(error);

  const lignes: LigneBrute[] = ((data ?? []) as LigneClassementBase[]).map((ligne) => ({
    estMoi: ligne.est_moi,
    visible: ligne.visible,
    joueurId: ligne.joueur_id,
    prenom: ligne.prenom,
    nom: ligne.nom,
    photoLe: ligne.photo_le,
    totaux: {
      points: ligne.points,
      semaine: ligne.points_semaine,
      serie: ligne.serie,
      validees: ligne.validees,
      palier: ligne.palier,
    },
  }));
  // Des adresses courtes : après un retour à l'anonymat, une adresse déjà donnée
  // ne sert plus longtemps.
  const photos = await adressesPhotos(
    lignes.flatMap((ligne) =>
      ligne.joueurId === null ? [] : [{ id: ligne.joueurId, clubId, photoLe: ligne.photoLe }]
    ),
    DUREE_ADRESSE_PHOTO_CLASSEMENT
  );

  return {
    etat: "pret",
    donnees: { equipes: proposees, equipe, lignes, photos },
  };
}

/** Apparaître (ou non) avec mon nom et ma photo dans le classement. */
export async function changerVisibilite(clubId: string, visible: boolean): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("quete_profils")
    .update({ visible_classement: visible })
    .eq("club_id", clubId)
    .select("club_id");
  leverSiErreur(error);
  // Une écriture refusée par la RLS ne lève rien : elle touche zéro ligne (D60).
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}
