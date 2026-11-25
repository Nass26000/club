import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * Permissions sur `profiles`, en positif ET en négatif, contre le projet
 * Supabase « dev » (D14). Ces tests créent deux comptes jetables A et B.
 *
 * Tant que `.env.local` ne contient pas les deux clés, ils se mettent en
 * attente : `npm run verify` reste vert avant que le projet Supabase existe.
 * Ils doivent tourner (et passer) avant la recette du palier.
 */

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLE_PUBLIQUE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const CONFIGURE = URL_SUPABASE.length > 0 && CLE_PUBLIQUE.length > 0;

if (!CONFIGURE) {
  console.warn(
    "\n  Tests de permissions ignorés : le projet Supabase « dev » n'est pas encore" +
      "\n  configuré. Suis docs/CREER-LA-BASE-SUPABASE.md pour créer la base et" +
      "\n  remplir .env.local, puis relance `npm test`.\n"
  );
}

type Compte = { client: SupabaseClient; identifiant: string; email: string; nom: string };

function clientNeuf(): SupabaseClient {
  return createClient(URL_SUPABASE, CLE_PUBLIQUE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function creerCompte(etiquette: string): Promise<Compte> {
  const email = `essai-${etiquette}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@clubxi-test.fr`;
  const nom = `Essai ${etiquette.toUpperCase()}`;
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

describe.skipIf(!CONFIGURE)("permissions sur profiles (RLS)", () => {
  let a: Compte;
  let b: Compte;
  let visiteur: SupabaseClient;

  beforeAll(async () => {
    a = await creerCompte("a");
    b = await creerCompte("b");
    visiteur = clientNeuf();
  }, 60_000);

  // ---- positif --------------------------------------------------------

  it("le déclencheur a créé la ligne profiles à l'inscription", async () => {
    const { data, error } = await a.client
      .from("profiles")
      .select("id, nom, cree_le")
      .eq("id", a.identifiant);

    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data?.[0]?.nom).toBe(a.nom);
  });

  it("A lit sa propre ligne sans filtre : il ne voit que la sienne", async () => {
    const { data, error } = await a.client.from("profiles").select("id");
    expect(error).toBeNull();
    expect(data?.map((ligne) => ligne.id)).toEqual([a.identifiant]);
  });

  it("A modifie son propre nom", async () => {
    const nouveauNom = "Essai A corrigé";
    const { data, error } = await a.client
      .from("profiles")
      .update({ nom: nouveauNom })
      .eq("id", a.identifiant)
      .select("nom");

    expect(error).toBeNull();
    expect(data?.[0]?.nom).toBe(nouveauNom);
  });

  // ---- négatif --------------------------------------------------------

  it("A ne lit pas la ligne de B", async () => {
    const { data, error } = await a.client
      .from("profiles")
      .select("id, nom")
      .eq("id", b.identifiant);

    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("A ne modifie pas la ligne de B", async () => {
    const { data } = await a.client
      .from("profiles")
      .update({ nom: "Nom volé" })
      .eq("id", b.identifiant)
      .select("nom");

    expect(data ?? []).toEqual([]);

    // Et le nom de B n'a pas bougé, vu depuis B.
    const { data: vuDeB } = await b.client
      .from("profiles")
      .select("nom")
      .eq("id", b.identifiant);
    expect(vuDeB?.[0]?.nom).toBe(b.nom);
  });

  it("A ne crée pas de ligne profiles à la main", async () => {
    const { error } = await a.client
      .from("profiles")
      .insert({ id: crypto.randomUUID(), nom: "Ligne inventée" });

    expect(error).not.toBeNull();
  });

  it("A ne supprime pas sa ligne ni celle de B", async () => {
    await a.client.from("profiles").delete().eq("id", b.identifiant);
    const { data: vuDeB } = await b.client.from("profiles").select("id");
    expect(vuDeB).toHaveLength(1);

    await a.client.from("profiles").delete().eq("id", a.identifiant);
    const { data: vuDeA } = await a.client.from("profiles").select("id");
    expect(vuDeA).toHaveLength(1);
  });

  it("un visiteur non connecté ne lit aucune ligne", async () => {
    const { data, error } = await visiteur.from("profiles").select("id");
    expect(error === null ? (data ?? []) : []).toEqual([]);
  });

  it("A ne peut pas s'attribuer la ligne de B en changeant l'identifiant", async () => {
    // Escalade classique : prendre le contrôle d'une autre ligne par `update id`.
    // Bloquée deux fois (grant limité à la colonne `nom`, et `with check`).
    const { error } = await a.client
      .from("profiles")
      .update({ id: b.identifiant })
      .eq("id", a.identifiant)
      .select("id");

    expect(error).not.toBeNull();

    const { data: vuDeB } = await b.client
      .from("profiles")
      .select("id")
      .eq("id", b.identifiant);
    expect(vuDeB).toHaveLength(1);
  });

  it("A ne peut pas réécrire la date de création de sa ligne", async () => {
    const { error } = await a.client
      .from("profiles")
      .update({ cree_le: "2000-01-01T00:00:00Z" })
      .eq("id", a.identifiant);

    expect(error).not.toBeNull();
  });

  it("un visiteur non connecté n'écrit rien", async () => {
    const { error } = await visiteur
      .from("profiles")
      .insert({ id: crypto.randomUUID(), nom: "Visiteur" });
    expect(error).not.toBeNull();
  });

  it("un visiteur non connecté ne modifie ni ne supprime la ligne de A", async () => {
    const { data: modifiees } = await visiteur
      .from("profiles")
      .update({ nom: "Nom volé" })
      .eq("id", a.identifiant)
      .select("nom");
    expect(modifiees ?? []).toEqual([]);

    await visiteur.from("profiles").delete().eq("id", a.identifiant);

    const { data: vuDeA } = await a.client
      .from("profiles")
      .select("id")
      .eq("id", a.identifiant);
    expect(vuDeA).toHaveLength(1);
  });
});

describe.skipIf(!CONFIGURE)("déclencheur de création du profil", () => {
  it("prend le nom donné à l'inscription", async () => {
    const compte = await creerCompte("nomme");
    const { data } = await compte.client
      .from("profiles")
      .select("nom")
      .eq("id", compte.identifiant);
    expect(data?.[0]?.nom).toBe(compte.nom);
  });

  it("sans nom fourni, retombe sur la partie avant l'arobase de l'adresse", async () => {
    const email = `essai-sans-nom-${Date.now()}@clubxi-test.fr`;
    const client = clientNeuf();
    const { data, error } = await client.auth.signUp({
      email,
      password: `motdepasse-${Math.random().toString(36).slice(2, 10)}`,
    });
    expect(error).toBeNull();

    const identifiant = data.user?.id ?? "";
    const { data: profil } = await client.from("profiles").select("nom").eq("id", identifiant);
    expect(profil?.[0]?.nom).toBe(email.split("@")[0]);
  });

  it("borne un nom trop long au lieu de faire échouer l'inscription", async () => {
    const email = `essai-nom-long-${Date.now()}@clubxi-test.fr`;
    const client = clientNeuf();
    const { data, error } = await client.auth.signUp({
      email,
      password: `motdepasse-${Math.random().toString(36).slice(2, 10)}`,
      options: { data: { nom: "n".repeat(300) } },
    });

    // L'inscription aboutit : la base coupe le nom à 80 caractères.
    expect(error).toBeNull();
    const identifiant = data.user?.id ?? "";
    const { data: profil } = await client.from("profiles").select("nom").eq("id", identifiant);
    expect(profil?.[0]?.nom).toHaveLength(80);
  });
});
