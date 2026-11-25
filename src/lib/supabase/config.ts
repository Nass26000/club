/**
 * Les deux clés du projet Supabase « dev » (décision D14).
 * Elles vivent dans `.env.local`, jamais dans le code ni dans git.
 * Noms exacts : `.env.local.example`. Marche à suivre complète et création
 * du projet Supabase : `docs/CREER-LA-BASE-SUPABASE.md`.
 */
export const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const CLE_PUBLIQUE_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** La base est-elle configurée ? Tant que non, l'écran le dit clairement. */
export function supabaseConfigure(): boolean {
  return URL_SUPABASE.length > 0 && CLE_PUBLIQUE_SUPABASE.length > 0;
}
