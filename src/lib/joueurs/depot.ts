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
import { ErreurBase, lireErreurBase, tableAbsente } from "@/lib/club/erreurs";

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
  /** Absentes tant que la migration 0009 n'est pas jouée. */
  nationalite?: string | null;
  photo_le?: string | null;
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

const COLONNES_JOUEUR_0008 =
  "id, club_id, user_id, prenom, nom, date_naissance, postes, pied_fort, numero, taille_cm, " +
  "consentement_donnees_le, consentement_partage_le, representant_legal_nom, " +
  "representant_legal_contact, consentement_representant_le";

/** Avec la photo et la nationalité (migration 0009, D65). */
const COLONNES_JOUEUR = `${COLONNES_JOUEUR_0008}, nationalite, photo_le`;

/**
 * Une colonne inconnue (code 42703) : la migration 0009 n'est pas encore jouée.
 * On relit alors sans la photo ni la nationalité, plutôt que d'afficher « base
 * pas à jour » sur tout l'effectif pour deux champs facultatifs.
 */
function colonneAbsente(erreur: { code?: string; message?: string } | null): boolean {
  if (erreur === null) return false;
  return erreur.code === "42703" || /column .* does not exist/iu.test(erreur.message ?? "");
}

/** Le compartiment privé des photos (migration 0009). */
export const COMPARTIMENT_PHOTOS = "photos-joueurs";

/** Le seul emplacement possible d'une photo : la base refuse tout autre nom. */
export function cheminPhoto(clubId: string, joueurId: string): string {
  return `${clubId}/${joueurId}.webp`;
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
    nationalite: ligne.nationalite ?? null,
    photoLe: ligne.photo_le ?? null,
    consentementDonneesLe: ligne.consentement_donnees_le,
    consentementPartageLe: ligne.consentement_partage_le,
    representantLegalNom: ligne.representant_legal_nom,
    representantLegalContact: ligne.representant_legal_contact,
    consentementRepresentantLe: ligne.consentement_representant_le,
  };
}

function leverSiErreur(erreur: Parameters<typeof lireErreurBase>[0]): void {
  if (erreur === null) return;
  if (tableAbsente(erreur)) throw new ErreurBase("BASE_PAS_A_JOUR");
  throw new ErreurBase(lireErreurBase(erreur));
}

// ---------------------------------------------------------------------------
// E06 — liste de l'effectif
// ---------------------------------------------------------------------------

export type FiltresEffectif = {
  equipeId?: string | undefined;
  poste?: Poste | undefined;
  recherche?: string | undefined;
};

/**
 * L'effectif visible par la personne connectée. Un responsable voit tout son
 * club ; un entraîneur ses équipes ; un joueur, uniquement lui-même. Ce n'est
 * pas ce code qui le décide : il demande tout, et la base filtre.
 */
export async function listerJoueurs(
  clubId: string,
  filtres: FiltresEffectif = {}
): Promise<{ joueurs: ResumeJoueur[]; basePasAJour: boolean }> {
  const supabase = await clientServeur();

  const lire = (colonnes: string) => {
    let requete = supabase.from("joueurs").select(colonnes).eq("club_id", clubId);
    if (filtres.poste !== undefined) requete = requete.contains("postes", [filtres.poste]);
    return requete
      .order("numero", { ascending: true, nullsFirst: false })
      .order("nom", { ascending: true })
      .returns<LigneJoueur[]>();
  };

  let { data, error } = await lire(COLONNES_JOUEUR);
  if (colonneAbsente(error)) ({ data, error } = await lire(COLONNES_JOUEUR_0008));

  if (tableAbsente(error)) return { joueurs: [], basePasAJour: true };
  leverSiErreur(error);

  const lignes = data ?? [];
  if (lignes.length === 0) return { joueurs: [], basePasAJour: false };

  const rattachements = await lireRattachements(lignes.map((ligne) => ligne.id));
  const nomsEquipes = await lireNomsEquipes(clubId);

  const avecEquipes = lignes.map((ligne) => ({
    joueur: enJoueur(ligne),
    equipes: (rattachements.get(ligne.id) ?? []).map((lien) => ({
      id: lien.equipe_id,
      nom: nomsEquipes.get(lien.equipe_id) ?? "",
    })),
  }));

  const doublons = numerosEnDoublon(
    avecEquipes.map((element) => ({
      id: element.joueur.id,
      numero: element.joueur.numero,
      equipes: element.equipes,
    }))
  );

  const recherche = filtres.recherche?.trim().toLocaleLowerCase("fr-FR") ?? "";

  const joueurs = avecEquipes
    .filter((element) => {
      if (
        filtres.equipeId !== undefined &&
        !element.equipes.some((equipe) => equipe.id === filtres.equipeId)
      ) {
        return false;
      }
      if (recherche.length > 0) {
        const entier = `${element.joueur.prenom} ${element.joueur.nom}`.toLocaleLowerCase(
          "fr-FR"
        );
        if (!entier.includes(recherche)) return false;
      }
      return true;
    })
    .map((element) => ({
      ...element,
      // Aucun test validé n'existe avant le palier 5 : tout l'effectif est
      // « non évalué », et c'est l'état juste (T07).
      evalue: false,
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

async function lireNomsEquipes(clubId: string): Promise<Map<string, string>> {
  const supabase = await clientServeur();
  const { data } = await supabase
    .from("equipes")
    .select("id, nom")
    .eq("club_id", clubId)
    .returns<{ id: string; nom: string }[]>();
  return new Map((data ?? []).map((ligne) => [ligne.id, ligne.nom]));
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
  const lire = (colonnes: string) =>
    supabase
      .from("joueurs")
      .select(colonnes)
      .eq("id", joueurId)
      .eq("club_id", clubId)
      .maybeSingle<LigneJoueur>();

  let { data, error } = await lire(COLONNES_JOUEUR);
  if (colonneAbsente(error)) ({ data, error } = await lire(COLONNES_JOUEUR_0008));

  if (tableAbsente(error)) throw new ErreurBase("BASE_PAS_A_JOUR");
  if (error !== null) return null;
  if (data === null) return null;

  const joueur = enJoueur(data);
  const rattachements = await lireRattachements([joueur.id]);
  const nomsEquipes = await lireNomsEquipes(joueur.clubId);

  const liens: Rattachement[] = (rattachements.get(joueur.id) ?? []).map((lien) => ({
    id: lien.id,
    equipeId: lien.equipe_id,
    equipeNom: nomsEquipes.get(lien.equipe_id) ?? "",
    depuis: lien.depuis,
    jusqu: lien.jusqu,
  }));

  // Le droit de modifier est demandé À LA BASE, pas déduit du rôle affiché.
  const { data: peut } = await supabase.rpc("modifie_le_joueur", { p_joueur: joueur.id });

  // Doublon de numéro : seulement dans une équipe où ce joueur est rattaché.
  const { joueurs } = await listerJoueurs(joueur.clubId);
  const doublon = joueurs.some(
    (autre) => autre.joueur.id === joueur.id && autre.numeroEnDoublon
  );

  return {
    joueur,
    rattachements: liens,
    evalue: false,
    numeroEnDoublon: doublon,
    peutModifier: peut === true,
  };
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
  const identifiants = [
    ...new Set(lignes.map((ligne) => ligne.user_id).filter((id): id is string => id !== null)),
  ];

  const noms = new Map<string, string>();
  if (identifiants.length > 0) {
    const { data: profils } = await supabase
      .from("profiles")
      .select("id, nom")
      .in("id", identifiants)
      .returns<{ id: string; nom: string }[]>();
    for (const profil of profils ?? []) noms.set(profil.id, profil.nom);
  }

  return lignes.map((ligne) => ({
    id: ligne.id,
    horodatage: ligne.horodatage,
    auteurNom: ligne.user_id === null ? null : (noms.get(ligne.user_id) ?? null),
  }));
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
function colonnes(champs: ChampsJoueur, existant: Joueur | null): ColonnesJoueur {
  return {
    prenom: champs.prenom,
    nom: champs.nom,
    date_naissance: champs.dateNaissance,
    postes: champs.postes,
    pied_fort: champs.piedFort,
    numero: champs.numero,
    taille_cm: champs.tailleCm,
    consentement_donnees_le: dateDeConsentement(
      champs.consentementDonnees,
      existant?.consentementDonneesLe ?? null
    ),
    representant_legal_nom: champs.representantLegalNom,
    representant_legal_contact: champs.representantLegalContact,
    consentement_representant_le: dateDeConsentement(
      champs.consentementRepresentant,
      existant?.consentementRepresentantLe ?? null
    ),
  };
}

/**
 * Crée la fiche et son rattachement d'un seul tenant, par `creer_joueur()`.
 *
 * Pas d'insertion directe : une politique ne peut juger que du club et du rôle
 * au moment de la création, et un entraîneur fabriquait ainsi des fiches qu'il
 * ne pouvait plus ni ouvrir, ni rattacher, ni supprimer. La fonction l'oblige à
 * désigner une de ses équipes, donc il voit toujours ce qu'il vient de créer.
 */
export async function creerJoueur(
  clubId: string,
  champs: ChampsJoueur,
  equipeId: string | null
): Promise<string> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("creer_joueur", {
    p_club: clubId,
    p_prenom: champs.prenom,
    p_nom: champs.nom,
    p_date_naissance: champs.dateNaissance,
    p_postes: champs.postes,
    p_pied_fort: champs.piedFort,
    p_numero: champs.numero,
    p_equipe: equipeId,
  });

  leverSiErreur(error);
  if (typeof data !== "string") throw new ErreurBase("ACCES_REFUSE");

  // Le reste de la fiche (consentement au traitement, représentant légal) se
  // pose ensuite : `creer_joueur` ne prend que l'identité, pour rester lisible.
  // On lit l'erreur : sans cela, l'écran annoncerait « fiche enregistrée »
  // avec le représentant légal perdu.
  const { error: erreurReste } = await supabase
    .from("joueurs")
    .update(colonnes(champs, null))
    .eq("id", data);
  leverSiErreur(erreurReste);
  await enregistrerNationalite(data, champs.nationalite);

  return data;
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
  await enregistrerNationalite(joueurId, champs.nationalite);
}

/**
 * La nationalité s'écrit à part : tant que la migration 0009 n'est pas jouée,
 * la colonne n'existe pas, et elle ne doit pas faire échouer le reste de la
 * fiche, déjà enregistré. On le dit alors en orange (« base pas à jour »).
 */
async function enregistrerNationalite(
  joueurId: string,
  nationalite: string | null | undefined
): Promise<void> {
  if (nationalite === undefined) return;
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .update({ nationalite })
    .eq("id", joueurId)
    .select("id");
  if (colonneAbsente(error)) {
    // Rien à écrire de toute façon : on ne bloque pas la fiche pour un champ vide.
    if (nationalite === null) return;
    throw new ErreurBase("BASE_PAS_A_JOUR");
  }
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
  if (colonneAbsente(error)) throw new ErreurBase("BASE_PAS_A_JOUR");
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
  joueurs: readonly Pick<Joueur, "id" | "clubId" | "photoLe">[]
): Promise<Map<string, string>> {
  const avecPhoto = joueurs.filter((joueur) => joueur.photoLe !== null);
  if (avecPhoto.length === 0) return new Map();
  try {
    const supabase = await clientServeur();
    const { data } = await supabase.storage
      .from(COMPARTIMENT_PHOTOS)
      .createSignedUrls(
        avecPhoto.map((joueur) => cheminPhoto(joueur.clubId, joueur.id)),
        3600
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

export async function supprimerJoueur(joueurId: string): Promise<void> {
  const supabase = await clientServeur();

  // La photo d'abord (RGPD, D65) : une fois la fiche supprimée, plus aucune
  // politique ne permet de retirer le fichier, qui resterait stocké pour
  // toujours. Tant que la fiche existe, le responsable a encore ce droit.
  const { data: fiche } = await supabase
    .from("joueurs")
    .select("club_id")
    .eq("id", joueurId)
    .maybeSingle<{ club_id: string }>();
  if (fiche !== null) {
    await supabase.storage
      .from(COMPARTIMENT_PHOTOS)
      .remove([cheminPhoto(fiche.club_id, joueurId)])
      .catch(() => undefined);
  }

  const { data, error } = await supabase
    .from("joueurs")
    .delete()
    .eq("id", joueurId)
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
