/**
 * Dépôt du Palier 3 : LE seul endroit qui parle aux tables `joueurs` et
 * `joueurs_equipes`.
 *
 * Même discipline qu'au palier 2 :
 *   · les filtres `club_id` servent à choisir QUOI afficher, jamais à
 *     interdire. C'est la RLS qui interdit — et ici, c'est elle qui tient T03 ;
 *   · pas de jointure PostREST imbriquée : plusieurs requêtes simples, et on
 *     rassemble ici.
 */

import { clientServeur } from "@/lib/supabase/serveur";
import { listerEquipes } from "@/lib/club/depot";
import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";

import type { ApercuEffacement } from "./effacement";
import { dateDeConsentement } from "./saisie";
import {
  numerosEnDoublon,
  type ChampsJoueur,
  type FicheJoueur,
  type Joueur,
  type PiedFort,
  type Poste,
  type Rattachement,
  type ResumeJoueur,
} from "./types";

type LigneJoueur = {
  id: string;
  club_id: string;
  user_id: string | null;
  prenom: string;
  nom: string;
  date_naissance: string;
  postes: Poste[];
  pied_fort: PiedFort;
  taille_cm: number | null;
  nationalite: string | null;
  photo_le: string | null;
  numero: number | null;
  consentement_donnees_le: string | null;
  consentement_partage_le: string | null;
  representant_legal_nom: string | null;
  representant_legal_contact: string | null;
  consentement_representant_le: string | null;
};

type LigneRattachement = {
  id: string;
  joueur_id: string;
  equipe_id: string;
  depuis: string;
  jusqu: string | null;
};

const COLONNES_JOUEUR =
  "id, club_id, user_id, prenom, nom, date_naissance, postes, pied_fort, numero, taille_cm, " +
  "nationalite, photo_le, consentement_donnees_le, consentement_partage_le, " +
  "representant_legal_nom, representant_legal_contact, consentement_representant_le";

/** Le compartiment privé des photos (migration 0009). */
export const COMPARTIMENT_PHOTOS = "photos-joueurs";

/**
 * Le seul emplacement possible d'une photo : la base refuse tout autre nom.
 * En minuscules : un identifiant envoyé en MAJUSCULES désigne la même fiche,
 * et sans cela sa suppression laisserait la photo au stockage (RGPD, D65).
 */
export function cheminPhoto(clubId: string, joueurId: string): string {
  return `${clubId}/${joueurId}.webp`.toLowerCase();
}

function enJoueur(ligne: LigneJoueur): Joueur {
  return {
    id: ligne.id,
    clubId: ligne.club_id,
    userId: ligne.user_id,
    prenom: ligne.prenom,
    nom: ligne.nom,
    dateNaissance: ligne.date_naissance,
    postes: ligne.postes,
    piedFort: ligne.pied_fort,
    numero: ligne.numero,
    tailleCm: ligne.taille_cm,
    nationalite: ligne.nationalite,
    photoLe: ligne.photo_le,
    consentementDonneesLe: ligne.consentement_donnees_le,
    consentementPartageLe: ligne.consentement_partage_le,
    representantLegalNom: ligne.representant_legal_nom,
    representantLegalContact: ligne.representant_legal_contact,
    consentementRepresentantLe: ligne.consentement_representant_le,
  };
}

// ---------------------------------------------------------------------------
// E06 — liste de l'effectif
// ---------------------------------------------------------------------------

/**
 * L'effectif visible par la personne connectée. Un responsable voit tout son
 * club ; un entraîneur ses équipes ; un joueur, uniquement lui-même. Ce n'est
 * pas ce code qui le décide : il demande tout, et la base filtre.
 */
export async function listerJoueurs(
  clubId: string
): Promise<{ joueurs: ResumeJoueur[]; basePasAJour: boolean }> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .select(COLONNES_JOUEUR)
    .eq("club_id", clubId)
    .order("numero", { ascending: true, nullsFirst: false })
    .order("nom", { ascending: true })
    .returns<LigneJoueur[]>();

  if (tableAbsente(error)) return { joueurs: [], basePasAJour: true };
  leverSiErreur(error);

  const lignes = data ?? [];
  if (lignes.length === 0) return { joueurs: [], basePasAJour: false };

  const [rattachements, nomsEquipes] = await Promise.all([
    lireRattachements(lignes.map((ligne) => ligne.id)),
    lireNomsEquipes(clubId),
  ]);

  const avecEquipes = lignes.map((ligne) => ({
    joueur: enJoueur(ligne),
    equipes: (rattachements.get(ligne.id) ?? []).map((lien) => ({
      id: lien.equipe_id,
      nom: nomsEquipes.get(lien.equipe_id) ?? "",
    })),
  }));

  const doublons = numerosEnDoublon(
    avecEquipes.map((element) => ({ ...element.joueur, equipes: element.equipes }))
  );

  const joueurs = avecEquipes.map((element) => ({
    ...element,
    numeroEnDoublon: doublons.has(element.joueur.id),
  }));

  return { joueurs, basePasAJour: false };
}

/**
 * Les rattachements EN COURS, avec exactement les mêmes bornes que
 * `voit_le_joueur` dans la base : commencé, et pas encore terminé. Un simple
 * « jusqu est vide » laissait un rattachement daté jusqu'à la fin de saison
 * invisible à l'écran alors que la base le tenait pour actif — le joueur
 * s'affichait « sans équipe » et échappait à la détection de doublon.
 */
async function lireRattachements(
  joueurIds: string[]
): Promise<Map<string, LigneRattachement[]>> {
  if (joueurIds.length === 0) return new Map();
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs_equipes")
    .select("id, joueur_id, equipe_id, depuis, jusqu")
    .in("joueur_id", joueurIds)
    .lte("depuis", aujourdhui)
    .or(`jusqu.is.null,jusqu.gte.${aujourdhui}`)
    .returns<LigneRattachement[]>();
  leverSiErreur(error);

  const parJoueur = new Map<string, LigneRattachement[]>();
  for (const ligne of data ?? []) {
    const liste = parJoueur.get(ligne.joueur_id) ?? [];
    liste.push(ligne);
    parJoueur.set(ligne.joueur_id, liste);
  }
  return parJoueur;
}

/** Le nom de chaque équipe. Illisibles, les fiches s'affichent quand même, sans leur équipe. */
async function lireNomsEquipes(clubId: string): Promise<Map<string, string>> {
  const equipes = await listerEquipes(clubId).catch(() => []);
  return new Map(equipes.map((equipe) => [equipe.id, equipe.nom]));
}

// ---------------------------------------------------------------------------
// E07 — fiche joueur
// ---------------------------------------------------------------------------

/**
 * La fiche, ou `null` si la base ne la rend pas. `null` recouvre deux cas que
 * l'écran ne doit PAS distinguer : la fiche n'existe pas, ou elle existe mais
 * ne nous regarde pas (T03). Dire « vous n'avez pas le droit » révélerait son
 * existence.
 */
export async function lireJoueur(
  joueurId: string,
  clubId: string
): Promise<FicheJoueur | null> {
  const supabase = await clientServeur();

  // Bornée au club ACTIF (D30) : un responsable de deux clubs qui ouvre
  // l'adresse d'une fiche de l'autre club verrait sinon une fiche hors de son
  // contexte, et l'écran lui proposerait les équipes du mauvais club.
  const { data, error } = await supabase
    .from("joueurs")
    .select(COLONNES_JOUEUR)
    .eq("id", joueurId)
    .eq("club_id", clubId)
    .maybeSingle<LigneJoueur>();

  if (tableAbsente(error)) throw new ErreurBase("BASE_PAS_A_JOUR");
  leverSiErreur(error);
  if (data === null) return null;

  const joueur = enJoueur(data);
  const [rattachements, nomsEquipes, { data: peut }, { joueurs }] = await Promise.all([
    lireRattachements([joueur.id]),
    lireNomsEquipes(joueur.clubId),
    // Le droit de modifier est demandé À LA BASE, pas déduit du rôle affiché.
    supabase.rpc("modifie_le_joueur", { p_joueur: joueur.id }),
    // Tout l'effectif : pour savoir si son numéro est porté deux fois.
    listerJoueurs(joueur.clubId),
  ]);

  const liens: Rattachement[] = (rattachements.get(joueur.id) ?? []).map((lien) => ({
    id: lien.id,
    equipeId: lien.equipe_id,
    equipeNom: nomsEquipes.get(lien.equipe_id) ?? "",
    depuis: lien.depuis,
    jusqu: lien.jusqu,
  }));

  // Doublon de numéro : seulement dans une équipe où ce joueur est rattaché.
  const doublon = joueurs.some(
    (autre) => autre.joueur.id === joueur.id && autre.numeroEnDoublon
  );

  return {
    joueur,
    rattachements: liens,
    numeroEnDoublon: doublon,
    peutModifier: peut === true,
  };
}

/**
 * La fiche reliée à ce compte dans ce club, ou `null` : l'espace du joueur
 * (D78). Sans les équipes ni le droit de modifier, que cet écran lit à part ou
 * n'affiche pas (D120 : `lireJoueur` relirait aussi tout l'effectif).
 */
export async function lireFicheDuCompte(clubId: string, compteId: string): Promise<Joueur | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .select(COLONNES_JOUEUR)
    .eq("club_id", clubId)
    .eq("user_id", compteId)
    .limit(1)
    .returns<LigneJoueur[]>();
  if (tableAbsente(error)) throw new ErreurBase("BASE_PAS_A_JOUR");
  leverSiErreur(error);
  const ligne = data?.[0];
  return ligne === undefined ? null : enJoueur(ligne);
}

/** Ses équipes du moment : un rattachement commencé, sans date de fin. */
export async function lireEquipesActives(
  joueur: Pick<Joueur, "id" | "clubId">
): Promise<{ id: string; nom: string }[]> {
  const [rattachements, noms] = await Promise.all([
    lireRattachements([joueur.id]),
    lireNomsEquipes(joueur.clubId),
  ]);
  return (rattachements.get(joueur.id) ?? [])
    .filter((lien) => lien.jusqu === null)
    .map((lien) => ({ id: lien.equipe_id, nom: noms.get(lien.equipe_id) ?? "" }));
}

/**
 * Journalise la consultation d'une fiche (PRD §3, transverse). La base décide
 * elle-même s'il y a lieu d'écrire : elle ne journalise pas quelqu'un qui lit
 * sa propre fiche, ni deux fois la même en dix minutes.
 */
export async function journaliserAccesFiche(joueurId: string): Promise<void> {
  try {
    const supabase = await clientServeur();
    await supabase.rpc("journaliser_acces", { p_table: "joueurs", p_ligne: joueurId });
  } catch {
    // Un journal qui tombe ne doit pas emporter l'écran avec lui.
  }
}

export type LigneAccesFiche = {
  id: string;
  horodatage: string;
  auteurNom: string | null;
};

/** Les dernières consultations d'une fiche. Lisible par le responsable seul. */
export async function lireAccesFiche(
  joueurId: string,
  limite = 10
): Promise<LigneAccesFiche[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("audit_log")
    .select("id, horodatage, user_id")
    .eq("table_cible", "joueurs")
    .eq("ligne_id", joueurId)
    .eq("action", "acces")
    .order("horodatage", { ascending: false })
    .limit(limite)
    .returns<{ id: string; horodatage: string; user_id: string | null }[]>();

  if (error !== null) return [];

  const lignes = data ?? [];
  const noms = await nomsDesProfils(lignes.map((ligne) => ligne.user_id));

  return lignes.map((ligne) => ({
    id: ligne.id,
    horodatage: ligne.horodatage,
    auteurNom: ligne.user_id === null ? null : (noms.get(ligne.user_id) ?? null),
  }));
}

/** Le nom de chaque profil cité (les `null` et les doublons sont écartés). */
export async function nomsDesProfils(
  identifiants: readonly (string | null)[]
): Promise<Map<string, string>> {
  const uniques = [...new Set(identifiants)].filter((id): id is string => id !== null);
  if (uniques.length === 0) return new Map();
  const supabase = await clientServeur();
  const { data } = await supabase
    .from("profiles")
    .select("id, nom")
    .in("id", uniques)
    .returns<{ id: string; nom: string }[]>();
  return new Map((data ?? []).map((profil) => [profil.id, profil.nom]));
}

// ---------------------------------------------------------------------------
// Écritures
// ---------------------------------------------------------------------------

type ColonnesJoueur = Record<string, unknown>;

/**
 * `consentement_partage_le` n'est PAS là, et ce n'est pas un oubli : il
 * appartient au joueur, qui le pose par `enregistrer_consentement()`. Le club
 * n'a pas le droit d'écrire cette colonne, et un consentement coché par
 * quelqu'un d'autre ne prouverait rien (PRD §2, XI-02).
 */
function colonnes(champs: ChampsJoueur, existant: Joueur): ColonnesJoueur {
  return {
    prenom: champs.prenom,
    nom: champs.nom,
    date_naissance: champs.dateNaissance,
    postes: champs.postes,
    pied_fort: champs.piedFort,
    numero: champs.numero,
    taille_cm: champs.tailleCm,
    // `undefined` : le formulaire n'a pas ce champ, on n'y touche pas.
    ...(champs.nationalite === undefined ? {} : { nationalite: champs.nationalite }),
    consentement_donnees_le: dateDeConsentement(
      champs.consentementDonnees,
      existant.consentementDonneesLe
    ),
    representant_legal_nom: champs.representantLegalNom,
    representant_legal_contact: champs.representantLegalContact,
    consentement_representant_le: dateDeConsentement(
      champs.consentementRepresentant,
      existant.consentementRepresentantLe
    ),
  };
}

/**
 * Lie une fiche au compte d'un membre du club. Ce lien donne le droit de lire
 * la fiche : il passe par une fonction qui vérifie que le compte est bien
 * membre, et que personne ne se l'attribue au passage.
 */
export async function rattacherCompte(
  joueurId: string,
  compteId: string | null
): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("rattacher_compte_au_joueur", {
    p_joueur: joueurId,
    p_compte: compteId,
  });
  leverSiErreur(error);
}

export async function modifierJoueur(
  joueurId: string,
  champs: ChampsJoueur,
  existant: Joueur
): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .update(colonnes(champs, existant))
    .eq("id", joueurId)
    .select("id");

  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

/**
 * Dépose (ou remplace) la photo du joueur, puis date le dépôt sur la fiche.
 * Le droit est vérifié par la base, deux fois : par la politique du stockage
 * (qui peut modifier la fiche) et par celle de la table.
 */
export async function deposerPhotoJoueur(
  clubId: string,
  joueurId: string,
  image: Blob
): Promise<void> {
  const supabase = await clientServeur();
  const { error: erreurDepot } = await supabase.storage
    .from(COMPARTIMENT_PHOTOS)
    .upload(cheminPhoto(clubId, joueurId), image, {
      // WebP en général ; JPEG depuis un Safari qui ne sait pas écrire le WebP.
      contentType: image.type === "image/jpeg" ? "image/jpeg" : "image/webp",
      upsert: true,
      cacheControl: "3600",
    });
  if (erreurDepot !== null) {
    throw new ErreurBase(
      /bucket not found/iu.test(erreurDepot.message) ? "BASE_PAS_A_JOUR" : "ACCES_REFUSE"
    );
  }
  await daterPhoto(joueurId, new Date().toISOString());
}

/** Retire la photo : le fichier d'abord, puis la date sur la fiche. */
export async function retirerPhotoJoueur(clubId: string, joueurId: string): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.storage
    .from(COMPARTIMENT_PHOTOS)
    .remove([cheminPhoto(clubId, joueurId)]);
  if (error !== null) throw new ErreurBase("ACCES_REFUSE");
  await daterPhoto(joueurId, null);
}

async function daterPhoto(joueurId: string, quand: string | null): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .update({ photo_le: quand })
    .eq("id", joueurId)
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

/**
 * Les adresses des photos d'une liste de joueurs, en UN seul appel : une
 * adresse signée, valable une heure. La base ne rend une adresse que pour les
 * photos que la personne a le droit de voir ; les autres restent absentes et
 * l'écran affiche les initiales.
 */
export async function adressesPhotos(
  joueurs: readonly Pick<Joueur, "id" | "clubId" | "photoLe">[],
  dureeSecondes = 3600
): Promise<Map<string, string>> {
  const avecPhoto = joueurs.filter((joueur) => joueur.photoLe !== null);
  if (avecPhoto.length === 0) return new Map();
  try {
    const supabase = await clientServeur();
    const { data } = await supabase.storage
      .from(COMPARTIMENT_PHOTOS)
      .createSignedUrls(
        avecPhoto.map((joueur) => cheminPhoto(joueur.clubId, joueur.id)),
        dureeSecondes
      );
    const adresses = new Map<string, string>();
    for (const [index, ligne] of (data ?? []).entries()) {
      const joueur = avecPhoto[index];
      if (joueur !== undefined && ligne.signedUrl !== null && ligne.error === null) {
        // La date du dépôt dans l'adresse : une photo remplacée ne reste pas
        // affichée depuis le cache du téléphone.
        const version = encodeURIComponent(joueur.photoLe ?? "");
        adresses.set(joueur.id, `${ligne.signedUrl}&v=${version}`);
      }
    }
    return adresses;
  } catch {
    return new Map();
  }
}

/** Ce qui partira avec un joueur, compté par la base (D112). `null` sans la 0027. */
export async function lireApercuEffacement(joueurId: string): Promise<ApercuEffacement | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("apercu_effacement_joueur", { p_joueur: joueurId });
  if (tableAbsente(error)) return null;
  leverSiErreur(error);
  const ligne = ((data ?? []) as Record<string, number>[])[0];
  if (ligne === undefined) throw new ErreurBase("ACCES_REFUSE");
  const compte = (colonne: string) => Number(ligne[colonne] ?? 0);
  return {
    mesures: compte("mesures"),
    mesuresPubliees: compte("mesures_publiees"),
    videos: compte("videos"),
    duels: compte("duels"),
    notes: compte("notes"),
    feuilles: compte("feuilles"),
    evenements: compte("evenements"),
  };
}

/**
 * Efface un joueur et tout ce que le club sait de lui (responsable, D112).
 *
 * La photo d'abord (RGPD, D65) : une fois la fiche partie, plus aucune règle ne
 * permet de retirer le fichier. On en garde une copie le temps de l'opération :
 * si la base refuse, la photo est remise, la fiche reste entière.
 */
export async function effacerJoueur(clubId: string, joueurId: string): Promise<void> {
  const supabase = await clientServeur();
  // Le droit d'abord : un entraîneur peut retirer une photo, pas effacer une fiche.
  const { data: responsable } = await supabase.rpc("a_role", { p_club: clubId, p_role: "responsable" });
  if (responsable !== true) throw new ErreurBase("ACCES_REFUSE");
  // Et la fiche est bien de CE club : la photo est rangée dans le dossier du club.
  const { data: fiche, error: erreurFiche } = await supabase
    .from("joueurs")
    .select("id")
    .eq("id", joueurId)
    .eq("club_id", clubId)
    .maybeSingle();
  leverSiErreur(erreurFiche);
  if (fiche === null) throw new ErreurBase("ACCES_REFUSE");

  const photos = supabase.storage.from(COMPARTIMENT_PHOTOS);
  const chemin = cheminPhoto(clubId, joueurId);
  // Une photo existe mais ne se copie pas (réseau) : on s'arrête avant de la retirer.
  const { data: rangees, error: erreurListe } = await photos.list(clubId, { search: joueurId });
  if (erreurListe !== null) throw new ErreurBase("INATTENDUE");
  const { data: copie } = rangees.length === 0 ? { data: null } : await photos.download(chemin);
  if (rangees.length > 0 && copie === null) throw new ErreurBase("INATTENDUE");
  // `remove` ne lève pas, il rend son erreur.
  const { error: erreurPhoto } = await photos.remove([chemin]);
  if (erreurPhoto !== null) throw new ErreurBase("ACCES_REFUSE");

  try {
    const { error } = await supabase.rpc("effacer_joueur", { p_joueur: joueurId });
    if (tableAbsente(error)) await supprimerFicheSeule(clubId, joueurId);
    else leverSiErreur(error);
  } catch (souci) {
    if (copie !== null) {
      const { error: erreurRemise } = await photos.upload(chemin, copie, {
        contentType: copie.type === "image/jpeg" ? "image/jpeg" : "image/webp",
        upsert: false,
        cacheControl: "3600",
      });
      // La fiche est entière, sauf sa photo : la personne doit le savoir.
      if (erreurRemise !== null) throw new ErreurBase("PHOTO_NON_REMISE");
    }
    throw souci;
  }
}

/** Sans la 0027 : la fiche seule, que la base refuse si le joueur a été évalué. */
async function supprimerFicheSeule(clubId: string, joueurId: string): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .delete()
    .eq("id", joueurId)
    .eq("club_id", clubId)
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

export async function rattacherEquipe(
  clubId: string,
  joueurId: string,
  equipeId: string
): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs_equipes")
    .insert({ club_id: clubId, joueur_id: joueurId, equipe_id: equipeId })
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

export async function detacherEquipe(rattachementId: string): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs_equipes")
    .delete()
    .eq("id", rattachementId)
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

/**
 * Le joueur enregistre lui-même son accord pour partager sa carte de résultats
 * (PRD §2, XI-02). La base n'accepte cette écriture que du titulaire de la
 * fiche : le club ne peut pas consentir à sa place (D36).
 */
export async function enregistrerConsentementPartage(
  joueurId: string,
  accepte: boolean
): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("enregistrer_consentement", {
    p_joueur: joueurId,
    p_partage: accepte,
  });
  leverSiErreur(error);
}

// ---------------------------------------------------------------------------
// « Qui es-tu ? » : le joueur choisit sa fiche en arrivant au club (D135, 0033)
// ---------------------------------------------------------------------------

/** Une fiche libre du club, telle que la base la montre : colonnes listées. */
export type FicheAChoisir = {
  id: string;
  prenom: string;
  nom: string;
  postes: Poste[];
  numero: number | null;
};

/**
 * Les fiches que le compte connecté peut choisir dans ce club. La base décide
 * seule (joueur actif, encore sans fiche, fiches sans compte et non archivées) :
 * le filtre `club_id` ne fait que choisir le club affiché.
 * Migration 0033 pas jouée : liste vide, l'écran garde son ancien message.
 */
export async function lireFichesAChoisir(clubId: string): Promise<FicheAChoisir[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("fiches_a_choisir");
  if (error !== null && (error.code === "PGRST202" || tableAbsente(error))) return [];
  leverSiErreur(error);
  const lignes = (data ?? []) as (FicheAChoisir & { club_id: string })[];
  return lignes
    .filter((l) => l.club_id === clubId)
    .map(({ id, prenom, nom, postes, numero }) => ({ id, prenom, nom, postes, numero }));
}

/** Relie le compte connecté à la fiche choisie. La base vérifie tout (D135). */
export async function choisirMaFiche(joueurId: string): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("choisir_ma_fiche", { p_joueur: joueurId });
  leverSiErreur(error);
}

/**
 * Quand le titulaire actuel a choisi lui-même cette fiche (« Qui es-tu ? »,
 * D135), la date de ce choix, lue dans le journal (responsable seul, RLS).
 * `null` : fiche reliée par le responsable, ou journal illisible.
 */
export async function lireChoixDuJoueur(
  joueurId: string,
  titulaire: string
): Promise<string | null> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("audit_log")
    .select("horodatage")
    .eq("table_cible", "joueurs")
    .eq("ligne_id", joueurId)
    .eq("action", "modification")
    .eq("user_id", titulaire)
    .contains("details", { fiche_choisie_par_le_joueur: true })
    .order("horodatage", { ascending: false })
    .limit(1)
    .returns<{ horodatage: string }[]>();
  if (error !== null) return null;
  return data?.[0]?.horodatage ?? null;
}
