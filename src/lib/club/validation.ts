/**
 * La validation d'un club avant sa première publication (D112). Le responsable
 * demande, un validateur de CLUB XI décide ; la base juge les deux droits.
 */

import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

/** `"pas-a-jour"` sans la 0027 : publier marche alors comme avant. */
export type EtatValidation = { demandeeLe: string | null; valideLe: string | null } | "pas-a-jour";

export type ClubAValider = {
  id: string;
  nom: string;
  ville: string;
  numeroAffiliation: string | null;
  /** Tous les responsables en cours : « Nom · adresse ; Nom · adresse ». */
  responsables: string | null;
  demandeeLe: string | null;
  valideLe: string | null;
  publieLe: string | null;
};

export async function lireValidation(clubId: string): Promise<EtatValidation> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("clubs")
    .select("validation_demandee_le, valide_le")
    .eq("id", clubId)
    .maybeSingle<{ validation_demandee_le: string | null; valide_le: string | null }>();
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  if (data === null) throw new ErreurBase("ACCES_REFUSE");
  return { demandeeLe: data.validation_demandee_le, valideLe: data.valide_le };
}

/** La liste du validateur ; `null` pour toute autre personne (la base ne lui rend rien non plus). */
export async function lireClubsAValider(): Promise<ClubAValider[] | null> {
  const supabase = await clientServeur();
  const { data: validateur } = await supabase.rpc("est_validateur");
  if (validateur !== true) return null;
  const { data, error } = await supabase.rpc("clubs_a_valider");
  leverSiErreur(error);
  type Ligne = {
    id: string;
    nom: string;
    ville: string;
    numero_affiliation: string | null;
    responsables: string | null;
    demandee_le: string | null;
    valide_le: string | null;
    publie_le: string | null;
  };
  return ((data ?? []) as Ligne[]).map((ligne) => ({
    id: ligne.id,
    nom: ligne.nom,
    ville: ligne.ville,
    numeroAffiliation: ligne.numero_affiliation,
    responsables: ligne.responsables,
    demandeeLe: ligne.demandee_le,
    valideLe: ligne.valide_le,
    publieLe: ligne.publie_le,
  }));
}

export async function demanderValidation(clubId: string): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("demander_validation_club", { p_club: clubId });
  leverSiErreur(error);
}

/**
 * Valider, ou refuser (ce qui retire aussi la publication). `lu` : le nom et le
 * numéro que le validateur avait sous les yeux ; la base refuse s'ils ont changé.
 */
export async function deciderValidation(
  clubId: string,
  valide: boolean,
  lu: { nom: string; numero: string }
): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("decider_validation_club", {
    p_club: clubId,
    p_valide: valide,
    p_nom: lu.nom,
    p_numero: lu.numero,
  });
  leverSiErreur(error);
}
