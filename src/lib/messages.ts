import { estErreurBase, type CodeErreurBase } from "@/lib/club/erreurs";
import { estErreurCompte, type CodeErreurCompte } from "@/lib/comptes/erreurs";
import { estErreurMesure, type CodeErreurMesure } from "@/lib/metier";
import { formaterNombre } from "@/lib/metier";
import { textes } from "@/textes/fr";

/**
 * Traduit un code d'erreur technique en phrase française (règle L1).
 * Les calculs et la lecture des fichiers ne portent que des codes ;
 * les phrases vivent toutes dans `src/textes/fr.ts`.
 */
export function messageErreurMesure(code: CodeErreurMesure, cadenceLue: number | null): string {
  switch (code) {
    case "CADENCE_INCONNUE":
      return textes.erreurs.cadenceInconnue;
    case "CADENCE_TROP_LENTE":
      return cadenceLue === null
        ? textes.erreurs.cadenceTropLenteSansValeur
        : `${formaterNombre(cadenceLue)} ${textes.labo.uniteCadence} : ${textes.erreurs.cadenceTropLente}`;
    case "CADENCE_INVALIDE":
      return textes.erreurs.cadenceInvalide;
    case "VIDEO_SANS_PISTE_VIDEO":
      return textes.erreurs.videoSansPisteVideo;
    case "FORMAT_ILLISIBLE":
      return textes.erreurs.formatIllisible;
    case "FICHIER_ILLISIBLE":
      return textes.erreurs.fichierIllisible;
    case "MARQUES_DANS_LE_MAUVAIS_ORDRE":
      return textes.erreurs.marquesDansLeMauvaisOrdre;
    case "TEMPS_NEGATIF":
      return textes.erreurs.tempsNegatif;
  }
}

/** Traduit n'importe quelle erreur attrapée en phrase française. */
export function messageErreur(erreur: unknown): string {
  if (estErreurMesure(erreur)) {
    return messageErreurMesure(erreur.code, erreur.cadenceLue);
  }
  if (estErreurCompte(erreur)) {
    return messageErreurCompte(erreur.code);
  }
  if (estErreurBase(erreur)) {
    return messageErreurBase(erreur.code);
  }
  return textes.erreurs.inattendue;
}

/** Traduit un code d'erreur de la base (palier 2) en phrase française. */
export function messageErreurBase(code: CodeErreurBase): string {
  switch (code) {
    case "EXERCICE_INVALIDE":
      return textes.erreurs.exerciceInvalide;
    case "FICHE_CLUB_INVALIDE":
      return textes.erreurs.ficheClubInvalide;
    case "CLASSEMENT_INVALIDE":
      return textes.erreurs.classementInvalide;
    case "ADRESSE_FFF_INVALIDE":
      return textes.erreurs.adresseFffInvalide;
    case "NOM_PUBLIC_TROP_JEUNE":
      return textes.erreurs.nomPublicTropJeune;
    case "SUPPORTER_SANS_AFFILIATION":
      return textes.erreurs.supporterSansAffiliation;
    case "SUPPORTER_CLUB_NON_VALIDE":
      return textes.erreurs.supporterClubNonValide;
    case "PHOTO_NON_REMISE":
      return textes.erreurs.photoNonRemise;
    case "SUPPORTER_CLUB_MODIFIE":
      return textes.erreurs.supporterClubModifie;
    case "SUPPORTER_TROP_JEUNE":
      return textes.erreurs.supporterTropJeune;
    case "COMPTE_MEMBRE":
      return textes.erreurs.compteMembre;
    case "ACTU_INVALIDE":
      return textes.erreurs.actuInvalide;
    case "ACTU_COORDONNEES":
      return textes.erreurs.actuCoordonnees;
    case "SHORT_ACCORD_IMAGE":
      return textes.erreurs.shortAccordImage;
    case "SHORT_TROP_LONG":
      return textes.erreurs.shortTropLong;
    case "SHORT_TROP_LOURD":
      return textes.erreurs.shortTropLourd;
    case "SHORT_FORMAT":
      return textes.erreurs.shortFormat;
    case "SHORT_FICHIER_ABSENT":
      return textes.erreurs.shortFichierAbsent;
    case "SHORT_FICHIER_PRESENT":
      return textes.erreurs.shortFichierPresent;
    case "SHORT_DESTINATION":
      return textes.erreurs.shortDestination;
    case "SHORT_DEJA_EN_LIGNE":
      return textes.erreurs.shortDejaEnLigne;
    case "SHORT_PAS_EN_LIGNE":
      return textes.erreurs.shortPasEnLigne;
    case "COMPORTEMENT_INVALIDE":
      return textes.erreurs.comportementInvalide;
    case "COMPORTEMENT_DATE":
      return textes.erreurs.comportementDate;
    case "COMPORTEMENT_COORDONNEES":
      return textes.erreurs.comportementCoordonnees;
    case "TACTIQUE_INVALIDE":
      return textes.erreurs.tactiqueInvalide;
    case "TACTIQUE_NOM_EN_DOUBLE":
      return textes.erreurs.tactiqueNomEnDouble;
    case "COMPOSITION_INVALIDE":
      return textes.erreurs.compositionInvalide;
    case "JOUEUR_NON_ELIGIBLE":
      return textes.erreurs.joueurNonEligible;
    case "LICENCE_EN_DOUBLE":
      return textes.erreurs.licenceEnDouble;
    case "NOTE_INVALIDE":
      return textes.erreurs.noteInvalide;
    case "BASE_PAS_A_JOUR":
      return textes.erreurs.basePasAJour;
    case "MODULE_FERME":
      return textes.acces.moduleFerme.texte;
    case "ACCES_REFUSE":
      return textes.erreurs.accesResponsableSeulement;
    case "DERNIER_RESPONSABLE":
      return textes.erreurs.dernierResponsable;
    case "SAISON_AVEC_EQUIPES":
      return textes.erreurs.saisonAvecEquipes;
    case "EQUIPE_INTROUVABLE":
      return textes.erreurs.equipeIntrouvable;
    case "EQUIPE_AVEC_MEMBRES":
      return textes.erreurs.equipeAvecMembres;
    case "EQUIPE_AVEC_JOUEURS":
      return textes.erreurs.equipeAvecJoueurs;
    case "RATTACHEMENT_EN_DOUBLE":
      return textes.erreurs.rattachementEnDouble;
    case "EQUIPE_HORS_DE_VOS_EQUIPES":
      return textes.erreurs.equipeHorsDeVosEquipes;
    case "DATE_TROP_ANCIENNE":
      return textes.erreurs.dateTropAncienne;
    case "EVENEMENT_INVALIDE":
      return textes.erreurs.evenementInvalide;
    case "JOUEUR_HORS_DE_L_EQUIPE":
      return textes.erreurs.joueurHorsDeLEquipe;
    case "PAS_UN_MATCH":
      return textes.feuille.pasUnMatch;
    case "CONSENTEMENT_DATE_DANS_LE_FUTUR":
      return textes.erreurs.consentementDateDansLeFutur;
    case "AUCUNE_EQUIPE":
      return textes.erreurs.aucuneEquipe;
    case "FICHE_JOUEUR_INVALIDE":
      return textes.erreurs.ficheJoueurInvalide;
    case "DATE_DANS_LE_FUTUR":
      return textes.erreurs.dateDansLeFutur;
    case "COMPTE_PAS_MEMBRE_DU_CLUB":
      return textes.erreurs.comptePasMembreDuClub;
    case "FICHE_DEJA_RATTACHEE":
      return textes.erreurs.ficheDejaRattachee;
    case "COMPTE_DEJA_UNE_FICHE":
      return textes.erreurs.compteDejaUneFiche;
    case "FICHE_INDISPONIBLE":
      return textes.erreurs.ficheIndisponible;
    case "PROTOCOLE_INVALIDE":
      return textes.erreurs.protocoleInvalide;
    case "PROTOCOLE_VERROUILLE":
      return textes.protocoles.verrouilleAide;
    case "PROTOCOLE_EN_DOUBLE":
      return textes.erreurs.protocoleEnDouble;
    case "PROTOCOLE_UTILISE":
      return textes.erreurs.protocoleUtilise;
    case "JOURNEE_INVALIDE":
      return textes.erreurs.journeeInvalide;
    case "JOURNEE_PUBLIEE":
      return textes.erreurs.journeePubliee;
    case "EVALUATEUR_PAS_ENTRAINEUR":
      return textes.erreurs.evaluateurPasEntraineur;
    case "ATELIER_INCONNU":
      return textes.erreurs.atelierInconnu;
    case "ATELIERS_QUI_SE_CHEVAUCHENT":
      return textes.erreurs.ateliersQuiSeChevauchent;
    case "ATELIER_EN_DOUBLE":
      return textes.erreurs.atelierEnDouble;
    case "MESURE_VIDEO_OBLIGATOIRE":
      return textes.erreurs.mesureVideoObligatoire;
    case "VIDEO_MANQUANTE":
      return textes.erreurs.videoManquante;
    case "CADENCE_TROP_LENTE":
      return textes.erreurs.cadenceTropLenteSansValeur;
    case "MESURE_INVALIDE":
      return textes.erreurs.mesureInvalide;
    case "UNITE_SANS_VIDEO":
      return textes.erreurs.uniteSansVideo;
    case "DUEL_CONTRE_SOI":
      return textes.erreurs.duelContreSoi;
    case "TROP_DE_CLUBS":
      return textes.erreurs.tropDeClubs;
    case "NOM_DE_CLUB_INVALIDE":
      return textes.erreurs.nomDeClubInvalide;
    case "NOM_DE_SAISON_INVALIDE":
      return textes.erreurs.nomDeSaisonInvalide;
    case "NOM_D_EQUIPE_INVALIDE":
      return textes.erreurs.nomDEquipeInvalide;
    case "DATES_DANS_LE_MAUVAIS_ORDRE":
      return textes.erreurs.datesDansLeMauvaisOrdre;
    case "AUCUN_CLUB_ACTIF":
      return textes.erreurs.aucunClubActif;
    case "PAS_DE_RESEAU":
      return textes.erreurs.pasDeReseau;
    case "INATTENDUE":
      return textes.erreurs.inattendue;
  }
}

/** Traduit un code d'erreur de compte en phrase française (règle L1). */
export function messageErreurCompte(code: CodeErreurCompte): string {
  switch (code) {
    case "BASE_NON_CONFIGUREE":
      return textes.erreurs.baseNonConfiguree;
    case "PAS_DE_RESEAU":
      return textes.erreurs.pasDeReseau;
    case "IDENTIFIANTS_INCORRECTS":
      return textes.erreurs.identifiantsIncorrects;
    case "EMAIL_DEJA_UTILISE":
      return textes.erreurs.emailDejaUtilise;
    case "EMAIL_INVALIDE":
      return textes.erreurs.emailInvalide;
    case "EMAIL_MANQUANT":
      return textes.erreurs.emailManquant;
    case "NOM_MANQUANT":
      return textes.erreurs.nomManquant;
    case "NOM_TROP_LONG":
      return textes.erreurs.nomTropLong;
    case "MOT_DE_PASSE_MANQUANT":
      return textes.erreurs.motDePasseManquant;
    case "MOT_DE_PASSE_TROP_COURT":
      return textes.erreurs.motDePasseTropCourt;
    case "QUINZE_ANS_MANQUANT":
      return textes.erreurs.supporterTropJeune;
    case "EMAIL_NON_CONFIRME":
      return textes.erreurs.emailNonConfirme;
    case "TROP_DE_TENTATIVES":
      return textes.erreurs.tropDeTentatives;
    case "INATTENDUE":
      return textes.erreurs.inattendue;
  }
}
