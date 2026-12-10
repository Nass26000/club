/**
 * Dépôt des Autorisations (D104) : le seul endroit qui lit et écrit la table
 * `modules_fermes` (migration 0025). Une ligne = une case décochée.
 *
 * Aucun filtre de sécurité ici : seule la RLS décide (lecture, ajout et
 * suppression réservés au responsable du club).
 */

import { leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import { estColonne, type Colonne } from "./registre";

type LigneFermee = { module: string; role: string };

/** Toutes les cases fermées du club. `"base-pas-a-jour"` tant que la 0025 n'est pas jouée. */
export async function lireFermetures(
  clubId: string
): Promise<{ module: string; role: Colonne }[] | "base-pas-a-jour"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("modules_fermes")
    .select("module, role")
    .eq("club_id", clubId)
    .order("module")
    .returns<LigneFermee[]>();
  if (tableAbsente(error)) return "base-pas-a-jour";
  leverSiErreur(error);
  const lignes: { module: string; role: Colonne }[] = [];
  for (const ligne of data ?? []) {
    if (estColonne(ligne.role)) lignes.push({ module: ligne.module, role: ligne.role });
  }
  return lignes;
}

/** Ferme une case (rien ne se passe si elle l'était déjà). */
export async function fermerModule(clubId: string, module: string, role: Colonne): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.from("modules_fermes").insert({ club_id: clubId, module, role });
  // Déjà fermée (deux clics rapprochés) : la case est dans l'état voulu.
  if (error?.code === "23505") return;
  leverSiErreur(error);
}

/** Rouvre une case (rien ne se passe si elle l'était déjà). */
export async function ouvrirModule(clubId: string, module: string, role: Colonne): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase
    .from("modules_fermes")
    .delete()
    .eq("club_id", clubId)
    .eq("module", module)
    .eq("role", role);
  leverSiErreur(error);
}
