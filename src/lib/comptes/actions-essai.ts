"use server";

/**
 * Onglet « Auto » de la connexion (D95) : se connecter au compte d'essai d'un
 * profil, d'un clic. TEMPORAIRE, développement seulement (voir `essai.ts`).
 *
 * Le navigateur n'envoie que le nom du profil. Le serveur lit l'e-mail et le
 * mot de passe dans `.env.local` et ouvre une session ordinaire : les cookies
 * sont posés par le client serveur, la RLS s'applique comme d'habitude.
 */

import { redirect } from "next/navigation";

import { codeDepuisErreurSupabase, type CodeErreurCompte } from "@/lib/comptes/erreurs";
import { connexionAutoPermise, identifiantsEssai, profilEssai } from "@/lib/comptes/essai";
import { supabaseConfigure } from "@/lib/supabase/config";
import { clientServeur } from "@/lib/supabase/serveur";

export type CodeErreurConnexionAuto =
  "NON_PERMISE" | "PROFIL_INCONNU" | "NON_RENSEIGNE" | CodeErreurCompte;

export type EtatConnexionAuto = { erreur: CodeErreurConnexionAuto | null };

export async function connexionAutoAction(
  _etat: EtatConnexionAuto,
  formulaire: FormData
): Promise<EtatConnexionAuto> {
  if (!connexionAutoPermise()) return { erreur: "NON_PERMISE" };
  if (!supabaseConfigure()) return { erreur: "BASE_NON_CONFIGUREE" };
  const profil = profilEssai(formulaire.get("profil"));
  if (profil === null) return { erreur: "PROFIL_INCONNU" };
  const identifiants = identifiantsEssai(profil);
  if (identifiants === null) return { erreur: "NON_RENSEIGNE" };

  try {
    const supabase = await clientServeur();
    const { error } = await supabase.auth.signInWithPassword(identifiants);
    if (error !== null) return { erreur: codeDepuisErreurSupabase(error) };
  } catch (probleme) {
    return { erreur: codeDepuisErreurSupabase(probleme) };
  }
  // Hors du `try` : `redirect` lève une exception que Next doit recevoir.
  // L'accueil envoie lui-même le supporter vers son espace.
  redirect("/accueil");
}
