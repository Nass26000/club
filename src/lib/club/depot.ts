/**
 * Dépôt du Palier 2 : LE seul endroit qui parle aux tables `clubs`, `saisons`,
 * `equipes`, `adhesions`, `invitations` et `audit_log`.
 *
 * Deux règles de fabrication :
 *
 * 1. **Aucune requête n'ajoute de filtre de sécurité pour se protéger.** Les
 *    filtres `club_id` qu'on trouve ici servent à choisir QUOI afficher, pas à
 *    interdire : c'est la RLS qui interdit. Si une politique était fausse, les
 *    tests de `tests/rls/` le verraient — pas l'écran.
 * 2. **Aucune jointure PostgREST imbriquée.** Les clés étrangères composites
 *    (club_id, equipe_id) rendent l'imbrication ambiguë ; on fait plusieurs
 *    requêtes simples et on rassemble ici. C'est plus lisible et ça ne casse pas
 *    au premier changement de schéma.
 */

import { cache } from "react";

import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";

import { adhesionEnCours } from "./contexte";
import { ErreurBase, leverSiErreur, tableAbsente } from "./erreurs";
import type {
  Adhesion,
  Categorie,
  Club,
  Equipe,
  FicheClub,
  Invitation,
  LienInvitation,
  LigneAudit,
  Membre,
  Perimetre,
  ResultatAdhesion,
  Role,
  Saison,
} from "./types";

type LigneAdhesion = {
  id: string;
  club_id: string;
  user_id: string;
  role: Role;
  perimetre: Perimetre;
  equipe_id: string | null;
  debut: string;
  fin: string | null;
  cree_le: string;
};

type LigneSaison = {
  id: string;
  club_id: string;
  libelle: string;
  debut: string;
  fin: string;
  active: boolean;
};

type LigneEquipe = {
  id: string;
  club_id: string;
  saison_id: string | null;
  nom: string;
  categorie: Categorie;
};

type LigneInvitation = {
  id: string;
  jeton: string;
  role: Role;
  perimetre: Perimetre;
  equipe_id: string | null;
  email: string | null;
  expire_le: string;
  utilisee_le: string | null;
  revoquee_le: string | null;
};

type LigneAuditBrute = {
  id: string;
  action: LigneAudit["action"];
  table_cible: string;
  horodatage: string;
  user_id: string | null;
};

// ---------------------------------------------------------------------------
// Adhésions de la personne connectée (E02)
// ---------------------------------------------------------------------------

/**
 * Les adhésions de la personne connectée, enrichies du nom du club et de
 * l'équipe. La RLS garantit qu'on ne voit ici que les siennes.
 *
 * Rend un tableau vide — et non une erreur — quand la migration 0002 n'a pas
 * encore été jouée : l'accueil doit rester affichable.
 */
export async function listerMesAdhesions(): Promise<{
  adhesions: Adhesion[];
  basePasAJour: boolean;
}> {
  const moi = (await personneConnectee())?.id;
  if (moi === undefined) return { adhesions: [], basePasAJour: false };
  const supabase = await clientServeur();

  // Exactement la règle de la base : commencée, et pas encore finie. Un membre
  // « jusqu'au 30 juin » garde son accès jusque-là (D111) ; une adhésion qui ne
  // commence que plus tard n'est pas encore la sienne. Jour UTC, comme la base.
  const aujourdhui = new Date().toISOString().slice(0, 10);
  // En même temps, mes clubs et leurs équipes, pour les noms : la base (RLS) ne
  // rend que ceux dont je suis membre, inutile d'attendre les adhésions pour
  // savoir lesquels demander (D120 : chaque écran passe par ici).
  const [{ data: lignes, error }, clubs, equipes] = await Promise.all([
    supabase
      .from("adhesions")
      .select("id, club_id, user_id, role, perimetre, equipe_id, debut, fin, cree_le")
      .eq("user_id", moi)
      .or(`fin.is.null,fin.gte.${aujourdhui}`)
      .lte("debut", aujourdhui)
      .order("cree_le", { ascending: true })
      .returns<LigneAdhesion[]>(),
    supabase.from("clubs").select("id, nom, ville").returns<Pick<Club, "id" | "nom" | "ville">[]>(),
    supabase.from("equipes").select("id, nom").returns<{ id: string; nom: string }[]>(),
  ]);

  if (tableAbsente(error)) return { adhesions: [], basePasAJour: true };
  leverSiErreur(error);

  const brutes = lignes ?? [];
  if (brutes.length === 0) return { adhesions: [], basePasAJour: false };

  leverSiErreur(clubs.error);
  // Un membre de tout le club n'a pas d'équipe à nommer : cette lecture-là peut manquer.
  if (brutes.some((ligne) => ligne.equipe_id !== null)) leverSiErreur(equipes.error);
  const clubDe = new Map((clubs.data ?? []).map((club) => [club.id, club]));
  const nomsEquipes = new Map((equipes.data ?? []).map((equipe) => [equipe.id, equipe.nom]));

  return {
    adhesions: brutes
      .map((ligne) => ({
        id: ligne.id,
        clubId: ligne.club_id,
        clubNom: clubDe.get(ligne.club_id)?.nom ?? "",
        clubVille: clubDe.get(ligne.club_id)?.ville ?? null,
        userId: ligne.user_id,
        role: ligne.role,
        perimetre: ligne.perimetre,
        equipeId: ligne.equipe_id,
        equipeNom: nomDe(nomsEquipes, ligne.equipe_id),
        debut: ligne.debut,
        fin: ligne.fin,
        creeLe: ligne.cree_le,
      }))
      // Deuxième barrière, en code cette fois : la même règle que la base, pour
      // qu'un filtre oublié dans la requête ne passe pas inaperçu.
      .filter((adhesion) => adhesionEnCours(adhesion, aujourdhui)),
    basePasAJour: false,
  };
}

/** Le nom de chaque équipe citée ; les `null` (pas d'équipe) sont ignorés. */
async function lireNomsDEquipes(identifiants: (string | null)[]): Promise<Map<string, string>> {
  const cites = identifiants.filter((id): id is string => id !== null);
  if (cites.length === 0) return new Map();
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("equipes")
    .select("id, nom")
    .in("id", cites)
    .returns<{ id: string; nom: string }[]>();
  leverSiErreur(error);
  return new Map((data ?? []).map((ligne) => [ligne.id, ligne.nom]));
}

/** Le nom trouvé pour cet identifiant, ou `null`. */
function nomDe(noms: Map<string, string>, id: string | null): string | null {
  return id === null ? null : (noms.get(id) ?? null);
}

// ---------------------------------------------------------------------------
// Lectures d'un club (E05)
// ---------------------------------------------------------------------------

export async function lireClub(clubId: string): Promise<Club | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("clubs")
    .select("id, nom, ville, pays")
    .eq("id", clubId)
    .maybeSingle<Club>();
  leverSiErreur(error);
  return data ?? null;
}

type LigneFicheClub = {
  numero_affiliation: string | null;
  ligue: string | null;
  district: string | null;
  siege: string | null;
  couleurs: string | null;
  email_officiel: string | null;
  nombre_equipes: number | null;
};

/**
 * La fiche du club (D85). `"pas-a-jour"` tant que la migration 0016 n'est pas
 * jouée : les colonnes et les tables n'existent pas encore.
 */
export async function lireFicheClub(clubId: string): Promise<FicheClub | "pas-a-jour" | null> {
  const supabase = await clientServeur();
  const [
    { data: club, error },
    { data: stades, error: erreurStades },
    { data: bureau, error: erreurBureau },
  ] = await Promise.all([
    supabase
      .from("clubs")
      .select("numero_affiliation, ligue, district, siege, couleurs, email_officiel, nombre_equipes")
      .eq("id", clubId)
      .maybeSingle<LigneFicheClub>(),
    supabase
      .from("club_stades")
      .select("id, nom, adresse")
      .eq("club_id", clubId)
      .order("ordre", { ascending: true })
      .returns<{ id: string; nom: string; adresse: string }[]>(),
    supabase
      .from("club_bureau")
      .select("id, nom, role")
      .eq("club_id", clubId)
      .order("ordre", { ascending: true })
      .returns<{ id: string; nom: string; role: string }[]>(),
  ]);
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  if (club === null) return null;
  if (tableAbsente(erreurStades)) return "pas-a-jour";
  leverSiErreur(erreurStades);
  if (tableAbsente(erreurBureau)) return "pas-a-jour";
  leverSiErreur(erreurBureau);

  return {
    numeroAffiliation: club.numero_affiliation,
    ligue: club.ligue,
    district: club.district,
    siege: club.siege,
    couleurs: club.couleurs,
    emailOfficiel: club.email_officiel,
    nombreEquipes: club.nombre_equipes,
    stades: stades ?? [],
    bureau: bureau ?? [],
  };
}

export async function listerSaisons(clubId: string): Promise<Saison[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("saisons")
    .select("id, club_id, libelle, debut, fin, active")
    .eq("club_id", clubId)
    .order("debut", { ascending: false })
    .returns<LigneSaison[]>();
  leverSiErreur(error);
  return (data ?? []).map((ligne) => ({
    id: ligne.id,
    clubId: ligne.club_id,
    libelle: ligne.libelle,
    debut: ligne.debut,
    fin: ligne.fin,
    active: ligne.active,
  }));
}

/** `cache` : lues une fois par affichage, même quand plusieurs parties de l'écran les demandent. */
export const listerEquipes = cache(async function listerEquipes(clubId: string): Promise<Equipe[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("equipes")
    .select("id, club_id, saison_id, nom, categorie")
    .eq("club_id", clubId)
    // L'équipe première d'abord (« seniors_r3 » avant « reserve ») : c'est elle
    // que les écrans ouvrent quand aucune n'est choisie.
    .order("categorie", { ascending: false })
    .order("nom", { ascending: true })
    .returns<LigneEquipe[]>();
  leverSiErreur(error);
  return (data ?? []).map((ligne) => ({
    id: ligne.id,
    clubId: ligne.club_id,
    saisonId: ligne.saison_id,
    nom: ligne.nom,
    categorie: ligne.categorie,
  }));
});

/**
 * Les membres du club. Le nom vient de `profiles`, que seul un responsable du
 * club a le droit de lire (politique ajoutée par la migration 0002). Un nom
 * absent s'affiche donc vide plutôt que de faire échouer l'écran.
 */
export async function listerMembres(clubId: string): Promise<Membre[]> {
  const supabase = await clientServeur();
  const { data: lignes, error } = await supabase
    .from("adhesions")
    .select("id, club_id, user_id, role, perimetre, equipe_id, debut, fin")
    .eq("club_id", clubId)
    .order("role", { ascending: true })
    .returns<LigneAdhesion[]>();
  leverSiErreur(error);

  const brutes = lignes ?? [];
  const [noms, equipes] = await Promise.all([
    lireNoms([...new Set(brutes.map((ligne) => ligne.user_id))]),
    lireNomsDEquipes(brutes.map((ligne) => ligne.equipe_id)),
  ]);

  return brutes.map((ligne) => ({
    adhesionId: ligne.id,
    userId: ligne.user_id,
    nom: nomDe(noms, ligne.user_id),
    role: ligne.role,
    perimetre: ligne.perimetre,
    equipeId: ligne.equipe_id,
    equipeNom: nomDe(equipes, ligne.equipe_id),
    debut: ligne.debut,
    fin: ligne.fin,
  }));
}

async function lireNoms(identifiants: string[]): Promise<Map<string, string>> {
  if (identifiants.length === 0) return new Map();
  const supabase = await clientServeur();
  const { data } = await supabase
    .from("profiles")
    .select("id, nom")
    .in("id", identifiants)
    .returns<{ id: string; nom: string }[]>();
  return new Map((data ?? []).map((ligne) => [ligne.id, ligne.nom]));
}

export async function listerInvitations(clubId: string): Promise<Invitation[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("invitations")
    .select("id, jeton, role, perimetre, equipe_id, email, expire_le, utilisee_le, revoquee_le")
    .eq("club_id", clubId)
    .order("cree_le", { ascending: false })
    .returns<LigneInvitation[]>();
  leverSiErreur(error);

  const brutes = data ?? [];
  const equipes = await lireNomsDEquipes(brutes.map((ligne) => ligne.equipe_id));
  const maintenant = Date.now();

  return brutes.map((ligne) => ({
    id: ligne.id,
    jeton: ligne.jeton,
    role: ligne.role,
    perimetre: ligne.perimetre,
    equipeId: ligne.equipe_id,
    equipeNom: nomDe(equipes, ligne.equipe_id),
    email: ligne.email,
    expireLe: ligne.expire_le,
    utiliseeLe: ligne.utilisee_le,
    revoqueeLe: ligne.revoquee_le,
    etat:
      ligne.revoquee_le !== null
        ? "revoquee"
        : ligne.utilisee_le !== null
          ? "utilisee"
          : Date.parse(ligne.expire_le) <= maintenant
            ? "perimee"
            : "en_attente",
  }));
}

export async function lireAudit(clubId: string, limite = 20): Promise<LigneAudit[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("audit_log")
    .select("id, action, table_cible, horodatage, user_id")
    .eq("club_id", clubId)
    .order("horodatage", { ascending: false })
    .limit(limite)
    .returns<LigneAuditBrute[]>();
  leverSiErreur(error);

  const brutes = data ?? [];
  const noms = await lireNoms([
    ...new Set(brutes.map((ligne) => ligne.user_id).filter((id): id is string => id !== null)),
  ]);

  return brutes.map((ligne) => ({
    id: ligne.id,
    action: ligne.action,
    tableCible: ligne.table_cible,
    horodatage: ligne.horodatage,
    auteurNom: nomDe(noms, ligne.user_id),
  }));
}

// ---------------------------------------------------------------------------
// Invitations : ce qu'une personne pas encore membre peut voir et faire
// ---------------------------------------------------------------------------

export async function lireLienInvitation(jeton: string): Promise<LienInvitation> {
  type LigneLien = {
    etat: LienInvitation["etat"];
    club_nom: string | null;
    role: Role | null;
    perimetre: Perimetre | null;
    equipe_nom: string | null;
  };

  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("lire_invitation", { p_jeton: jeton });
  const lignes = (data ?? []) as LigneLien[];

  if (tableAbsente(error)) throw new ErreurBase("BASE_PAS_A_JOUR");
  // Un jeton mal formé fait échouer la conversion en uuid côté base : on dit
  // « inconnue », sans révéler si un jeton de cette forme existe.
  const ligne = error === null ? lignes[0] : undefined;
  if (ligne === undefined) {
    return { etat: "inconnue", clubNom: null, role: null, perimetre: null, equipeNom: null };
  }
  return {
    etat: ligne.etat,
    clubNom: ligne.club_nom,
    role: ligne.role,
    perimetre: ligne.perimetre,
    equipeNom: ligne.equipe_nom,
  };
}

export async function rejoindreClub(
  jeton: string
): Promise<{ etat: ResultatAdhesion; clubId: string | null; clubNom: string | null }> {
  type LigneAdhesionRejointe = {
    etat: ResultatAdhesion;
    club_id: string | null;
    club_nom: string | null;
  };

  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("rejoindre_club", { p_jeton: jeton });

  leverSiErreur(error);

  const ligne = ((data ?? []) as LigneAdhesionRejointe[])[0];
  if (ligne === undefined) return { etat: "inconnue", clubId: null, clubNom: null };
  return { etat: ligne.etat, clubId: ligne.club_id, clubNom: ligne.club_nom };
}
