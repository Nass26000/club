/**
 * Dépôt des exercices créés par le coach (table `exercices`, migration 0012).
 *
 * La RLS ne laisse voir à chacun que SES exercices, et seulement tant qu'il est
 * staff du club (D75). Les filtres ci-dessous choisissent quoi afficher ; ce
 * n'est jamais eux qui protègent.
 */

import { ErreurBase, lireErreurBase, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import { enLignes, type ExerciceSaisi } from "./saisie";
import { estCategorie, estIntensite, type Exercice } from "./types";

type LigneExercice = {
  id: string;
  titre: string;
  categorie: string;
  duree_min: number;
  joueurs_min: number;
  joueurs_max: number;
  intensite: string;
  objectif: string;
  deroulement: string;
  consignes: string;
  materiel: string;
};

const COLONNES =
  "id, titre, categorie, duree_min, joueurs_min, joueurs_max, intensite, objectif, deroulement, consignes, materiel";

function enExercice(ligne: LigneExercice): Exercice | null {
  if (!estCategorie(ligne.categorie) || !estIntensite(ligne.intensite)) return null;
  return {
    id: ligne.id,
    titre: ligne.titre,
    categorie: ligne.categorie,
    dureeMin: ligne.duree_min,
    joueursMin: ligne.joueurs_min,
    joueursMax: ligne.joueurs_max,
    parGroupes: false,
    intensite: ligne.intensite,
    objectif: ligne.objectif,
    organisation: "",
    materiel: ligne.materiel,
    deroulement: enLignes(ligne.deroulement),
    consignes: enLignes(ligne.consignes),
    variantes: [],
    perso: true,
  };
}

/** Mes exercices dans ce club. `tablePrete: false` = migration 0012 pas jouée. */
export async function listerMesExercices(
  clubId: string
): Promise<{ exercices: Exercice[]; tablePrete: boolean }> {
  const supabase = await clientServeur();
  const { data: utilisateur } = await supabase.auth.getUser();
  const moi = utilisateur.user?.id;
  if (moi === undefined) return { exercices: [], tablePrete: true };

  const { data, error } = await supabase
    .from("exercices")
    .select(COLONNES)
    .eq("club_id", clubId)
    .eq("cree_par", moi)
    .order("cree_le", { ascending: false })
    .returns<LigneExercice[]>();

  if (tableAbsente(error)) return { exercices: [], tablePrete: false };
  if (error !== null) throw new ErreurBase(lireErreurBase(error));

  return {
    exercices: (data ?? []).flatMap((ligne) => {
      const exercice = enExercice(ligne);
      return exercice === null ? [] : [exercice];
    }),
    tablePrete: true,
  };
}

export async function creerExercice(clubId: string, saisi: ExerciceSaisi): Promise<string> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("exercices")
    .insert({
      club_id: clubId,
      titre: saisi.titre,
      categorie: saisi.categorie,
      duree_min: saisi.dureeMin,
      joueurs_min: saisi.joueursMin,
      joueurs_max: saisi.joueursMax,
      intensite: saisi.intensite,
      objectif: saisi.objectif,
      deroulement: saisi.deroulement,
      consignes: saisi.consignes,
      materiel: saisi.materiel,
    })
    .select("id")
    .single<{ id: string }>();

  if (error !== null) throw new ErreurBase(lireErreurBase(error));
  return data.id;
}

/** Supprime un de mes exercices. Rien de supprimé = refusé (ou inexistant : même réponse). */
export async function supprimerExercice(id: string): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("exercices")
    .delete()
    .eq("id", id)
    .select("id")
    .returns<{ id: string }[]>();

  if (error !== null) throw new ErreurBase(lireErreurBase(error));
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}
