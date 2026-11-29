/**
 * Les tactiques d'une équipe (D72) : lecture, et écriture par les fonctions
 * contrôlées de la migration 0011. La RLS décide : seul qui encadre l'équipe
 * lit ou écrit.
 */

import { ErreurBase, lireErreurBase, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import {
  APPROCHES,
  CONSIGNES,
  PRESELECTIONS,
  STYLES_CONSTRUCTION,
  rolesComplets,
  type Approche,
  type Consigne,
  type Preselection,
  type RolesTactique,
  type StyleConstruction,
  type Tactique,
} from "./tactique";
import { estFormation } from "./types";

type LigneTactique = {
  id: string;
  nom: string;
  active: boolean;
  preselection: string | null;
  dispositif: string;
  style_construction: string;
  approche_defensive: string;
  consignes: string[];
  roles: unknown;
};

function dans<T extends string>(liste: readonly T[], valeur: unknown): valeur is T {
  return typeof valeur === "string" && (liste as readonly string[]).includes(valeur);
}

function enTactique(ligne: LigneTactique): Tactique | null {
  if (!estFormation(ligne.dispositif)) return null;
  if (!dans(STYLES_CONSTRUCTION, ligne.style_construction)) return null;
  if (!dans(APPROCHES, ligne.approche_defensive)) return null;
  const roles = (typeof ligne.roles === "object" && ligne.roles !== null ? ligne.roles : {}) as RolesTactique;
  return {
    id: ligne.id,
    nom: ligne.nom,
    active: ligne.active,
    preselection: dans(PRESELECTIONS, ligne.preselection) ? (ligne.preselection as Preselection) : null,
    dispositif: ligne.dispositif,
    style: ligne.style_construction as StyleConstruction,
    approche: ligne.approche_defensive as Approche,
    consignes: ligne.consignes.filter((c): c is Consigne => dans(CONSIGNES, c)),
    roles: rolesComplets(ligne.dispositif, roles),
  };
}

/** Les tactiques de l'équipe, l'active d'abord. `null` si la migration 0011 manque. */
export async function lireTactiques(equipeId: string): Promise<Tactique[] | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("tactiques")
    .select("id, nom, active, preselection, dispositif, style_construction, approche_defensive, consignes, roles")
    .eq("equipe_id", equipeId)
    .order("active", { ascending: false })
    .order("nom", { ascending: true })
    .returns<LigneTactique[]>();
  if (tableAbsente(error)) return null;
  if (error !== null) throw new ErreurBase(lireErreurBase(error));
  return (data ?? []).map(enTactique).filter((t): t is Tactique => t !== null);
}

export async function ecrireTactique(equipeId: string, tactique: Tactique, activer: boolean): Promise<string> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("enregistrer_tactique", {
    p_id: tactique.id,
    p_equipe: equipeId,
    p_nom: tactique.nom,
    p_preselection: tactique.preselection,
    p_dispositif: tactique.dispositif,
    p_style: tactique.style,
    p_approche: tactique.approche,
    p_consignes: tactique.consignes,
    p_roles: tactique.roles,
    p_activer: activer,
  });
  if (error !== null) {
    if (tableAbsente(error)) throw new ErreurBase("BASE_PAS_A_JOUR");
    throw new ErreurBase(lireErreurBase(error));
  }
  if (typeof data !== "string") throw new ErreurBase("ACCES_REFUSE");
  return data;
}

export async function effacerTactique(tactiqueId: string): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("supprimer_tactique", { p_id: tactiqueId });
  if (error !== null) throw new ErreurBase(lireErreurBase(error));
}
