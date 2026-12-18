"use server";

/**
 * Actions serveur du Palier 2.
 *
 * Toutes suivent la même discipline :
 *   · elles vérifient la forme de ce qui arrive du formulaire (une liste
 *     déroulante trafiquée ne doit pas écrire n'importe quoi) ;
 *   · elles laissent la BASE décider du droit d'écrire. Aucune de ces fonctions
 *     ne dit « tu es responsable, donc je t'autorise » : elles écrivent, et la
 *     RLS refuse si le rôle ne va pas. C'est la règle non négociable de
 *     CLAUDE.md : les permissions sont vérifiées par le serveur, pas par
 *     l'affichage ;
 *   · un refus revient à l'écran en français, par `?erreur=CODE`.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";

import { estIdentifiant } from "@/lib/forme";
import { exigerModuleAction } from "@/lib/modules/acces";
import { rejoindreClub } from "./depot";
import { lireDeuxTextes, lireFiche } from "./fiche";
import { lireErreurBase, type CodeErreurBase } from "./erreurs";
import { estCategorie, estRole, type Perimetre, type Role } from "./types";

const FORME_DATE = /^\d{4}-\d{2}-\d{2}$/u;
const PARAMETRES = "/club/parametres";

function texte(donnees: FormData, nom: string, longueurMax: number): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur.trim().slice(0, longueurMax) : "";
}

function date(donnees: FormData, nom: string): string | null {
  const valeur = texte(donnees, nom, 10);
  return FORME_DATE.test(valeur) ? valeur : null;
}

function role(donnees: FormData): Role {
  const valeur = donnees.get("role");
  if (!estRole(valeur)) retour(PARAMETRES, "INATTENDUE");
  return valeur;
}

/**
 * Le couple périmètre / équipe doit rester cohérent : « tout le club » sans
 * équipe, « une équipe » avec. Un responsable administre tout le club : jamais
 * limité à une équipe. La base a les mêmes contraintes, en dur, et refuserait
 * l'écriture.
 */
function perimetreEtEquipe(
  donnees: FormData,
  roleChoisi: Role
): { perimetre: Perimetre; equipeId: string | null } {
  const equipe = texte(donnees, "equipeId", 40);
  if (roleChoisi !== "responsable" && donnees.get("perimetre") === "equipe" && equipe !== "") {
    return { perimetre: "equipe", equipeId: equipe };
  }
  return { perimetre: "club", equipeId: null };
}

/** Une saison saisie : un libellé, et deux dates dans le bon ordre. */
function saison(donnees: FormData): { libelle: string; debut: string; fin: string } {
  const libelle = texte(donnees, "libelle", 60);
  const debut = date(donnees, "debut");
  const fin = date(donnees, "fin");
  if (libelle.length === 0) retour(PARAMETRES, "NOM_DE_SAISON_INVALIDE");
  if (debut === null || fin === null || fin <= debut) {
    retour(PARAMETRES, "DATES_DANS_LE_MAUVAIS_ORDRE");
  }
  return { libelle, debut, fin };
}

/** Une équipe saisie : un nom, une catégorie de la liste, une saison facultative. */
function equipe(donnees: FormData) {
  const nom = texte(donnees, "nom", 60);
  const categorie = donnees.get("categorie");
  if (nom.length === 0) retour(PARAMETRES, "NOM_D_EQUIPE_INVALIDE");
  if (!estCategorie(categorie)) retour(PARAMETRES, "INATTENDUE");
  const saisonId = texte(donnees, "saisonId", 40);
  return { nom, categorie, saisonId: saisonId.length > 0 ? saisonId : null };
}

/** Un seul chemin de sortie : on revient à l'écran, avec ou sans message. */
function retour(chemin: string, erreur?: CodeErreurBase, extra?: string): never {
  const parties: string[] = [];
  if (erreur !== undefined) parties.push(`erreur=${erreur}`);
  if (extra !== undefined) parties.push(extra);
  revalidatePath(chemin);
  redirect(parties.length === 0 ? chemin : `${chemin}?${parties.join("&")}`);
}

/** La fin de toute écriture de E05 : refusée par la base, filtrée, ou faite. */
function conclure(resultat: {
  data: unknown[] | null;
  error: Parameters<typeof lireErreurBase>[0];
}): never {
  if (resultat.error !== null) retour(PARAMETRES, lireErreurBase(resultat.error));
  // Zéro ligne touchée = la RLS a filtré : la personne n'a pas le rôle qu'il faut.
  if ((resultat.data ?? []).length === 0) retour(PARAMETRES, "ACCES_REFUSE");
  retour(PARAMETRES);
}

// ---------------------------------------------------------------------------
// Création d'un club
// ---------------------------------------------------------------------------

export async function creerClub(donnees: FormData): Promise<void> {
  const nom = texte(donnees, "nom", 80);
  if (nom.length === 0) retour("/club/nouveau", "NOM_DE_CLUB_INVALIDE");

  const avecStructure = donnees.get("avecStructure") !== null;
  const debut = date(donnees, "saisonDebut");
  const fin = date(donnees, "saisonFin");
  if (avecStructure && debut !== null && fin !== null && fin <= debut) {
    retour("/club/nouveau", "DATES_DANS_LE_MAUVAIS_ORDRE");
  }

  const supabase = await clientServeur();
  const { error } = await supabase.rpc("creer_club", {
    p_nom: nom,
    p_ville: texte(donnees, "ville", 80),
    p_pays: texte(donnees, "pays", 60),
    p_avec_structure: avecStructure,
    p_saison_libelle: texte(donnees, "saisonLibelle", 60),
    p_saison_debut: debut,
    p_saison_fin: fin,
    p_equipe_seniors: texte(donnees, "equipeSeniors", 60),
    p_equipe_reserve: texte(donnees, "equipeReserve", 60),
  });

  if (error !== null) retour("/club/nouveau", lireErreurBase(error));

  // Le club qu'on vient de créer devient actif de lui-même : c'est le club
  // rejoint le plus récemment, et on y est responsable (S-03, D74).
  retour(PARAMETRES);
}

// ---------------------------------------------------------------------------
// E05 — le club
// ---------------------------------------------------------------------------

export async function enregistrerClub(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const clubId = texte(donnees, "clubId", 40);
  const nom = texte(donnees, "nom", 80);
  if (nom.length === 0) retour(PARAMETRES, "NOM_DE_CLUB_INVALIDE");

  const supabase = await clientServeur();
  conclure(
    await supabase
      .from("clubs")
      .update({ nom, ville: texte(donnees, "ville", 80), pays: texte(donnees, "pays", 60) })
      .eq("id", clubId)
      .select("id")
  );
}

// ---------------------------------------------------------------------------
// E05 — la fiche du club, ses stades et son bureau (D85)
// ---------------------------------------------------------------------------

export async function enregistrerFicheClub(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const clubId = texte(donnees, "clubId", 40);
  const valeurs = lireFiche(donnees);
  if (valeurs === null) retour(PARAMETRES, "FICHE_CLUB_INVALIDE");

  const supabase = await clientServeur();
  conclure(await supabase.from("clubs").update(valeurs).eq("id", clubId).select("id"));
}

/** La place d'une nouvelle ligne : après les autres (99 au plus, comme la base). */
async function ordreSuivant(table: "club_stades" | "club_bureau", clubId: string): Promise<number> {
  const supabase = await clientServeur();
  const { count } = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    // `match` plutôt que `eq` : la table est une variable ici, et le test des
    // colonnes (`tests/unit/colonnes.test.ts`) lit les requêtes à la suite.
    .match({ club_id: clubId });
  return Math.min(99, (count ?? 0) + 1);
}

export async function ajouterStade(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const clubId = texte(donnees, "clubId", 40);
  const lu = lireDeuxTextes(
    donnees,
    { nom: "nom", max: 80 },
    { nom: "adresse", max: 200, obligatoire: false }
  );
  if (lu === null) retour(PARAMETRES, "FICHE_CLUB_INVALIDE");
  const [nom, adresse] = lu;
  const ordre = await ordreSuivant("club_stades", clubId);

  const supabase = await clientServeur();
  conclure(
    await supabase.from("club_stades").insert({ club_id: clubId, nom, adresse, ordre }).select("id")
  );
}

export async function supprimerStade(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const stadeId = texte(donnees, "stadeId", 40);
  const supabase = await clientServeur();
  conclure(await supabase.from("club_stades").delete().eq("id", stadeId).select("id"));
}

export async function ajouterMembreBureau(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const clubId = texte(donnees, "clubId", 40);
  const lu = lireDeuxTextes(
    donnees,
    { nom: "nom", max: 80 },
    { nom: "role", max: 80, obligatoire: true }
  );
  if (lu === null) retour(PARAMETRES, "FICHE_CLUB_INVALIDE");
  const [nom, fonction] = lu;
  const ordre = await ordreSuivant("club_bureau", clubId);

  const supabase = await clientServeur();
  conclure(
    await supabase.from("club_bureau").insert({ club_id: clubId, nom, role: fonction, ordre }).select("id")
  );
}

export async function supprimerMembreBureau(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const membreId = texte(donnees, "membreId", 40);
  const supabase = await clientServeur();
  conclure(await supabase.from("club_bureau").delete().eq("id", membreId).select("id"));
}

// ---------------------------------------------------------------------------
// E05 — saisons
// ---------------------------------------------------------------------------

export async function ajouterSaison(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const clubId = texte(donnees, "clubId", 40);
  const { libelle, debut, fin } = saison(donnees);

  const supabase = await clientServeur();
  conclure(
    await supabase
      .from("saisons")
      .insert({ club_id: clubId, libelle, debut, fin, active: donnees.get("active") !== null })
      .select("id")
  );
}

export async function enregistrerSaison(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const saisonId = texte(donnees, "saisonId", 40);
  const { libelle, debut, fin } = saison(donnees);

  const supabase = await clientServeur();
  conclure(
    await supabase
      .from("saisons")
      .update({ libelle, debut, fin })
      .eq("id", saisonId)
      .select("id")
  );
}

export async function activerSaison(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const saisonId = texte(donnees, "saisonId", 40);
  const supabase = await clientServeur();
  // Le déclencheur `une_seule_saison_active` désactive l'autre dans la même
  // transaction : l'écran n'a rien à orchestrer.
  conclure(
    await supabase.from("saisons").update({ active: true }).eq("id", saisonId).select("id")
  );
}

export async function supprimerSaison(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const saisonId = texte(donnees, "saisonId", 40);
  const supabase = await clientServeur();
  // `.select()` sur une suppression : sans lui, une ligne écartée par la RLS
  // ne rend AUCUNE erreur, et l'écran se rechargerait comme si c'était fait.
  conclure(await supabase.from("saisons").delete().eq("id", saisonId).select("id"));
}

// ---------------------------------------------------------------------------
// E05 — équipes
// ---------------------------------------------------------------------------

export async function ajouterEquipe(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const clubId = texte(donnees, "clubId", 40);
  const { nom, categorie, saisonId } = equipe(donnees);

  const supabase = await clientServeur();
  conclure(
    await supabase
      .from("equipes")
      .insert({ club_id: clubId, nom, categorie, saison_id: saisonId })
      .select("id")
  );
}

export async function enregistrerEquipe(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const equipeId = texte(donnees, "equipeId", 40);
  const { nom, categorie, saisonId } = equipe(donnees);

  const supabase = await clientServeur();
  conclure(
    await supabase
      .from("equipes")
      .update({ nom, categorie, saison_id: saisonId })
      .eq("id", equipeId)
      .select("id")
  );
}

export async function supprimerEquipe(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const equipeId = texte(donnees, "equipeId", 40);
  const supabase = await clientServeur();
  conclure(await supabase.from("equipes").delete().eq("id", equipeId).select("id"));
}

// ---------------------------------------------------------------------------
// E05 — membres et rôles
// ---------------------------------------------------------------------------

export async function enregistrerMembre(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const adhesionId = texte(donnees, "adhesionId", 40);
  const nouveauRole = role(donnees);
  const { perimetre, equipeId } = perimetreEtEquipe(donnees, nouveauRole);
  const fin = date(donnees, "fin");

  const supabase = await clientServeur();
  conclure(
    await supabase
      .from("adhesions")
      .update({ role: nouveauRole, perimetre, equipe_id: equipeId, fin })
      .eq("id", adhesionId)
      .select("id")
  );
}

export async function terminerAdhesion(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const adhesionId = texte(donnees, "adhesionId", 40);
  const supabase = await clientServeur();
  conclure(await supabase.from("adhesions").delete().eq("id", adhesionId).select("id"));
}

// ---------------------------------------------------------------------------
// E05 — invitations (S-01)
// ---------------------------------------------------------------------------

export async function creerInvitation(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const clubId = texte(donnees, "clubId", 40);
  const rolePropose = role(donnees);
  const { perimetre, equipeId } = perimetreEtEquipe(donnees, rolePropose);
  const email = texte(donnees, "email", 180);
  const auteur = await personneConnectee();

  const supabase = await clientServeur();
  conclure(
    await supabase
      .from("invitations")
      .insert({
        club_id: clubId,
        role: rolePropose,
        perimetre,
        equipe_id: equipeId,
        email: email.length > 0 ? email : null,
        cree_par: auteur?.id ?? null,
      })
      .select("id")
  );
}

export async function revoquerInvitation(donnees: FormData): Promise<void> {
  if ((await exigerModuleAction("reglages")) === null) retour(PARAMETRES, "MODULE_FERME");
  const invitationId = texte(donnees, "invitationId", 40);
  const supabase = await clientServeur();
  conclure(
    await supabase
      .from("invitations")
      .update({ revoquee_le: new Date().toISOString() })
      .eq("id", invitationId)
      .select("id")
  );
}

// ---------------------------------------------------------------------------
// S-01 — rejoindre un club avec un lien
// ---------------------------------------------------------------------------

export async function rejoindre(donnees: FormData): Promise<void> {
  const jeton = texte(donnees, "jeton", 60);
  // Un jeton est un UUID (0002) : autre chose ne vient pas d'un vrai lien, et ne
  // doit pas fabriquer une adresse de renvoi (audit du 18 déc. 2026).
  if (!estIdentifiant(jeton)) redirect("/accueil");
  const resultat = await rejoindreClub(jeton);

  // On repasse TOUJOURS par l'écran d'invitation, même quand ça a marché : la
  // personne doit lire ce qui s'est passé (« c'est fait », ou « vous étiez déjà
  // membre »). Un renvoi muet vers l'accueil laisse un doute.
  retour(`/invitation/${jeton}`, undefined, `etat=${resultat.etat}`);
}

/**
 * S-01 — « Utiliser un autre compte » sur la page d'invitation. Quelqu'un de déjà
 * connecté (le responsable qui essaie son propre lien, par exemple) ne doit pas
 * rejoindre par erreur avec SON compte : il ferme la session de ce navigateur
 * et repasse par la connexion, qui le ramène sur l'invitation.
 *
 * `scope: "local"` : seule la session de ce navigateur se ferme ; avec le défaut
 * (`global`), le responsable serait déconnecté de tous ses appareils.
 */
export async function changerDeComptePourInvitation(donnees: FormData): Promise<void> {
  const jeton = texte(donnees, "jeton", 60);
  try {
    const supabase = await clientServeur();
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Déjà déconnecté, ou pas de réseau : on va quand même à la connexion.
  }
  revalidatePath("/", "layout");
  // Le jeton reste un morceau de chemin, et l'écran de connexion filtre de
  // toute façon la suite (`destinationSure`).
  const suite = `/invitation/${encodeURIComponent(jeton)}`;
  redirect(`/connexion?suite=${encodeURIComponent(suite)}`);
}
