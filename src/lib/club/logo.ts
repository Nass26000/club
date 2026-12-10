/**
 * Le logo du club (D110, migration 0026) : le SEUL endroit qui parle au
 * compartiment `logos-clubs`.
 *
 * Même discipline que la photo du joueur (D65) : l'emplacement ne se choisit
 * pas (`{club_id}/logo.webp`), la base ne garde que la date du dépôt
 * (`clubs.logo_le`), et c'est la base qui décide : lire, les membres du club ;
 * déposer, remplacer, retirer, le responsable seul.
 */

import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur } from "@/lib/supabase/serveur";

/** Le compartiment privé des logos (migration 0026). */
export const COMPARTIMENT_LOGOS = "logos-clubs";

/** 512 Ko : le navigateur envoie une image de 512 px, quelques dizaines de Ko. */
export const TAILLE_MAX_LOGO = 512 * 1024;

/** Le seul emplacement possible du logo : la base refuse tout autre nom. */
export function cheminLogo(clubId: string): string {
  return `${clubId}/logo.webp`.toLowerCase();
}

/** L'image envoyée est-elle acceptable ? WebP ou JPEG, pas vide, 512 Ko au plus. */
export function imageDeLogoValide(image: unknown): image is Blob {
  return (
    image instanceof Blob &&
    image.size > 0 &&
    image.size <= TAILLE_MAX_LOGO &&
    (image.type === "image/webp" || image.type === "image/jpeg")
  );
}

/**
 * L'adresse du logo du club, signée pour une heure, ou `null` : pas de logo,
 * migration 0026 pas jouée, ou personne qui n'est pas membre du club.
 * Ne lève jamais : sans logo, l'écran garde le nom seul.
 */
export async function adresseLogoClub(clubId: string): Promise<string | null> {
  try {
    const supabase = await clientServeur();
    const { data, error } = await supabase
      .from("clubs")
      .select("logo_le")
      .eq("id", clubId)
      .maybeSingle<{ logo_le: string | null }>();
    if (error !== null || data === null || data.logo_le === null) return null;
    const { data: signee } = await supabase.storage
      .from(COMPARTIMENT_LOGOS)
      .createSignedUrl(cheminLogo(clubId), 3600);
    if (signee === null) return null;
    // La date du dépôt dans l'adresse : un logo remplacé ne reste pas en cache.
    return `${signee.signedUrl}&v=${encodeURIComponent(data.logo_le)}`;
  } catch {
    return null;
  }
}

/** `true` si la migration 0026 est jouée (la colonne `logo_le` existe). */
export async function logoDisponible(clubId: string): Promise<boolean> {
  const supabase = await clientServeur();
  const { error } = await supabase.from("clubs").select("logo_le").eq("id", clubId).limit(1);
  if (error === null) return true;
  if (tableAbsente(error) || /logo_le/u.test(error.message)) return false;
  leverSiErreur(error);
  return false;
}

/**
 * Dépose (ou remplace) le logo, puis date le dépôt sur la ligne du club.
 * Le droit est vérifié par la base, deux fois : par la règle du stockage
 * (responsable du club) et par celle de la table `clubs`.
 */
export async function deposerLogoClub(clubId: string, image: Blob): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.storage
    .from(COMPARTIMENT_LOGOS)
    .upload(cheminLogo(clubId), image, {
      contentType: image.type === "image/jpeg" ? "image/jpeg" : "image/webp",
      upsert: true,
      cacheControl: "3600",
    });
  if (error !== null) {
    throw new ErreurBase(/bucket not found/iu.test(error.message) ? "BASE_PAS_A_JOUR" : "ACCES_REFUSE");
  }
  await daterLogo(clubId, new Date().toISOString());
}

/** Retire le logo : le fichier d'abord, puis la date sur la ligne du club. */
export async function retirerLogoClub(clubId: string): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.storage.from(COMPARTIMENT_LOGOS).remove([cheminLogo(clubId)]);
  if (error !== null) throw new ErreurBase("ACCES_REFUSE");
  await daterLogo(clubId, null);
}

async function daterLogo(clubId: string, quand: string | null): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("clubs")
    .update({ logo_le: quand })
    .eq("id", clubId)
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}
