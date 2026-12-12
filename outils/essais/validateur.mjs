// Prépare le VALIDATEUR D'ESSAI (D112), pour la base de développement.
//
// Lancer :  npm run essais:validateur
//
// Depuis la 0027, un club doit être validé avant de publier son espace
// supporter. Les tests publient des clubs d'essai : il leur faut un compte
// validateur. Ce script crée ce compte (fictif), range son mot de passe tiré
// au sort dans `tests/.validateur-essai.json` (jamais versionné), puis affiche
// la ligne à jouer dans l'éditeur SQL : l'application ne peut pas, exprès,
// nommer un validateur. Relancé, il retrouve le même compte et range les clubs
// d'essai laissés dans la liste des clubs à valider.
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

// Déjà validateur : il retire de la liste les clubs inventés par les tests, pour
// que le vrai validateur ne voie que de vrais clubs. Seulement si TOUS les
// responsables ont une adresse d'essai : jamais un vrai club, ni celui de démo.
const { data: clubs } = await client.rpc("clubs_a_valider");
const dEssai = (clubs ?? []).filter((club) => {
  const adresses = (club.responsables ?? "").split(" ; ");
  return /^ESSAI/u.test(club.nom) && adresses.every((morceau) => morceau.endsWith("@clubxi-test.fr"));
});
for (const club of dEssai) {
  const { error } = await client.rpc("decider_validation_club", { p_club: club.id, p_valide: false });
  if (error !== null) arreter(`Retrait impossible : ${error.message}`);
}
if (clubs !== null) {
  console.log(`-- ${dEssai.length} clubs d'essai retirés de la liste ; ${clubs.length - dEssai.length} restent.`);
}
