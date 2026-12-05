/**
 * Dépôt des actus du club (D87). Lecture : les membres du club ; écriture :
 * le responsable et les entraîneurs. C'est la base qui décide (RLS) : ce
 * fichier ne protège rien.
 */

import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import type { Actualite } from "./types";

type Ligne = {
  id: string;
  titre: string;
  texte: string;
  publie_le: string | null;
  archive_le: string | null;
  cree_le: string;
};

/** Les actus du club, les plus récentes d'abord. `"pas-a-jour"` sans la 0018 (la 0022 rouvre l'écriture, D96). */
export async function listerActus(clubId: string): Promise<Actualite[] | "pas-a-jour"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("actualites")
    .select("id, titre, texte, publie_le, archive_le, cree_le")
    .eq("club_id", clubId)
    .order("cree_le", { ascending: false })
    .limit(100);
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  return ((data ?? []) as Ligne[]).map((ligne) => ({
    id: ligne.id,
    titre: ligne.titre,
    texte: ligne.texte,
    publieLe: ligne.publie_le,
    archiveLe: ligne.archive_le,
    creeLe: ligne.cree_le,
  }));
}

/**
 * Sans la 0022 (D96), la base refuse l'écriture avant toute règle : « permission
 * denied for table ». On le dit comme une base pas encore à jour, pas comme un
 * refus de droit (une règle RLS refuserait par « row-level security »).
 */
function leverSiFermee(erreur: { message?: string } | null): void {
  if (erreur !== null && /permission denied for table actualites/iu.test(erreur.message ?? "")) {
    throw new ErreurBase("BASE_PAS_A_JOUR");
  }
}

export async function creerActu(clubId: string, titre: string, texte: string, publier: boolean): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("actualites")
    .insert({ club_id: clubId, titre, texte, publie_le: publier ? new Date().toISOString() : null })
    .select("id");
  leverSiFermee(error);
  leverSiErreur(error);
  // Une écriture refusée par la RLS ne lève rien : elle touche zéro ligne (D60).
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

/** Publier, archiver : une seule colonne change. */
export async function changerEtatActu(
  clubId: string,
  actuId: string,
  geste: "publier" | "archiver"
): Promise<void> {
  const supabase = await clientServeur();
  const maintenant = new Date().toISOString();
  const valeurs = geste === "publier" ? { publie_le: maintenant, archive_le: null } : { archive_le: maintenant };
  const { data, error } = await supabase
    .from("actualites")
    .update(valeurs)
    .eq("club_id", clubId)
    .eq("id", actuId)
    .select("id");
  leverSiFermee(error);
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

export async function supprimerActu(clubId: string, actuId: string): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("actualites")
    .delete()
    .eq("club_id", clubId)
    .eq("id", actuId)
    .select("id");
  leverSiFermee(error);
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}
