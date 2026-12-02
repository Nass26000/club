/**
 * XI Quête sur la vraie base (D79, migration 0013).
 *
 * Tout est lu et écrit AVEC LES DROITS DE LA PERSONNE CONNECTÉE : les trois
 * tables sont privées au joueur (RLS). Aucune fonction ne prend l'identifiant
 * d'une personne : on ne lit que « mes » lignes.
 */

import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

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

type LigneProfil = { palier_depart: number; commence_le: string };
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

export async function lireQuete(clubId: string): Promise<LectureQuete> {
  const supabase = await clientServeur();
  const [profils, tests, journees] = await Promise.all([
    supabase
      .from("quete_profils")
      .select("palier_depart, commence_le")
      .eq("club_id", clubId)
      .returns<LigneProfil[]>(),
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
          : { palierDepart: profil.palier_depart, commenceLe: profil.commence_le },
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
