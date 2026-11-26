import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Outils communs aux tests de permissions, contre le projet Supabase « dev » (D14).
 *
 * Deux conditions pour que ces tests tournent :
 *   1. `.env.local` contient les deux clés (sinon : en attente, D18) ;
 *   2. les tables du palier concerné existent, c'est-à-dire que la migration a
 *      été jouée dans l'éditeur SQL de Supabase.
 *
 * Sans l'une des deux, les tests se mettent en attente au lieu d'échouer :
 * `npm run verify` reste vert pour le reste du travail.
 */

export const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const CLE_PUBLIQUE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const CONFIGURE = URL_SUPABASE.length > 0 && CLE_PUBLIQUE.length > 0;

/** Préfixe des données fabriquées par les tests, pour les reconnaître en base. */
export const PREFIXE_ESSAI = "ESSAI";

export type Compte = {
  client: SupabaseClient;
  identifiant: string;
  email: string;
  nom: string;
};

export function clientNeuf(): SupabaseClient {
  return createClient(URL_SUPABASE, CLE_PUBLIQUE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function creerCompte(etiquette: string): Promise<Compte> {
  const hasard = Math.random().toString(36).slice(2, 8);
  const email = `essai-${etiquette}-${Date.now()}-${hasard}@clubxi-test.fr`;
  const nom = `${PREFIXE_ESSAI} ${etiquette.toUpperCase()}`;
  const client = clientNeuf();

  const { data, error } = await client.auth.signUp({
    email,
    password: `motdepasse-${Math.random().toString(36).slice(2, 10)}`,
    options: { data: { nom } },
  });
  if (error !== null) throw new Error(`inscription impossible : ${error.message}`);

  const identifiant = data.user?.id;
  if (identifiant === undefined) throw new Error("inscription sans identifiant");
  if (data.session === null) {
    throw new Error(
      "inscription sans session : la confirmation d'adresse doit rester désactivée (D15)"
    );
  }
  return { client, identifiant, email, nom };
}

/**
 * La table existe-t-elle ? On interroge sans rien demander : la RLS peut rendre
 * zéro ligne, ce qui est un succès. Seule l'absence de table est un échec.
 */
export async function tableExiste(nom: string): Promise<boolean> {
  if (!CONFIGURE) return false;
  const client = clientNeuf();
  const { error } = await client.from(nom).select("*").limit(1);
  if (error === null) return true;
  return !(
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /schema cache|does not exist/iu.test(error.message)
  );
}

export function avertirEnAttente(raison: string): void {
  console.warn(`\n  Tests de permissions ignorés : ${raison}\n`);
}
