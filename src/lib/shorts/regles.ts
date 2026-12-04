/**
 * Les règles d'un Short du club (D89), en calcul pur : testables sans base ni
 * navigateur. La base vérifie à nouveau le format, le poids et la durée
 * déclarée (migration 0020) : ces règles servent à prévenir tôt, pas à protéger.
 */

import type { CodeErreurBase } from "@/lib/club/erreurs";
import { lireIdentifiantClub } from "@/lib/supporter/calculs";

/** 60 secondes au plus. */
export const DUREE_MAX_S = 60;
/** 50 Mo au plus : la limite du stockage `shorts-club`. */
export const POIDS_MAX = 50 * 1024 * 1024;

const EXTENSIONS = new Map<string, string>([
  ["video/mp4", "mp4"],
  ["video/quicktime", "mov"],
  ["video/webm", "webm"],
]);
const PAR_EXTENSION = new Map<string, string>([
  ["mp4", "video/mp4"],
  ["m4v", "video/mp4"],
  ["mov", "video/quicktime"],
  ["webm", "video/webm"],
]);

/**
 * Le type d'une vidéo choisie. Certains téléphones ne le donnent pas : on le
 * déduit alors de l'extension du nom. `null` si ce n'est pas un format accepté.
 */
export function typeDeLaVideo(type: string, nom: string): string | null {
  if (EXTENSIONS.has(type)) return type;
  if (type !== "") return null;
  const extension = nom.toLowerCase().split(".").pop() ?? "";
  return PAR_EXTENSION.get(extension) ?? null;
}

/** L'extension du fichier déposé pour un type accepté. */
export function extensionDuType(type: string): string | null {
  return EXTENSIONS.get(type) ?? null;
}

type RefusVideo = Extract<CodeErreurBase, "SHORT_FORMAT" | "SHORT_TROP_LOURD" | "SHORT_TROP_LONG">;

/** Ce qui empêche d'envoyer cette vidéo, ou `null` si elle convient. */
export function verifierVideo(video: {
  type: string | null;
  poids: number;
  duree: number;
}): RefusVideo | null {
  if (video.type === null || !EXTENSIONS.has(video.type)) return "SHORT_FORMAT";
  if (!Number.isFinite(video.poids) || video.poids < 1 || video.poids > POIDS_MAX) {
    return "SHORT_TROP_LOURD";
  }
  if (!Number.isFinite(video.duree) || video.duree <= 0 || video.duree > DUREE_MAX_S) {
    return "SHORT_TROP_LONG";
  }
  return null;
}

/** Les deux onglets de la page Shorts (D92) : mon club, ou tous les clubs publiés. */
export const FILS_SHORTS = ["club", "tous"] as const;
export type OngletShorts = (typeof FILS_SHORTS)[number];

/** L'onglet demandé dans l'adresse ; « Club » par défaut. */
export function filDemande(brut: string | undefined): OngletShorts {
  return brut === "tous" ? "tous" : "club";
}

/**
 * Le lien que partage le bouton « Partager » : il ramène dans l'application,
 * sur ce Short, dans le même onglet (D89, D92). Rien d'autre n'y figure (ni
 * nom, ni compte). `null` si l'identifiant n'a pas la bonne forme.
 */
export function lienDuShort(origine: string, fil: OngletShorts, shortId: string): string | null {
  const short = lireIdentifiantClub(shortId);
  if (short === null) return null;
  return `${origine}/shorts?fil=${filDemande(fil)}&short=${short}`;
}

/**
 * Un lien partagé depuis l'onglet « Club » arrive souvent chez quelqu'un d'un
 * autre club : s'il ne trouve pas le Short dans SON onglet Club, on le cherche
 * dans l'onglet de tous les clubs. Rend l'adresse où aller, ou `null`.
 */
export function ailleursPourLeLien(
  fil: OngletShorts,
  demande: string | undefined,
  trouve: boolean
): string | null {
  const short = lireIdentifiantClub(demande ?? null);
  if (fil !== "club" || short === null || trouve) return null;
  return `/shorts?fil=tous&short=${short}`;
}

/** Le Short à montrer d'abord : celui du lien partagé, s'il est dans la liste. */
export function shortDemande<T extends { id: string }>(
  shorts: readonly T[],
  demande: string | undefined
): string | null {
  const id = lireIdentifiantClub(demande ?? null);
  return id !== null && shorts.some((short) => short.id === id) ? id : null;
}
