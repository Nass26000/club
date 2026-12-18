/**
 * Dépôt des Shorts du club (D89, D92) : le seul endroit qui appelle les fonctions
 * `*_short*` de la base et le stockage `shorts-club`. Tout passe par la
 * session de la personne connectée : la base décide qui lit et qui écrit.
 */

import { leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

import { COMPARTIMENT_SHORTS_NAVIGATEUR } from "./compartiment";
import { estDestinationShort, type DestinationShort, type ShortDuClub, type ShortVisible } from "./types";

const COMPARTIMENT_SHORTS = COMPARTIMENT_SHORTS_NAVIGATEUR;
/** Une heure : une adresse partagée hors de l'application ne sert pas longtemps. */
const DUREE_ADRESSE_S = 3600;

async function adresses(chemins: readonly string[]): Promise<Map<string, string>> {
  const resultat = new Map<string, string>();
  if (chemins.length === 0) return resultat;
  const supabase = await clientServeur();
  const { data } = await supabase.storage
    .from(COMPARTIMENT_SHORTS)
    .createSignedUrls([...chemins], DUREE_ADRESSE_S);
  for (const [index, ligne] of (data ?? []).entries()) {
    const chemin = chemins[index];
    if (chemin !== undefined && ligne.error === null && ligne.signedUrl !== null) {
      resultat.set(chemin, ligne.signedUrl);
    }
  }
  return resultat;
}

type LigneVisible = {
  id: string;
  chemin: string;
  type_mime: string;
  en_ligne_le: string;
  jaime: number | string;
  moi: boolean;
  club_id: string;
  club_nom: string;
};

async function versShorts(lignes: readonly LigneVisible[]): Promise<ShortVisible[]> {
  const liens = await adresses(lignes.map((ligne) => ligne.chemin));
  return lignes.map((ligne) => ({
    id: ligne.id,
    clubId: ligne.club_id,
    clubNom: ligne.club_nom,
    typeMime: ligne.type_mime,
    enLigneLe: ligne.en_ligne_le,
    jaime: Number(ligne.jaime),
    moi: ligne.moi,
    adresse: liens.get(ligne.chemin) ?? null,
  }));
}

/**
 * Les Shorts en ligne de mon club, pour ses membres et ses supporters (la base
 * vérifie) : une moitié du fil unique (D138). `"pas-a-jour"` sans la 0021.
 */
export async function lireShortsDeMonClub(clubId: string): Promise<ShortVisible[] | "pas-a-jour"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("shorts_de_mon_club", { p_club: clubId });
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  return versShorts((data ?? []) as LigneVisible[]);
}

/**
 * Les Shorts des autres clubs sont-ils ouverts à ce compte ? Supporter, staff,
 * ou joueur de 15 ans et plus (D92). `false` sans la 0021.
 */
export async function peutVoirLesShorts(): Promise<boolean> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("peut_voir_les_shorts");
  if (tableAbsente(error)) return false;
  leverSiErreur(error);
  return data === true;
}

/** Les Shorts en ligne des clubs publiés, l'autre moitié du fil unique (D138). `"pas-a-jour"` sans la 0021. */
export async function lireShortsDeTous(): Promise<ShortVisible[] | "pas-a-jour"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("shorts_de_tous");
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  return versShorts((data ?? []) as LigneVisible[]);
}

type LigneClub = {
  id: string;
  chemin: string;
  type_mime: string;
  duree_s: number | string;
  cree_le: string;
  en_ligne_le: string | null;
  jaime: number | string;
  /** Absente avant la 0023. */
  destination?: string;
};

/** Les Shorts du club, pour son responsable. `"pas-a-jour"` sans la 0020. */
export async function listerShortsDuClub(clubId: string): Promise<ShortDuClub[] | "pas-a-jour"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("shorts_du_club", { p_club: clubId });
  if (tableAbsente(error)) return "pas-a-jour";
  leverSiErreur(error);
  const lignes = (data ?? []) as LigneClub[];
  const liens = await adresses(
    lignes.filter((ligne) => ligne.en_ligne_le !== null).map((ligne) => ligne.chemin)
  );
  return lignes.map((ligne) => ({
    id: ligne.id,
    chemin: ligne.chemin,
    typeMime: ligne.type_mime,
    dureeS: Number(ligne.duree_s),
    creeLe: ligne.cree_le,
    enLigneLe: ligne.en_ligne_le,
    jaime: Number(ligne.jaime),
    adresse: liens.get(ligne.chemin) ?? null,
    destination: estDestinationShort(ligne.destination) ? ligne.destination : null,
  }));
}

/** Déclare un Short avant l'envoi du fichier. Rend le chemin où le déposer. */
export async function preparerShort(entree: {
  clubId: string;
  id: string;
  type: string;
  poids: number;
  duree: number;
  accord: boolean;
}): Promise<string> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("preparer_short", {
    p_club: entree.clubId,
    p_id: entree.id,
    p_type: entree.type,
    p_poids: entree.poids,
    p_duree: entree.duree,
    p_accord: entree.accord,
  });
  leverSiErreur(error);
  return String(data);
}

/**
 * Met en ligne un Short dans l'onglet choisi (D99, migration 0023) : la base
 * vérifie le fichier et la destination en une seule fois. Sans la 0023, la
 * fonction manque : l'erreur dit que la base n'est pas à jour, et rien n'est
 * mis en ligne (on ne retombe pas sur l'ancienne mise en ligne, qui mettrait
 * le Short dans les deux onglets).
 */
export async function publierShort(id: string, destination: DestinationShort): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("publier_short", { p_id: id, p_destination: destination });
  leverSiErreur(error);
}

/** Change d'onglet un Short déjà en ligne (D99). Journalisé par la base. */
export async function deplacerShort(id: string, destination: DestinationShort): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("deplacer_short", { p_id: id, p_destination: destination });
  leverSiErreur(error);
}

/**
 * Retire un Short : le fichier d'abord (sinon il resterait sans ligne, et la
 * base refuse de retirer un Short dont le fichier est encore là), puis la ligne
 * et ses « j'aime ».
 */
export async function retirerShort(id: string): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("shorts")
    .select("chemin")
    .eq("id", id)
    .maybeSingle<{ chemin: string }>();
  leverSiErreur(error);
  if (data !== null) {
    const effacement = await supabase.storage.from(COMPARTIMENT_SHORTS).remove([data.chemin]);
    leverSiErreur(effacement.error === null ? null : { message: effacement.error.message });
  }
  const retrait = await supabase.rpc("retirer_short", { p_id: id });
  leverSiErreur(retrait.error);
}

export async function aimerShort(id: string, aime: boolean): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("aimer_short", { p_short: id, p_aime: aime });
  leverSiErreur(error);
}
