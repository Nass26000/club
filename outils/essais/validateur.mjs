// Prépare le VALIDATEUR D'ESSAI (D112), pour la base de développement.
//
// Lancer :  npm run essais:validateur
//
// Depuis la 0027, un club doit être validé avant de publier son espace
// supporter. Les tests publient des clubs d'essai : il leur faut un compte
// validateur. Ce script crée ce compte (fictif), range son mot de passe tiré
// au sort dans `tests/.validateur-essai.json` (jamais versionné), puis affiche
// la ligne à jouer dans l'éditeur SQL : l'application ne peut pas, exprès,
// nommer un validateur. Relancé, il retrouve le même compte.
//
// Jamais en production : on n'y nomme que de vraies personnes.

import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const FICHIER = new URL("../../tests/.validateur-essai.json", import.meta.url);
const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLE_PUBLIQUE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

function arreter(message) {
  console.error(`\n  ✗ ${message}\n`);
  process.exit(1);
}

if (process.env.VERCEL_ENV === "production") arreter("Refusé en production.");
if (URL_SUPABASE === "" || CLE_PUBLIQUE === "") arreter("Les clés publiques Supabase manquent.");

const client = createClient(URL_SUPABASE, CLE_PUBLIQUE, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let identifiant;
if (existsSync(FICHIER)) {
  const compte = JSON.parse(readFileSync(FICHIER, "utf8"));
  const { data, error } = await client.auth.signInWithPassword({
    email: compte.email,
    password: compte.motDePasse,
  });
  if (error !== null) arreter(`Connexion du validateur d'essai impossible : ${error.message}`);
  identifiant = data.user.id;
} else {
  const compte = {
    email: `essai-validateur-${Date.now()}@clubxi-test.fr`,
    motDePasse: randomBytes(18).toString("base64url"),
  };
  const { data, error } = await client.auth.signUp({
    email: compte.email,
    password: compte.motDePasse,
    options: { data: { nom: "ESSAI VALIDATEUR" } },
  });
  if (error !== null) arreter(`Inscription impossible : ${error.message}`);
  if (data.session === null) arreter("Inscription sans session : la confirmation d'adresse est allumée.");
  writeFileSync(FICHIER, `${JSON.stringify(compte, null, 2)}\n`, { mode: 0o600 });
  identifiant = data.user.id;
}

console.log(
  `insert into public.validateurs (user_id) values ('${identifiant}') on conflict do nothing;`
);
