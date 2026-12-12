import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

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

/**
 * Supabase limite le nombre d'inscriptions par tranche de temps, et la suite
 * complète en crée une quarantaine. Une limite atteinte est une condition
 * d'infrastructure passagère, pas un résultat de test : on attend et on
 * recommence, plutôt que de rendre la suite rouge au hasard.
 */
async function patienter(millisecondes: number): Promise<void> {
  await new Promise((suite) => setTimeout(suite, millisecondes));
}

function estLimiteAtteinte(message: string): boolean {
  return /rate limit|too many requests|429/iu.test(message);
}

/**
 * S'inscrire, en patientant si la limite est atteinte.
 *
 * TOUTE inscription des tests passe par ici, et aucun `beforeAll` ne fixe son
 * propre délai : un délai local écrase le `hookTimeout` du projet, et la
 * patience ci-dessous le dépassait — la suite devenait alors rouge non pas au
 * hasard, mais à chaque fois que Supabase limitait.
 * Il a existé un second
 * `creerCompte` dans `profiles.test.ts`, sans cette patience, et deux appels à
 * `signUp` en direct : il suffisait d'un `429` pour que `npm run verify`
 * devienne rouge sans qu'aucune règle de sécurité n'ait bougé. Une suite rouge
 * au hasard, on finit par ne plus la lire — c'est pire que pas de suite.
 */
export async function inscrire(
  email: string,
  nom: string | null,
  essai = 0
): Promise<{ client: SupabaseClient; identifiant: string }> {
  const client = clientNeuf();
  const { data, error } = await client.auth.signUp({
    email,
    password: `motdepasse-${Math.random().toString(36).slice(2, 10)}`,
    ...(nom === null ? {} : { options: { data: { nom } } }),
  });

  if (error !== null && estLimiteAtteinte(error.message) && essai < 5) {
    const attente = 30_000 * (essai + 1);
    console.warn(
      `  Limite d'inscriptions Supabase atteinte : nouvelle tentative dans ${attente / 1000} s.`
    );
    await patienter(attente);
    return inscrire(email, nom, essai + 1);
  }

  if (error !== null) throw new Error(`inscription impossible : ${error.message}`);

  const identifiant = data.user?.id;
  if (identifiant === undefined) throw new Error("inscription sans identifiant");
  if (data.session === null) {
    throw new Error(
      "inscription sans session : la confirmation d'adresse doit rester désactivée (D15)"
    );
  }
  return { client, identifiant };
}

export async function creerCompte(etiquette: string): Promise<Compte> {
  const hasard = Math.random().toString(36).slice(2, 8);
  const email = `essai-${etiquette}-${Date.now()}-${hasard}@clubxi-test.fr`;
  const nom = `${PREFIXE_ESSAI} ${etiquette.toUpperCase()}`;
  const { client, identifiant } = await inscrire(email, nom);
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

/**
 * Cette COLONNE existe-t-elle ?
 *
 * Même logique que `tableExiste`, un cran plus fin. Une migration qui n'ajoute
 * qu'une colonne ne fait pas disparaître la table : sans ce test, les parcours
 * qui lisent cette colonne échouent au lieu de se mettre en attente, et on ne
 * sait pas en lisant la sortie si c'est une régression ou une migration qui
 * n'a pas encore été jouée.
 *
 * Une limite à connaître : sur une table protégée par la RLS, un client sans
 * session reçoit un refus d'accès AVANT que PostgREST ne se prononce sur la
 * colonne. On ne peut alors pas savoir, et on répond « elle existe » — donc on
 * ne saute rien. C'est le bon côté sur lequel se tromper : un test sauté cache
 * un vrai problème, un test en échec le montre.
 */
export async function colonneExiste(table: string, colonne: string): Promise<boolean> {
  if (!CONFIGURE) return false;
  const client = clientNeuf();
  const { error } = await client.from(table).select(colonne).limit(1);
  if (error === null) return true;
  return !(
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /does not exist|schema cache/iu.test(error.message)
  );
}

/**
 * Cette FONCTION existe-t-elle ? Pour une migration qui n'ajoute que des
 * fonctions. Un client sans session reçoit un refus (42501) si elle existe,
 * et « introuvable dans le cache » (PGRST202) sinon.
 */
export async function fonctionExiste(
  nom: string,
  parametres: Record<string, unknown> = {}
): Promise<boolean> {
  if (!CONFIGURE) return false;
  const { error } = await clientNeuf().rpc(nom, parametres);
  if (error === null) return true;
  return !(error.code === "PGRST202" || /schema cache|does not exist/iu.test(error.message));
}

export function avertirEnAttente(raison: string): void {
  console.warn(`\n  Tests de permissions ignorés : ${raison}\n`);
}

// ---------------------------------------------------------------------------
// Décor commun : monter un club, inviter, rejoindre
// ---------------------------------------------------------------------------

export async function creerClub(compte: Compte, nom: string): Promise<string> {
  const { data, error } = await compte.client.rpc("creer_club", {
    p_nom: nom,
    p_ville: "Villeneuve-sur-Exemple",
    p_pays: "France",
    p_avec_structure: true,
  });
  if (error !== null) throw new Error(`creer_club a échoué : ${error.message}`);
  if (typeof data !== "string") throw new Error("creer_club n'a pas rendu d'identifiant");
  return data;
}

export async function equipeDeCategorie(
  compte: Compte,
  clubId: string,
  categorie: string
): Promise<string> {
  const { data, error } = await compte.client
    .from("equipes")
    .select("id")
    .eq("club_id", clubId)
    .eq("categorie", categorie);
  if (error !== null) throw new Error(`lecture des équipes impossible : ${error.message}`);
  const premiere = (data ?? [])[0] as { id: string } | undefined;
  if (premiere === undefined) throw new Error(`aucune équipe « ${categorie} »`);
  return premiere.id;
}

/** Crée une invitation et rend son jeton. */
export async function inviter(
  compte: Compte,
  clubId: string,
  role: string,
  equipeId: string | null
): Promise<string> {
  const { data, error } = await compte.client
    .from("invitations")
    .insert({
      club_id: clubId,
      role,
      perimetre: equipeId === null ? "club" : "equipe",
      equipe_id: equipeId,
      cree_par: compte.identifiant,
    })
    .select("jeton");
  if (error !== null) throw new Error(`invitation impossible : ${error.message}`);
  const premiere = (data ?? [])[0] as { jeton: string } | undefined;
  if (premiere === undefined) throw new Error("invitation créée sans jeton lisible");
  return premiere.jeton;
}

export type RetourAdhesion = {
  etat: string;
  club_id: string | null;
  club_nom: string | null;
};

export async function rejoindre(compte: Compte, jeton: string): Promise<RetourAdhesion> {
  const { data, error } = await compte.client.rpc("rejoindre_club", { p_jeton: jeton });
  if (error !== null) throw new Error(`rejoindre_club a échoué : ${error.message}`);
  const premiere = (data ?? [])[0] as RetourAdhesion | undefined;
  if (premiere === undefined) throw new Error("rejoindre_club n'a rien rendu");
  return premiere;
}

// ---------------------------------------------------------------------------
// La 0027 (D112) : effacer un joueur, valider un club
// ---------------------------------------------------------------------------

const IDENTIFIANT_NUL = "00000000-0000-0000-0000-000000000000";

/** Efface une fiche comme l'application : d'un bloc avec la 0027, la ligne seule avant elle. */
export async function effacerFiche(compte: Compte, joueurId: string): Promise<void> {
  const { error } = await compte.client.rpc("effacer_joueur", { p_joueur: joueurId });
  if (error === null) return;
  if (error.code !== "PGRST202") throw new Error(`effacer_joueur a échoué : ${error.message}`);
  const direct = await compte.client.from("joueurs").delete().eq("id", joueurId).select("id");
  if (direct.error !== null) throw new Error(direct.error.message);
}

let validateur: Promise<SupabaseClient | null> | null = null;

/** Le validateur d'essai, connecté ; `null` s'il n'est pas prêt (`npm run essais:validateur`). */
export function clientValidateur(): Promise<SupabaseClient | null> {
  validateur ??= (async () => {
    const fichier = join(process.cwd(), "tests", ".validateur-essai.json");
    if (!existsSync(fichier)) return null;
    const compte = JSON.parse(readFileSync(fichier, "utf8")) as { email: string; motDePasse: string };
    const client = clientNeuf();
    const { error } = await client.auth.signInWithPassword({
      email: compte.email,
      password: compte.motDePasse,
    });
    if (error !== null) return null;
    const { data } = await client.rpc("est_validateur");
    return data === true ? client : null;
  })();
  return validateur;
}

/** Peut-on publier un club d'essai ? Oui avant la 0027 ; ensuite, il faut le validateur. */
export async function publicationPossible(): Promise<boolean> {
  if (!CONFIGURE) return false;
  if (!(await fonctionExiste("demander_validation_club", { p_club: IDENTIFIANT_NUL }))) return true;
  if ((await clientValidateur()) !== null) return true;
  avertirEnAttente(
    "publier un club demande un validateur d'essai : `npm run essais:validateur`, puis jouer la ligne affichée"
  );
  return false;
}

/**
 * Valide un club d'essai avant sa publication (sans effet avant la 0027).
 * `responsable` demande d'abord la validation ; inutile si l'écran l'a déjà fait.
 */
export async function validerClub(clubId: string, responsable?: Compte): Promise<void> {
  if (!(await fonctionExiste("demander_validation_club", { p_club: IDENTIFIANT_NUL }))) return;
  const client = await clientValidateur();
  if (client === null) throw new Error("validateur d'essai absent : npm run essais:validateur");
  if (responsable !== undefined) {
    const demande = await responsable.client.rpc("demander_validation_club", { p_club: clubId });
    if (demande.error !== null) throw new Error(`demande de validation : ${demande.error.message}`);
  }
  // Comme l'écran : le validateur redonne le nom et le numéro qu'il a lus.
  const { data } = await client.rpc("clubs_a_valider");
  const club = ((data ?? []) as { id: string; nom: string; numero_affiliation: string | null }[]).find(
    (ligne) => ligne.id === clubId
  );
  if (club === undefined) throw new Error("ce club d'essai n'a pas demandé sa validation");
  const { error } = await client.rpc("decider_validation_club", {
    p_club: clubId,
    p_valide: true,
    p_nom: club.nom,
    p_numero: club.numero_affiliation,
  });
  if (error !== null) throw new Error(`decider_validation_club a échoué : ${error.message}`);
}
