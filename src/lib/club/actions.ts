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
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { clientServeur } from "@/lib/supabase/serveur";

import { NOM_COOKIE_CONTEXTE } from "./contexte";
import { listerMesAdhesions, rejoindreClub } from "./depot";
import { lireErreurBase, type CodeErreurBase } from "./erreurs";
import { estCategorie, estPerimetre, estRole, type Perimetre, type Role } from "./types";

const UN_AN_EN_SECONDES = 60 * 60 * 24 * 365;
const FORME_DATE = /^\d{4}-\d{2}-\d{2}$/u;

function texte(donnees: FormData, nom: string, longueurMax: number): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur.trim().slice(0, longueurMax) : "";
}

function date(donnees: FormData, nom: string): string | null {
  const valeur = texte(donnees, nom, 10);
  return FORME_DATE.test(valeur) ? valeur : null;
}

function role(donnees: FormData, nom: string): Role | null {
  const valeur = donnees.get(nom);
  return estRole(valeur) ? valeur : null;
}

/**
 * Le couple périmètre / équipe doit rester cohérent : « tout le club » sans
 * équipe, « une équipe » avec. La base a la même contrainte, en dur.
 */
function perimetreEtEquipe(donnees: FormData): { perimetre: Perimetre; equipeId: string | null } {
  const brut = donnees.get("perimetre");
  const perimetre: Perimetre = estPerimetre(brut) ? brut : "club";
  const equipe = texte(donnees, "equipeId", 40);
  if (perimetre === "equipe" && equipe.length > 0) return { perimetre: "equipe", equipeId: equipe };
  return { perimetre: "club", equipeId: null };
}

/** Un seul chemin de sortie : on revient à l'écran, avec ou sans message. */
function retour(chemin: string, erreur?: CodeErreurBase, extra?: string): never {
  const parties: string[] = [];
  if (erreur !== undefined) parties.push(`erreur=${erreur}`);
  if (extra !== undefined) parties.push(extra);
  revalidatePath(chemin);
  redirect(parties.length === 0 ? chemin : `${chemin}?${parties.join("&")}`);
}

async function poserCookieContexte(adhesionId: string): Promise<void> {
  const magasin = await cookies();
  magasin.set(NOM_COOKIE_CONTEXTE, adhesionId, {
    path: "/",
    maxAge: UN_AN_EN_SECONDES,
    sameSite: "lax",
    httpOnly: true,
  });
}

// ---------------------------------------------------------------------------
// E02 — contexte actif
// ---------------------------------------------------------------------------

export async function choisirContexte(donnees: FormData): Promise<void> {
  const adhesionId = texte(donnees, "adhesionId", 40);
  // On ne croit pas le formulaire : l'adhésion doit être l'une des siennes.
  const { adhesions } = await listerMesAdhesions();
  if (!adhesions.some((adhesion) => adhesion.id === adhesionId)) {
    retour("/contexte", "CONTEXTE_INCONNU");
  }
  await poserCookieContexte(adhesionId);
  retour("/accueil");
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
  const { data: identifiantDuClub, error } = await supabase.rpc("creer_club", {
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

  // Le club actif devient celui qu'on vient de créer. On se sert de
  // l'identifiant que `creer_club` rend : chercher « une adhésion de
  // responsable » suffisait tant qu'on n'avait qu'un club, et désignait
  // n'importe lequel des siens au deuxième.
  const nouveau = typeof identifiantDuClub === "string" ? identifiantDuClub : null;
  const { adhesions } = await listerMesAdhesions();
  const sienne = adhesions.find(
    (adhesion) => adhesion.clubId === nouveau && adhesion.role === "responsable"
  );
  if (sienne !== undefined) await poserCookieContexte(sienne.id);

  retour("/club/parametres");
}

// ---------------------------------------------------------------------------
// E05 — le club
// ---------------------------------------------------------------------------

export async function enregistrerClub(donnees: FormData): Promise<void> {
  const clubId = texte(donnees, "clubId", 40);
  const nom = texte(donnees, "nom", 80);
  if (nom.length === 0) retour("/club/parametres", "NOM_DE_CLUB_INVALIDE");

  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("clubs")
    .update({ nom, ville: texte(donnees, "ville", 80), pays: texte(donnees, "pays", 60) })
    .eq("id", clubId)
    .select("id");

  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  // Zéro ligne modifiée = la RLS a filtré : la personne n'est pas responsable.
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

// ---------------------------------------------------------------------------
// E05 — saisons
// ---------------------------------------------------------------------------

export async function ajouterSaison(donnees: FormData): Promise<void> {
  const clubId = texte(donnees, "clubId", 40);
  const libelle = texte(donnees, "libelle", 60);
  const debut = date(donnees, "debut");
  const fin = date(donnees, "fin");

  if (libelle.length === 0) retour("/club/parametres", "NOM_DE_SAISON_INVALIDE");
  if (debut === null || fin === null || fin <= debut) {
    retour("/club/parametres", "DATES_DANS_LE_MAUVAIS_ORDRE");
  }

  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("saisons")
    .insert({
      club_id: clubId,
      libelle,
      debut,
      fin,
      active: donnees.get("active") !== null,
    })
    .select("id");

  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

export async function enregistrerSaison(donnees: FormData): Promise<void> {
  const saisonId = texte(donnees, "saisonId", 40);
  const libelle = texte(donnees, "libelle", 60);
  const debut = date(donnees, "debut");
  const fin = date(donnees, "fin");

  if (libelle.length === 0) retour("/club/parametres", "NOM_DE_SAISON_INVALIDE");
  if (debut === null || fin === null || fin <= debut) {
    retour("/club/parametres", "DATES_DANS_LE_MAUVAIS_ORDRE");
  }

  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("saisons")
    .update({ libelle, debut, fin })
    .eq("id", saisonId)
    .select("id");

  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

export async function activerSaison(donnees: FormData): Promise<void> {
  const saisonId = texte(donnees, "saisonId", 40);
  const supabase = await clientServeur();
  // Le déclencheur `une_seule_saison_active` désactive l'autre dans la même
  // transaction : l'écran n'a rien à orchestrer.
  const { data, error } = await supabase
    .from("saisons")
    .update({ active: true })
    .eq("id", saisonId)
    .select("id");

  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

export async function supprimerSaison(donnees: FormData): Promise<void> {
  const saisonId = texte(donnees, "saisonId", 40);
  const supabase = await clientServeur();
  // `.select()` sur une suppression : sans lui, une ligne écartée par la RLS
  // ne rend AUCUNE erreur, et l'écran se rechargerait comme si c'était fait.
  const { data, error } = await supabase
    .from("saisons")
    .delete()
    .eq("id", saisonId)
    .select("id");
  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

// ---------------------------------------------------------------------------
// E05 — équipes
// ---------------------------------------------------------------------------

export async function ajouterEquipe(donnees: FormData): Promise<void> {
  const clubId = texte(donnees, "clubId", 40);
  const nom = texte(donnees, "nom", 60);
  const brutCategorie = donnees.get("categorie");
  if (nom.length === 0) retour("/club/parametres", "NOM_D_EQUIPE_INVALIDE");
  if (!estCategorie(brutCategorie)) retour("/club/parametres", "INATTENDUE");

  const saisonId = texte(donnees, "saisonId", 40);

  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("equipes")
    .insert({
      club_id: clubId,
      nom,
      categorie: brutCategorie,
      saison_id: saisonId.length > 0 ? saisonId : null,
    })
    .select("id");

  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

export async function enregistrerEquipe(donnees: FormData): Promise<void> {
  const equipeId = texte(donnees, "equipeId", 40);
  const nom = texte(donnees, "nom", 60);
  const brutCategorie = donnees.get("categorie");
  if (nom.length === 0) retour("/club/parametres", "NOM_D_EQUIPE_INVALIDE");
  if (!estCategorie(brutCategorie)) retour("/club/parametres", "INATTENDUE");

  const saisonId = texte(donnees, "saisonId", 40);

  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("equipes")
    .update({
      nom,
      categorie: brutCategorie,
      saison_id: saisonId.length > 0 ? saisonId : null,
    })
    .eq("id", equipeId)
    .select("id");

  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

export async function supprimerEquipe(donnees: FormData): Promise<void> {
  const equipeId = texte(donnees, "equipeId", 40);
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("equipes")
    .delete()
    .eq("id", equipeId)
    .select("id");
  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

// ---------------------------------------------------------------------------
// E05 — membres et rôles
// ---------------------------------------------------------------------------

export async function enregistrerMembre(donnees: FormData): Promise<void> {
  const adhesionId = texte(donnees, "adhesionId", 40);
  const nouveauRole = role(donnees, "role");
  if (nouveauRole === null) retour("/club/parametres", "INATTENDUE");

  const { perimetre, equipeId } = perimetreEtEquipe(donnees);
  // Un responsable administre tout le club : jamais limité à une équipe.
  // Même contrainte en base, qui refuserait l'écriture.
  const perimetreFinal: Perimetre = nouveauRole === "responsable" ? "club" : perimetre;
  const equipeFinale = perimetreFinal === "equipe" ? equipeId : null;
  const fin = date(donnees, "fin");

  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("adhesions")
    .update({
      role: nouveauRole,
      perimetre: perimetreFinal,
      equipe_id: equipeFinale,
      fin,
    })
    .eq("id", adhesionId)
    .select("id");

  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

export async function terminerAdhesion(donnees: FormData): Promise<void> {
  const adhesionId = texte(donnees, "adhesionId", 40);
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("adhesions")
    .delete()
    .eq("id", adhesionId)
    .select("id");
  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

// ---------------------------------------------------------------------------
// E05 — invitations (S-01)
// ---------------------------------------------------------------------------

export async function creerInvitation(donnees: FormData): Promise<void> {
  const clubId = texte(donnees, "clubId", 40);
  const rolePropose = role(donnees, "role");
  if (rolePropose === null) retour("/club/parametres", "INATTENDUE");

  const { perimetre, equipeId } = perimetreEtEquipe(donnees);
  const perimetreFinal: Perimetre = rolePropose === "responsable" ? "club" : perimetre;
  const equipeFinale = perimetreFinal === "equipe" ? equipeId : null;
  const email = texte(donnees, "email", 180);

  const supabase = await clientServeur();
  const { data: utilisateur } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("invitations")
    .insert({
      club_id: clubId,
      role: rolePropose,
      perimetre: perimetreFinal,
      equipe_id: equipeFinale,
      email: email.length > 0 ? email : null,
      cree_par: utilisateur.user?.id ?? null,
    })
    .select("id");

  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

export async function revoquerInvitation(donnees: FormData): Promise<void> {
  const invitationId = texte(donnees, "invitationId", 40);
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("invitations")
    .update({ revoquee_le: new Date().toISOString() })
    .eq("id", invitationId)
    .select("id");

  if (error !== null) retour("/club/parametres", lireErreurBase(error));
  if ((data ?? []).length === 0) retour("/club/parametres", "ACCES_REFUSE");
  retour("/club/parametres");
}

// ---------------------------------------------------------------------------
// S-01 — rejoindre un club avec un lien
// ---------------------------------------------------------------------------

export async function rejoindre(donnees: FormData): Promise<void> {
  const jeton = texte(donnees, "jeton", 60);
  const resultat = await rejoindreClub(jeton);

  if (resultat.etat === "rejoint" || resultat.etat === "deja_membre") {
    const { adhesions } = await listerMesAdhesions();
    const sienne = adhesions.find((adhesion) => adhesion.clubId === resultat.clubId);
    if (sienne !== undefined) await poserCookieContexte(sienne.id);
  }

  // On repasse TOUJOURS par l'écran d'invitation, même quand ça a marché : la
  // personne doit lire ce qui s'est passé (« c'est fait », ou « vous étiez déjà
  // membre »). Un renvoi muet vers l'accueil laisse un doute.
  retour(`/invitation/${jeton}`, undefined, `etat=${resultat.etat}`);
}
