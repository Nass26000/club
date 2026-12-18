/**
 * Erreurs de la base, traduites en français par les écrans (`textes.erreurs`).
 * Jamais de message technique anglais à l'écran.
 */

import { dansLaListe } from "@/lib/forme";

export const CODES_ERREUR_BASE = [
  /** Exercice du coach refusé : champ manquant ou hors bornes (D75). */
  "EXERCICE_INVALIDE",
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
  /** Entraînement ou match mal renseigné. */
  "EVENEMENT_INVALIDE",
  /** Ce joueur n'est pas rattaché à l'équipe de cet événement. */
  "JOUEUR_HORS_DE_L_EQUIPE",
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
  /** « Qui es-tu ? » : cette fiche ne peut pas être choisie (D135). */
  "FICHE_INDISPONIBLE",
  /* --- Centre d'évaluation (palier 5) --- */
  /** Protocole mal renseigné (nom, unité, erreur type…). */
  "PROTOCOLE_INVALIDE",
  /** Ce protocole a servi à mesurer : on en crée une version (EVAL-F02). */
  "PROTOCOLE_VERROUILLE",
  /** Ce nom et cette version existent déjà dans les tests du club. */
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
  /** Deux marques sur une vidéo ne donnent qu'un temps (s) ou une détente (cm). */
  "UNITE_SANS_VIDEO",
  /** Un joueur ne se mesure pas contre lui-même. */
  "DUEL_CONTRE_SOI",
  /* --- Fiche du club et classement (D85) --- */
  /** Fiche du club refusée : affiliation, e-mail, nombre ou texte hors bornes. */
  "FICHE_CLUB_INVALIDE",
  /** Classement refusé : ligne incomplète, bilan plus grand que les matchs joués, deux lignes « nous ». */
  "CLASSEMENT_INVALIDE",
  /** L'adresse du classement n'est pas une page de classement de epreuves.fff.fr (D125). */
  "ADRESSE_FFF_INVALIDE",
  /** Le nom d'un joueur de moins de 15 ans ne paraît jamais dans l'espace supporter (D86). */
  "NOM_PUBLIC_TROP_JEUNE",
  /** Un club ne publie son espace supporter qu'avec son numéro d'affiliation (D86). */
  "SUPPORTER_SANS_AFFILIATION",
  /** Un club publie seulement une fois validé par CLUB XI (D112). */
  "SUPPORTER_CLUB_NON_VALIDE",
  /** L'effacement d'un joueur a échoué, et sa photo n'a pas pu être remise (D112). */
  "PHOTO_NON_REMISE",
  /** Le club a changé de nom ou de numéro pendant qu'on le vérifiait (D112). */
  "SUPPORTER_CLUB_MODIFIE",
  /* --- Espace supporter avec compte (D87) --- */
  /** La case « J'ai 15 ans ou plus » n'est pas cochée. */
  "SUPPORTER_TROP_JEUNE",
  /** Un compte membre d'un club ne se supprime pas d'ici : il passe par son club. */
  "COMPTE_MEMBRE",
  /** Actu refusée : titre ou texte vide ou trop long (D87, rouvert par D96). */
  "ACTU_INVALIDE",
  /** Actu refusée : elle contient une adresse e-mail ou un numéro de téléphone. */
  "ACTU_COORDONNEES",
  /* --- Shorts du club (D89) --- */
  /** La case « J'ai l'accord des personnes filmées » n'est pas cochée. */
  "SHORT_ACCORD_IMAGE",
  "SHORT_TROP_LONG",
  "SHORT_TROP_LOURD",
  "SHORT_FORMAT",
  /** Le fichier n'est pas dans le stockage au moment de la mise en ligne. */
  "SHORT_FICHIER_ABSENT",
  /** Retrait refusé : le fichier est encore dans le stockage. */
  "SHORT_FICHIER_PRESENT",
  /** Ni « Club » ni « Shorts » choisi à la publication (D99). */
  "SHORT_DESTINATION",
  /** Publier dans un autre onglet un Short déjà en ligne : il faut le déplacer (D99). */
  "SHORT_DEJA_EN_LIGNE",
  /** Déplacer un Short pas encore en ligne : il faut le publier (D99). */
  "SHORT_PAS_EN_LIGNE",
  /* --- Événements de comportement (D100) --- */
  /** Type inconnu, joueur absent, description vide ou trop longue. */
  "COMPORTEMENT_INVALIDE",
  /** Date dans le futur, ou de plus de 12 mois. */
  "COMPORTEMENT_DATE",
  /** Une adresse e-mail ou un numéro de téléphone dans la description. */
  "COMPORTEMENT_COORDONNEES",
  /* --- Autorisations (D104) --- */
  /** Le responsable a fermé ce module à cet espace (garde `exigerModuleAction`). */
  "MODULE_FERME",
  "TROP_DE_CLUBS",
  "NOM_DE_CLUB_INVALIDE",
  "NOM_DE_SAISON_INVALIDE",
  "NOM_D_EQUIPE_INVALIDE",
  "DATES_DANS_LE_MAUVAIS_ORDRE",
  "AUCUN_CLUB_ACTIF",
  "PAS_DE_RESEAU",
  "INATTENDUE",
] as const;

export type CodeErreurBase = (typeof CODES_ERREUR_BASE)[number];

export const estCodeErreurBase = dansLaListe(CODES_ERREUR_BASE);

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
  // Levé par les fonctions de la 0025 (tactiques) : module fermé par le responsable.
  if (texte.includes("MODULE_FERME")) return "MODULE_FERME";
  if (texte.includes("COMPOSITION_INVALIDE")) return "COMPOSITION_INVALIDE";
  if (texte.includes("TACTIQUE_INVALIDE")) return "TACTIQUE_INVALIDE";
  // La règle d'avant la 0032 (numéros 1 à 100) refuse le ballon à la maison
  // (n° 101 à 110, D130) : la base attend la migration, ce n'est pas la saisie.
  if (texte.includes("quete_journees_exercices_check")) return "BASE_PAS_A_JOUR";
  if (texte.includes("exercices_") && texte.includes("check")) return "EXERCICE_INVALIDE";
  if (texte.includes("exercice_joueurs_dans_l_ordre")) return "EXERCICE_INVALIDE";
  if (texte.includes("exercice_textes_sans_controle")) return "EXERCICE_INVALIDE";
  if (texte.includes("tactique_nom_unique_par_equipe")) return "TACTIQUE_NOM_EN_DOUBLE";
  if (texte.includes("tactique_une_active_par_equipe")) return "TACTIQUE_INVALIDE";
  if (texte.includes("tactiques_") && texte.includes("check")) return "TACTIQUE_INVALIDE";
  if (texte.includes("tactique_consignes_plates_sans_doublon")) return "TACTIQUE_INVALIDE";
  if (texte.includes("JOUEUR_NON_ELIGIBLE")) return "JOUEUR_NON_ELIGIBLE";
  if (texte.includes("joueur_licence_unique_dans_le_club")) return "LICENCE_EN_DOUBLE";
  if (texte.includes("NOTE_DANS_LE_FUTUR") || texte.includes("note_bornes"))
    return "NOTE_INVALIDE";
  if (texte.includes("DATE_DE_NAISSANCE_DANS_LE_FUTUR")) return "DATE_DANS_LE_FUTUR";
  if (texte.includes("DATE_DE_NAISSANCE_TROP_ANCIENNE")) return "DATE_TROP_ANCIENNE";
  if (texte.includes("PAS_UN_MATCH")) return "PAS_UN_MATCH";
  if (texte.includes("classement_refuse")) return "ACCES_REFUSE";
  if (texte.includes("supporter_sans_affiliation")) return "SUPPORTER_SANS_AFFILIATION";
  if (texte.includes("supporter_club_non_valide")) return "SUPPORTER_CLUB_NON_VALIDE";
  if (texte.includes("supporter_club_modifie")) return "SUPPORTER_CLUB_MODIFIE";
  if (texte.includes("supporter_refuse")) return "ACCES_REFUSE";
  if (texte.includes("supporter_trop_jeune")) return "SUPPORTER_TROP_JEUNE";
  if (texte.includes("compte_membre")) return "COMPTE_MEMBRE";
  if (texte.includes("actualite_sans_coordonnees")) return "ACTU_COORDONNEES";
  if (texte.includes("actualite_titre") || texte.includes("actualite_texte"))
    return "ACTU_INVALIDE";
  if (texte.includes("shorts_refuse")) return "ACCES_REFUSE";
  if (texte.includes("shorts_accord_image")) return "SHORT_ACCORD_IMAGE";
  if (texte.includes("shorts_trop_long")) return "SHORT_TROP_LONG";
  if (texte.includes("shorts_trop_lourd")) return "SHORT_TROP_LOURD";
  if (texte.includes("shorts_format")) return "SHORT_FORMAT";
  if (texte.includes("shorts_fichier_absent")) return "SHORT_FICHIER_ABSENT";
  if (texte.includes("shorts_fichier_present")) return "SHORT_FICHIER_PRESENT";
  if (texte.includes("shorts_destination")) return "SHORT_DESTINATION";
  if (texte.includes("shorts_deja_en_ligne")) return "SHORT_DEJA_EN_LIGNE";
  if (texte.includes("shorts_pas_en_ligne")) return "SHORT_PAS_EN_LIGNE";
  if (texte.includes("comportement_date")) return "COMPORTEMENT_DATE";
  if (texte.includes("comportement_sans_coordonnees")) return "COMPORTEMENT_COORDONNEES";
  if (
    texte.includes("evenements_comportement_description_check") ||
    texte.includes("evenements_comportement_type_check")
  ) {
    return "COMPORTEMENT_INVALIDE";
  }
  if (texte.includes("nom_public_trop_jeune")) return "NOM_PUBLIC_TROP_JEUNE";
  if (texte.includes("classement_source_fff")) return "ADRESSE_FFF_INVALIDE";
  if (
    /classement_ligne_bilan|classement_une_ligne_nous|classement_lignes_invalides|classement_ligne_ordre_unique|classement_lignes_\w+_check|classements_\w+_check/u.test(
      texte
    )
  ) {
    return "CLASSEMENT_INVALIDE";
  }
  if (/clubs_\w+_check|club_stades_\w+_check|club_bureau_\w+_check/u.test(texte)) {
    return "FICHE_CLUB_INVALIDE";
  }
  if (
    texte.includes("evenement_competition_seulement_pour_un_match") ||
    texte.includes("evenements_competition_check")
  ) {
    return "EVENEMENT_INVALIDE";
  }
  if (texte.includes("evenement_match_seulement")) return "EVENEMENT_INVALIDE";
  if (texte.includes("CONSENTEMENT_DATE_DANS_LE_FUTUR"))
    return "CONSENTEMENT_DATE_DANS_LE_FUTUR";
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
  if (texte.includes("FICHE_INDISPONIBLE")) return "FICHE_INDISPONIBLE";
  // `FICHE_INCONNUE` dit volontairement la même chose qu'un refus de droit :
  // on ne confirme jamais qu'une fiche existe.
  if (texte.includes("FICHE_INCONNUE")) return "ACCES_REFUSE";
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

/** Lève l'erreur de la base traduite en code interne, s'il y en a une. */
export function leverSiErreur(erreur: ErreurPostgrest | null): void {
  if (erreur !== null) throw new ErreurBase(lireErreurBase(erreur));
}

/** Le code à montrer pour un souci attrapé : le sien, ou « inattendue ». */
export function codeDe(souci: unknown): CodeErreurBase {
  return estErreurBase(souci) ? souci.code : "INATTENDUE";
}
