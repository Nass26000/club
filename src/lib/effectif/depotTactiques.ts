/**
 * Les tactiques d'une équipe (D72) : lecture, et écriture par les fonctions
 * contrôlées de la migration 0011. La RLS décide : seul qui encadre l'équipe
 * lit ou écrit.
 */

import { ErreurBase, leverSiErreur } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import {
  estApproche,
  estConsigne,
  estPreselection,
  estStyleConstruction,
  rolesComplets,
  type RolesTactique,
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

function enTactique(ligne: LigneTactique): Tactique | null {
  if (!estFormation(ligne.dispositif)) return null;
  if (!estStyleConstruction(ligne.style_construction)) return null;
  if (!estApproche(ligne.approche_defensive)) return null;
  const roles = (typeof ligne.roles === "object" && ligne.roles !== null ? ligne.roles : {}) as RolesTactique;
  return {
    id: ligne.id,
    nom: ligne.nom,
    active: ligne.active,
    preselection: estPreselection(ligne.preselection) ? ligne.preselection : null,
    dispositif: ligne.dispositif,
    style: ligne.style_construction,
    approche: ligne.approche_defensive,
    consignes: ligne.consignes.filter(estConsigne),
    roles: rolesComplets(ligne.dispositif, roles),
  };
}

/** Les tactiques de l'équipe, l'active d'abord. */
export async function lireTactiques(equipeId: string): Promise<Tactique[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("tactiques")
    .select("id, nom, active, preselection, dispositif, style_construction, approche_defensive, consignes, roles")
    .eq("equipe_id", equipeId)
    .order("active", { ascending: false })
    .order("nom", { ascending: true })
    .returns<LigneTactique[]>();
  leverSiErreur(error);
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
  leverSiErreur(error);
  if (typeof data !== "string") throw new ErreurBase("ACCES_REFUSE");
  return data;
}

export async function effacerTactique(tactiqueId: string): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("supprimer_tactique", { p_id: tactiqueId });
  leverSiErreur(error);
}
