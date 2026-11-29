/**
 * Erreurs de la base, traduites en français par les écrans (`textes.erreurs`).
 * Jamais de message technique anglais à l'écran.
 */

export const CODES_ERREUR_BASE = [
  /** Tactique refusée : valeur hors des listes, champ manquant (D72). */
  "TACTIQUE_INVALIDE",
  /** Une autre tactique de l'équipe porte déjà ce nom. */
  "TACTIQUE_NOM_EN_DOUBLE",
  /** Composition refusée : doublon, case, capitaine hors du onze (D68). */
  "COMPOSITION_INVALIDE",
  /** Joueur archivé, ou pas rattaché à l'équipe de la composition. */
  "JOUEUR_NON_ELIGIBLE",
  /** Ce numéro de licence est déjà porté par un joueur du club. */
  "LICENCE_EN_DOUBLE",
  /** Note hors bornes, ou datée du futur (D67). */
  "NOTE_INVALIDE",
  /** La migration 0002 n'a pas encore été jouée : les tables n'existent pas. */
  "BASE_PAS_A_JOUR",
  /** La RLS a refusé l'écriture : la personne n'a pas le rôle qu'il faut. */
  "ACCES_REFUSE",
  /** Dernier responsable d'un club : retrait refusé par la base. */
  "DERNIER_RESPONSABLE",
  /** Saison encore rattachée à des équipes. */
  "SAISON_AVEC_EQUIPES",
  /** Équipe qui n'appartient pas à ce club. */
  "EQUIPE_INTROUVABLE",
  /** Équipe encore rattachée au rôle de quelqu'un. */
  "EQUIPE_AVEC_MEMBRES",
  /** Équipe encore rattachée à des joueurs. */
  "EQUIPE_AVEC_JOUEURS",
  /** Ce joueur est déjà dans cette équipe sur cette période. */
  "RATTACHEMENT_EN_DOUBLE",
  /** Un entraîneur ne crée une fiche que dans l'une de ses équipes. */
  "EQUIPE_HORS_DE_VOS_EQUIPES",
  /** Date de naissance de plus de cent ans. */
  "DATE_TROP_ANCIENNE",
  /** Séance ou match mal renseigné. */
  "EVENEMENT_INVALIDE",
  /** Seuil de sélection hors des bornes. */
  "SEUIL_INVALIDE",
  /** Ce joueur est déjà convoqué à cet événement. */
  "DEJA_CONVOQUE",
  /** La convocation n'existe pas, ou n'est pas la vôtre. */
  "CONVOCATION_INCONNUE",
  /** Le staff a déjà pointé : la réponse ne se change plus. */
  "SEANCE_DEJA_POINTEE",
  /** Ce joueur n'est pas rattaché à l'équipe de cet événement. */
  "JOUEUR_HORS_DE_L_EQUIPE",
  /** Une règle de sélection est déjà active pour cette équipe. */
  "SEUIL_DEJA_REGLE",
  /** Une feuille de match ne se remplit que pour un match. */
  "PAS_UN_MATCH",
  /** Un consentement ne peut pas être daté du futur. */
  "CONSENTEMENT_DATE_DANS_LE_FUTUR",
  /** Le club n'a aucune équipe : rien à quoi rattacher un joueur. */
  "AUCUNE_EQUIPE",
  /** Fiche joueur invalide (nom, date, postes, numéro). */
  "FICHE_JOUEUR_INVALIDE",
  /** Date de naissance dans le futur. */
  "DATE_DANS_LE_FUTUR",
  /** On ne lie une fiche qu'au compte d'un membre du club (D34). */
  "COMPTE_PAS_MEMBRE_DU_CLUB",
  /** Cette fiche est déjà liée à un autre compte. */
  "FICHE_DEJA_RATTACHEE",
  /** Ce compte a déjà une fiche dans ce club. */
  "COMPTE_DEJA_UNE_FICHE",
  /* --- Centre d'évaluation (palier 5) --- */
  /** Protocole mal renseigné (nom, unité, erreur type…). */
  "PROTOCOLE_INVALIDE",
  /** Ce protocole a servi à mesurer : on en crée une version (EVAL-F02). */
  "PROTOCOLE_VERROUILLE",
  /** Ce nom et cette version existent déjà dans la bibliothèque. */
  "PROTOCOLE_EN_DOUBLE",
  /** Un protocole encore utilisé par un atelier ne se supprime pas. */
  "PROTOCOLE_UTILISE",
  /** Journée mal renseignée. */
  "JOURNEE_INVALIDE",
  /** La journée est publiée : plus rien n'y bouge. */
  "JOURNEE_PUBLIEE",
  /** Seul un entraîneur du club peut tenir un atelier (D48). */
  "EVALUATEUR_PAS_ENTRAINEUR",
  /** L'atelier n'existe pas, ou vous n'avez pas le droit d'y toucher. */
  "ATELIER_INCONNU",
  /** Deux ateliers du même protocole mesureraient deux fois les mêmes joueurs. */
  "ATELIERS_QUI_SE_CHEVAUCHENT",
  /** Cet atelier existe déjà pour ce protocole et ce groupe. */
  "ATELIER_EN_DOUBLE",
  /** Ce test se mesure en vidéo : le chronométrage à la main est refusé (XI-03). */
  "MESURE_VIDEO_OBLIGATOIRE",
  /** La vidéo qui justifie la mesure manque. */
  "VIDEO_MANQUANTE",
  /** Vidéo sous 120 images par seconde : refusée pour le sprint et la détente. */
  "CADENCE_TROP_LENTE",
  /** Mesure mal renseignée (valeur, images, motif). */
  "MESURE_INVALIDE",
  /** Un joueur ne se mesure pas contre lui-même. */
  "DUEL_CONTRE_SOI",
  "TROP_DE_CLUBS",
  "NOM_DE_CLUB_INVALIDE",
  "NOM_DE_SAISON_INVALIDE",
  "NOM_D_EQUIPE_INVALIDE",
  "DATES_DANS_LE_MAUVAIS_ORDRE",
  "AUCUN_CLUB_ACTIF",
  /** Le club demandé dans E02 n'est pas l'un des siens. */
  "CONTEXTE_INCONNU",
  "PAS_DE_RESEAU",
  "INATTENDUE",
] as const;

export type CodeErreurBase = (typeof CODES_ERREUR_BASE)[number];

export function estCodeErreurBase(valeur: unknown): valeur is CodeErreurBase {
  return typeof valeur === "string" && (CODES_ERREUR_BASE as readonly string[]).includes(valeur);
}

export class ErreurBase extends Error {
  readonly code: CodeErreurBase;

  constructor(code: CodeErreurBase) {
    super(code);
    this.name = "ErreurBase";
    this.code = code;
  }
}

export function estErreurBase(valeur: unknown): valeur is ErreurBase {
  return valeur instanceof ErreurBase;
}

type ErreurPostgrest = {
  code?: string | undefined;
  message?: string | undefined;
  details?: string | undefined;
  hint?: string | undefined;
};

/**
 * La table n'existe pas encore : soit PostgreSQL le dit (`42P01`), soit
 * PostgREST ne la trouve pas dans son cache de schéma (`PGRST205`).
 */
export function tableAbsente(erreur: ErreurPostgrest | null): boolean {
  if (erreur === null) return false;
  if (erreur.code === "42P01" || erreur.code === "PGRST205") return true;
  const message = `${erreur.message ?? ""} ${erreur.details ?? ""}`;
  return /schema cache|does not exist|n'existe pas/iu.test(message);
}

/**
 * Traduit une erreur de la base en code interne. L'ordre compte : on regarde
 * d'abord les cas précis, puis on retombe sur « inattendue ».
 */
export function lireErreurBase(erreur: ErreurPostgrest | null): CodeErreurBase {
  if (erreur === null) return "INATTENDUE";
  if (tableAbsente(erreur)) return "BASE_PAS_A_JOUR";

  const texte = `${erreur.message ?? ""} ${erreur.details ?? ""} ${erreur.hint ?? ""}`;

  if (texte.includes("DERNIER_RESPONSABLE")) return "DERNIER_RESPONSABLE";
  if (texte.includes("COMPOSITION_INVALIDE")) return "COMPOSITION_INVALIDE";
  if (texte.includes("TACTIQUE_INVALIDE")) return "TACTIQUE_INVALIDE";
  if (texte.includes("tactique_nom_unique_par_equipe")) return "TACTIQUE_NOM_EN_DOUBLE";
  if (texte.includes("tactique_une_active_par_equipe")) return "TACTIQUE_INVALIDE";
  if (texte.includes("tactiques_") && texte.includes("check")) return "TACTIQUE_INVALIDE";
  if (texte.includes("tactique_consignes_plates_sans_doublon")) return "TACTIQUE_INVALIDE";
  if (texte.includes("JOUEUR_NON_ELIGIBLE")) return "JOUEUR_NON_ELIGIBLE";
  if (texte.includes("joueur_licence_unique_dans_le_club")) return "LICENCE_EN_DOUBLE";
  if (texte.includes("NOTE_DANS_LE_FUTUR") || texte.includes("note_bornes")) return "NOTE_INVALIDE";
  if (texte.includes("DATE_DE_NAISSANCE_DANS_LE_FUTUR")) return "DATE_DANS_LE_FUTUR";
  if (texte.includes("DATE_DE_NAISSANCE_TROP_ANCIENNE")) return "DATE_TROP_ANCIENNE";
  if (texte.includes("CONVOCATION_INCONNUE")) return "CONVOCATION_INCONNUE";
  if (texte.includes("SEANCE_DEJA_POINTEE")) return "SEANCE_DEJA_POINTEE";
  if (texte.includes("PAS_UN_MATCH")) return "PAS_UN_MATCH";
  if (texte.includes("regle_active_unique_par_equipe")) return "SEUIL_DEJA_REGLE";
  if (texte.includes("convocation_unique")) return "DEJA_CONVOQUE";
  if (
    texte.includes("evenement_match_seulement") ||
    texte.includes("convocation_motif_coherent") ||
    texte.includes("convocation_retard_coherent")
  ) {
    return "EVENEMENT_INVALIDE";
  }
  if (texte.includes("regles_selection") && texte.includes("check")) return "SEUIL_INVALIDE";
  if (texte.includes("CONSENTEMENT_DATE_DANS_LE_FUTUR")) return "CONSENTEMENT_DATE_DANS_LE_FUTUR";
  if (texte.includes("RATTACHEMENT_EN_DOUBLE")) return "RATTACHEMENT_EN_DOUBLE";
  if (texte.includes("EQUIPE_HORS_DE_VOS_EQUIPES")) return "EQUIPE_HORS_DE_VOS_EQUIPES";
  if (texte.includes("rattachement_dates_dans_l_ordre")) return "DATES_DANS_LE_MAUVAIS_ORDRE";
  // Une équipe qui porte encore des JOUEURS, ce n'est pas la même chose qu'une
  // équipe qui porte encore le rôle d'un éducateur : le geste à faire diffère.
  if (texte.includes("rattachement_equipe_du_meme_club")) {
    return /on table "equipes"|table « equipes »/iu.test(texte)
      ? "EQUIPE_AVEC_JOUEURS"
      : "EQUIPE_INTROUVABLE";
  }
  if (texte.includes("COMPTE_PAS_MEMBRE_DU_CLUB")) return "COMPTE_PAS_MEMBRE_DU_CLUB";
  if (texte.includes("FICHE_DEJA_RATTACHEE")) return "FICHE_DEJA_RATTACHEE";
  if (texte.includes("joueur_un_compte_par_club")) return "COMPTE_DEJA_UNE_FICHE";
  // `FICHE_INCONNUE` dit volontairement la même chose qu'un refus de droit :
  // on ne confirme jamais qu'une fiche existe.
  if (texte.includes("FICHE_INCONNUE")) return "ACCES_REFUSE";
  if (texte.includes("rattachement_equipe_du_meme_club")) {
    return /on table "equipes"|table « equipes »/iu.test(texte)
      ? "EQUIPE_AVEC_MEMBRES"
      : "EQUIPE_INTROUVABLE";
  }
  if (texte.includes("joueurs_postes_check") || texte.includes("joueurs_pied_fort_check")) {
    return "FICHE_JOUEUR_INVALIDE";
  }
  if (texte.includes("PROTOCOLE_VERROUILLE")) return "PROTOCOLE_VERROUILLE";
  if (texte.includes("protocole_version_unique")) return "PROTOCOLE_EN_DOUBLE";
  if (texte.includes("atelier_protocole_du_meme_club")) return "PROTOCOLE_UTILISE";
  if (texte.includes("JOURNEE_PUBLIEE")) return "JOURNEE_PUBLIEE";
  if (texte.includes("EVALUATEUR_PAS_ENTRAINEUR")) return "EVALUATEUR_PAS_ENTRAINEUR";
  if (texte.includes("ATELIERS_QUI_SE_CHEVAUCHENT")) return "ATELIERS_QUI_SE_CHEVAUCHENT";
  if (texte.includes("atelier_unique")) return "ATELIER_EN_DOUBLE";
  if (texte.includes("ATELIER_INCONNU")) return "ATELIER_INCONNU";
  if (texte.includes("MESURE_VIDEO_OBLIGATOIRE")) return "MESURE_VIDEO_OBLIGATOIRE";
  if (texte.includes("VIDEO_MANQUANTE")) return "VIDEO_MANQUANTE";
  if (texte.includes("video_cadence_suffisante")) return "CADENCE_TROP_LENTE";
  if (texte.includes("tentative_pas_contre_soi")) return "DUEL_CONTRE_SOI";
  if (
    texte.includes("video_images_dans_l_ordre") ||
    texte.includes("tentative_motif_si_invalide") ||
    texte.includes("video_chemin_du_club")
  ) {
    return "MESURE_INVALIDE";
  }
  if (texte.includes("protocoles_") && texte.includes("check")) return "PROTOCOLE_INVALIDE";
  if (texte.includes("journees_eval_") && texte.includes("check")) return "JOURNEE_INVALIDE";
  if (texte.includes("TROP_DE_CLUBS")) return "TROP_DE_CLUBS";
  if (texte.includes("NOM_DE_CLUB_INVALIDE")) return "NOM_DE_CLUB_INVALIDE";
  if (texte.includes("equipe_saison_du_meme_club")) return "SAISON_AVEC_EQUIPES";
  if (texte.includes("invitation_duree_bornee")) return "DATES_DANS_LE_MAUVAIS_ORDRE";
  if (
    texte.includes("adhesion_equipe_du_meme_club") ||
    texte.includes("invitation_equipe_du_meme_club")
  ) {
    // La même contrainte se plaint dans deux situations opposées : on rattache
    // une équipe d'un autre club à une adhésion, ou on supprime une équipe qui
    // porte encore un rôle. PostgreSQL nomme la table d'où vient l'écriture.
    return /on table "equipes"|table « equipes »/iu.test(texte)
      ? "EQUIPE_AVEC_MEMBRES"
      : "EQUIPE_INTROUVABLE";
  }

  // 42501 = droit refusé ; 42P17/PGRST116 = politique qui ne laisse rien passer.
  if (erreur.code === "42501" || /row-level security|violates row-level/iu.test(texte)) {
    return "ACCES_REFUSE";
  }
  if (/fetch failed|network|ENOTFOUND|ECONNREFUSED/iu.test(texte)) return "PAS_DE_RESEAU";

  return "INATTENDUE";
}
