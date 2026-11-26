/**
 * TOUS les textes de l'interface CLUB XI (règle L1 de CLAUDE.md).
 * Aucun texte français ne doit être écrit dans un composant : la règle ESLint
 * `clubxi/pas-de-texte-en-dur` fait échouer `npm run lint` si c'est le cas.
 */

export const textes = {
  application: {
    nom: "CLUB XI",
    description: "Mesurer, suivre et sélectionner l'effectif d'un club de football.",
    chargement: "Chargement…",
  },

  connexion: {
    titre: "CLUB XI",
    sousTitre: "Mesurer l'effectif, pas le ressenti.",
    ongletConnexion: "Se connecter",
    ongletInscription: "Créer un compte",
    champNom: "Nom et prénom",
    champNomAide: "Le nom affiché sur votre accueil.",
    champEmail: "Adresse e-mail",
    champMotDePasse: "Mot de passe",
    champMotDePasseAide: "8 caractères minimum.",
    boutonConnexion: "Se connecter",
    boutonInscription: "Créer mon compte",
    enCours: "Patientez…",
    motDePasseOublie: "Mot de passe oublié ?",
    motDePasseOublieBientot: "Disponible au palier 4, avec l'envoi des e-mails.",
    aideIphoneTitre: "Ajouter CLUB XI à l'écran d'accueil",
    aideIphoneEtapes: [
      "Appuyez sur le bouton Partager, en bas de Safari.",
      "Choisissez « Sur l'écran d'accueil ».",
      "Appuyez sur « Ajouter » : CLUB XI s'ouvre ensuite comme une application.",
    ],
    aideIphoneNote:
      "Sur iPhone, les rappels de séance n'arrivent que si CLUB XI est sur l'écran d'accueil. Les rappels eux-mêmes arrivent au palier 4.",
  },

  accueil: {
    titre: "Accueil",
    bonjour: "Bonjour",
    accueilProvisoire:
      "Accueil provisoire : les accueils définitifs du staff et du joueur arrivent plus tard.",
    boutonDeconnexion: "Se déconnecter",
    lienLaboVideo: "Laboratoire vidéo : mesurer une détente",
    lienLaboVideoAide:
      "Prototype : ouvrez une vidéo au ralenti et mesurez une détente verticale.",
    lienEffectif: "Effectif du club",
    lienEffectifAide: "Les joueurs du club et leurs fiches.",
    lienCalendrier: "Calendrier",
    lienCalendrierAide: "Les séances et les matchs. Répondez à vos convocations.",
    lienPresence: "Présence",
    lienPresenceAide: "Taux, séries et seuil de sélection de l'équipe.",
    compte: "Compte",
    sansNom: "Sans nom",
    clubActif: "Club actif",
    lienContexte: "Changer de club ou de rôle",
    lienContexteAide: "Vos clubs et vos rôles.",
    lienParametres: "Paramètres du club",
    lienParametresAide: "Équipes, saison, invitations, rôles, journal des modifications.",
    sansClub: "Vous n'appartenez à aucun club.",
    sansClubAide: "Créez le vôtre ou ouvrez votre lien d'invitation.",
    lienCreerClub: "Créer un club",
  },

  labo: {
    titre: "Mesure d'une détente",
    sousTitre: "Prototype · vidéo au ralenti, image par image",
    choisirFichier: "Choisir une vidéo",
    boutonParcourir: "Parcourir mes vidéos",
    choisirFichierAide:
      "Filmez le saut au ralenti (240 images/s). La vidéo reste sur votre appareil : rien n'est envoyé.",
    fichier: "Fichier",
    cadenceEnregistrement: "Cadence d'enregistrement",
    cadenceLecture: "Cadence de lecture",
    cadenceLectureDifferente:
      "Les deux cadences diffèrent : le calcul utilise la cadence d'enregistrement.",
    uniteCadence: "images/s",
    nombreImages: "Images dans le fichier",
    imageCourante: "Image affichée",
    imagePrecedente: "Image précédente",
    imageSuivante: "Image suivante",
    marquerDecollage: "Marquer le décollage",
    marquerAtterrissage: "Marquer l'atterrissage",
    decollage: "Décollage",
    atterrissage: "Atterrissage",
    recommencer: "Effacer les marques",
    tempsDeVol: "Temps de vol",
    hauteur: "Détente verticale",
    resultatAttente: "Marquez le décollage puis l'atterrissage.",
    controleBonSens:
      "Contrôle : un saut ordinaire donne entre 25 et 50 cm. Un chiffre très différent veut dire que les marques sont à revoir.",
    avertissementImagesSautees:
      "Le navigateur n'affiche pas toujours l'image demandée. Vérifiez le numéro d'image avant de marquer.",
  },

  erreurs: {
    // Compte
    emailManquant: "Indiquez votre adresse e-mail.",
    emailInvalide: "Cette adresse e-mail n'est pas valide.",
    nomManquant: "Indiquez votre nom.",
    nomTropLong: "Le nom ne doit pas dépasser 80 caractères.",
    motDePasseTropCourt: "Le mot de passe doit faire au moins 8 caractères.",
    motDePasseManquant: "Indiquez votre mot de passe.",
    identifiantsIncorrects: "Adresse e-mail ou mot de passe incorrect.",
    emailDejaUtilise:
      "Cette adresse e-mail a déjà un compte. Connectez-vous ou changez d'adresse.",
    tropDeTentatives: "Trop de tentatives. Attendez une minute puis réessayez.",
    pasDeReseau:
      "Pas de réseau : CLUB XI n'a pas pu joindre la base. Vérifiez votre connexion puis réessayez.",
    baseNonConfiguree:
      "La base de données n'est pas encore configurée : collez les deux clés Supabase dans le fichier .env.local, puis relancez npm run dev.",
    inattendue: "Quelque chose n'a pas marché. Réessayez.",

    // Club et rôles (palier 2)
    basePasAJour:
      "La base de données n'est pas à jour : la migration 0002 (club, équipes, rôles) n'a pas encore été jouée. Marche à suivre dans docs/APPLIQUER-UNE-MIGRATION.md.",
    accesResponsableSeulement:
      "Cet écran est réservé au responsable du club. Si vous pensez que c'est une erreur, demandez-lui de changer votre rôle.",
    aucunClubActif: "Choisissez d'abord un club.",
    contexteInconnu:
      "Ce club n'est pas dans votre liste. Il a peut-être changé depuis l'affichage de cette page : choisissez-en un ci-dessous.",
    nomDeClubInvalide: "Donnez un nom au club, de 80 caractères au plus.",
    nomDeSaisonInvalide: "Donnez un nom à la saison, de 60 caractères au plus.",
    nomDEquipeInvalide: "Donnez un nom à l'équipe, de 60 caractères au plus.",
    datesDansLeMauvaisOrdre: "La fin doit venir après le début.",
    dernierResponsable:
      "Impossible : ce serait le dernier responsable du club, et plus personne ne pourrait l'administrer. Nommez un autre responsable d'abord.",
    saisonAvecEquipes:
      "Cette saison porte encore des équipes. Rattachez-les à une autre saison avant de la supprimer.",
    equipeIntrouvable: "Cette équipe n'appartient pas à ce club.",
    aucuneEquipe:
      "Ce club n'a aucune équipe. Créez-en une dans les paramètres du club avant d'ajouter des joueurs.",
    ficheJoueurInvalide:
      "Cette fiche ne peut pas être enregistrée : vérifiez le nom, la date de naissance, les postes et le numéro.",
    dateDansLeFutur: "Une date de naissance ne peut pas être dans le futur.",
    dateTropAncienne: "Cette date de naissance remonte à plus de cent ans. Vérifiez-la.",
    evenementInvalide:
      "Cette séance ne peut pas être enregistrée : vérifiez l'équipe, la date et l'heure.",
    seuilInvalide: "Le seuil doit être entre 0 et 100 %, sur 1 à 52 semaines.",
    dejaConvoque: "Ce joueur est déjà convoqué à cet événement.",
    convocationInconnue:
      "Cette convocation n'existe pas, ou elle ne vous concerne pas.",
    seanceDejaPointee:
      "L'entraîneur a déjà pointé cette séance : votre réponse ne la change plus. Parlez-lui si le pointage est faux.",
    joueurHorsDeLEquipe:
      "Ce joueur n'est pas rattaché à l'équipe de cet événement. Rattachez-le depuis sa fiche d'abord.",
    seuilDejaRegle:
      "Un seuil est déjà réglé pour cette équipe. Modifiez-le au lieu d'en créer un second.",
    consentementDateDansLeFutur: "Un consentement ne peut pas être daté du futur.",
    rattachementEnDouble:
      "Ce joueur est déjà dans cette équipe sur cette période. Retirez-le d'abord si vous voulez changer les dates.",
    equipeHorsDeVosEquipes:
      "Vous ne pouvez créer une fiche que dans une équipe que vous entraînez. Demandez au responsable du club pour les autres.",
    equipeAvecJoueurs:
      "Cette équipe compte encore des joueurs. Retirez-les de l'équipe depuis leur fiche avant de la supprimer.",
    comptePasMembreDuClub:
      "Cette personne n'est pas membre du club. Invitez-la d'abord : on ne rattache personne à un club sans son accord.",
    ficheDejaRattachee:
      "Cette fiche est déjà liée à un autre compte. Détachez-le d'abord si c'est une erreur.",
    compteDejaUneFiche: "Ce compte a déjà une fiche dans ce club.",
    equipeAvecMembres:
      "Cette équipe porte encore le rôle de quelqu'un. Retirez-la d'abord de la fiche de ce membre : la supprimer lui ferait perdre son rôle sans qu'il le sache.",
    tropDeClubs: "Vous êtes déjà responsable de trop de clubs.",

    // Vidéo et mesure
    cadenceInconnue:
      "Cadence inconnue : ce fichier ne dit pas à quelle vitesse il a été filmé. Aucune mesure n'est possible.",
    cadenceTropLente: "trop lent pour mesurer une détente.",
    cadenceTropLenteSansValeur: "Cadence trop lente pour mesurer une détente.",
    videoSansPisteVideo: "Ce fichier ne contient pas de piste vidéo.",
    formatIllisible:
      "Ce format de vidéo ne s'ouvre pas dans ce navigateur. Depuis un iPhone : Réglages › Appareil photo › Formats › « Plus compatible », puis filmez à nouveau.",
    fichierIllisible: "Ce fichier n'a pas pu être lu. Choisissez une autre vidéo.",
    marquesDansLeMauvaisOrdre:
      "L'atterrissage doit venir après le décollage. Refaites les deux marques.",
    cadenceInvalide: "La cadence lue est inutilisable pour un calcul.",
    tempsNegatif: "Le temps de vol ne peut pas être négatif.",
  },

  mesure: {
    uniteSeconde: "s",
    uniteCentimetre: "cm",
    nonEvalue: "non évalué",
    incertain: "incertain",
  },

  demo: {
    bandeau: "Maquette — données fictives",
    explication:
      "Ce club, ces joueurs et ces résultats sont inventés. Rien n'est enregistré : les modifications disparaissent au redémarrage du serveur.",
  },

  postes: {
    gardien: "Gardien",
    defenseur: "Défenseur",
    milieu: "Milieu",
    attaquant: "Attaquant",
  },

  pieds: {
    droit: "Droit",
    gauche: "Gauche",
    les_deux: "Les deux",
  },

  motifs: {
    travail_horaires: "Travail ou horaires",
    blesse: "Blessé",
    transport: "Transport",
    personnel: "Raison personnelle",
    autre: "Autre",
  },

  effectif: {
    titre: "Effectif",
    sousTitre: "Liste des joueurs du club",
    filtreEquipe: "Équipe",
    filtrePoste: "Poste",
    recherche: "Rechercher un joueur",
    toutes: "Toutes",
    tous: "Tous",
    filtrer: "Filtrer",
    effacerFiltres: "Tout afficher",
    compte: "joueurs",
    compteUn: "joueur",
    aucunJoueur: "Aucun joueur ne correspond à ces filtres.",
    ajouterJoueur: "Ajouter un joueur",
    effectifVide: "Cet effectif est vide.",
    effectifVideAide: "Ajoutez vos joueurs un par un, ou commencez avec un effectif inventé.",
    effectifVidePourVous: "Aucun joueur dans vos équipes.",
    effectifVidePourVousAide:
      "Vous voyez les joueurs des équipes que vous entraînez. Le club en compte peut-être d'autres ailleurs.",
    remplirDemo: "Remplir avec un effectif fictif",
    remplirDemoAide:
      "Crée 40 joueurs inventés, répartis entre les deux équipes, pour voir l'application vivre. À remplacer par votre vrai effectif : vous pourrez les modifier ou les supprimer un par un.",
    sansEquipe: "Sans équipe",
    numeroDoublon: "Numéro en double dans l'équipe",
    lienMaquette: "Voir la maquette (présence, résultats, temps de jeu)",
    lienMaquetteAide:
      "La présence, les résultats et le temps de jeu ne sont pas encore en service. La maquette, sur des joueurs inventés, montre à quoi ils ressembleront.",
    presence: "Présence",
    matchs: "Matchs",
  },

  fiche: {
    retourEffectif: "Effectif",
    prenom: "Prénom",
    nomDeFamille: "Nom",
    numero: "Numéro",
    poste: "Poste",
    postes: "Postes",
    piedFort: "Pied fort",
    age: "Âge",
    ans: "ans",
    equipe: "Équipe",
    neLe: "Né le",
    modifier: "Modifier la fiche",
    annuler: "Annuler",
    enregistrer: "Enregistrer",
    enregistre: "Fiche mise à jour.",
    titreResultats: "Résultats des tests",
    sousTitreResultats:
      "Mesure brute, marge d'erreur et rang dans l'équipe. Aucune note globale.",
    aucunResultat: "Aucun test validé pour ce joueur.",
    rang: "Rang",
    sur: "sur",
    exAequo: "ex aequo",
    progres: "Progrès",
    recul: "Recul",
    incertain: "Incertain",
    incertainAide:
      "L'écart est plus petit que deux fois l'erreur type du test : on ne peut pas conclure.",
    avant: "avant",
    titrePresence: "Présence",
    tauxSaison: "Sur la période",
    tauxQuatreSemaines: "4 dernières semaines",
    serie: "Séances d'affilée",
    serieAide: "Une absence pour blessure ne casse pas la série.",
    seancesSuivies: "Séances suivies",
    titreJeu: "Temps de jeu",
    minutes: "Minutes jouées",
    matchsJoues: "Matchs joués",
    buts: "Buts",
    passesD: "Passes décisives",
    cartons: "Cartons",
    jaunes: "jaunes",
    rouges: "rouges",
    introuvable: "Ce joueur n'existe pas.",

    // Palier 3 — la fiche sur la vraie base
    titreNouveau: "Nouveau joueur",
    sousTitreNouveau: "Vous pourrez tout modifier ensuite.",
    creer: "Créer la fiche",
    supprimerFiche: "Supprimer cette fiche",
    supprimerFicheAide:
      "La fiche disparaît pour tout le monde. La suppression est gardée dans le journal du club.",
    equipes: "Équipes",
    aucuneEquipe: "Ce joueur n'est rattaché à aucune équipe.",
    rattacher: "Rattacher à une équipe",
    choisirEquipe: "Choisir une équipe…",
    detacher: "Retirer de l'équipe",
    depuisLe: "depuis le",
    titreConsentements: "Consentements",
    sousTitreConsentements:
      "Un consentement est enregistré avec sa date. Décocher efface la date.",
    consentementDonnees: "Consentement au traitement de ses données",
    consentementPartage: "Accepte de partager sa carte de résultats",
    consentementPartageAuJoueur:
      "Le partage de la carte de résultats ne se coche pas ici : c'est au joueur de le donner lui-même, depuis son compte. Un consentement donné par le club ne vaudrait rien.",
    donneLe: "donné le",
    pasDonne: "pas donné",
    titreRepresentant: "Représentant légal",
    joueurMineur: "Ce joueur est mineur.",
    consentementParentalManquant:
      "Consentement du représentant légal manquant : renseignez son nom, son contact et cochez la case.",
    representantNom: "Nom du représentant légal",
    representantContact: "Contact (téléphone ou e-mail)",
    consentementRepresentant: "Le représentant légal a donné son accord",
    monConsentement: "Partager ma carte de résultats",
    monConsentementAide:
      "Votre carte montre vos mesures et vos rangs. Personne ne peut la partager à votre place, et vous pouvez retirer votre accord à tout moment.",
    jAccepteLePartage: "J'accepte de partager ma carte",
    jeRetireMonAccord: "Retirer mon accord",
    titreCompte: "Compte du joueur",
    sousTitreCompte:
      "Lier la fiche au compte du joueur lui permet de la consulter — et seulement la sienne. Il faut qu'il soit déjà membre du club.",
    compteLie: "Lié au compte de",
    compteNonLie: "Aucun compte lié : personne ne consulte cette fiche en son nom.",
    lierCompte: "Lier à un compte",
    delierCompte: "Détacher le compte",
    aucunMembreALier: "Aucun membre du club n'est disponible. Invitez d'abord le joueur.",
    titreAcces: "Qui a consulté cette fiche",
    sousTitreAcces:
      "Les dernières consultations par quelqu'un d'autre que le joueur. Une par personne et par tranche de dix minutes.",
    aucunAcces: "Aucune consultation enregistrée.",
    resultatsPlusTard:
      "Les journées d'évaluation ne sont pas encore en service. Tant qu'aucun test n'est validé, ce joueur reste « non évalué » : jamais une note inventée.",
  },

  roles: {
    responsable: "Responsable",
    entraineur: "Entraîneur",
    joueur: "Joueur",
  },

  perimetres: {
    club: "Tout le club",
    equipe: "Une équipe",
  },

  categories: {
    seniors_r3: "Seniors R3",
    reserve: "Réserve",
  },

  // E02 — choix du club et du rôle actif
  contexte: {
    titre: "Mes clubs",
    sousTitre:
      "Vous pouvez appartenir à plusieurs clubs et y tenir plusieurs rôles. Choisissez celui dans lequel vous travaillez.",
    actif: "Club actif",
    choisir: "Travailler dans ce club",
    role: "Rôle",
    aucuneAdhesion: "Vous n'appartenez à aucun club.",
    aucuneAdhesionAide:
      "Créez le vôtre, ou ouvrez le lien d'invitation que votre club vous a envoyé.",
    creerUnClub: "Créer un club",
    retourAccueil: "Accueil",
  },

  // Création d'un club
  creationClub: {
    titre: "Créer un club",
    sousTitre: "Vous en devenez le responsable.",
    valeursFictives:
      "Ces valeurs sont des exemples, pour que vous puissiez essayer tout de suite. Remplacez-les par celles de votre club : tout reste modifiable ensuite.",
    champNom: "Nom du club",
    champVille: "Ville",
    champPays: "Pays",
    avecStructure: "Créer aussi la saison et les deux équipes",
    avecStructureAide:
      "Une saison active, une équipe seniors R3 et une équipe réserve. Vous pourrez les renommer, les changer ou en ajouter.",
    champSaison: "Nom de la saison",
    champSaisonDebut: "Début",
    champSaisonFin: "Fin",
    champEquipeSeniors: "Équipe seniors",
    champEquipeReserve: "Équipe réserve",
    bouton: "Créer le club",
  },

  // E05 — paramètres du club
  parametres: {
    titre: "Paramètres du club",
    sousTitre: "Réservé au responsable du club.",

    sectionClub: "Le club",
    sectionSaisons: "Saisons",
    sectionEquipes: "Équipes",
    sectionMembres: "Membres et rôles",
    sectionInvitations: "Invitations",
    sectionAudit: "Journal des modifications",

    enregistrer: "Enregistrer",
    ajouter: "Ajouter",
    supprimer: "Supprimer",
    activer: "Activer",
    active: "Saison active",
    revoquer: "Révoquer",
    terminer: "Retirer du club",
    terminerAide:
      "Retire le rôle tout de suite. Pour une fin prévue à l'avance, renseignez plutôt la date ci-dessus.",

    saisonLibelle: "Nom de la saison",
    saisonDebut: "Début",
    saisonFin: "Fin",
    nouvelleSaison: "Nouvelle saison",
    aucuneSaison: "Aucune saison. Créez-en une : les équipes s'y rattachent.",

    equipeNom: "Nom de l'équipe",
    equipeCategorie: "Catégorie",
    equipeSaison: "Saison",
    nouvelleEquipe: "Nouvelle équipe",
    aucuneEquipe: "Aucune équipe.",
    sansSaison: "Sans saison",

    membreRole: "Rôle",
    membreEquipe: "Équipe",
    membreDepuis: "Depuis le",
    membreJusqu: "Jusqu'au",
    aucunMembre: "Aucun membre.",
    cestVous: "c'est vous",

    nouvelleInvitation: "Inviter quelqu'un",
    invitationRole: "Rôle proposé",
    invitationEquipe: "Équipe",
    invitationEmail: "Adresse e-mail (facultatif)",
    invitationEmailAide:
      "Notée pour mémoire seulement : l'envoi automatique des e-mails arrive au palier 4. En attendant, copiez le lien et partagez-le.",
    invitationCreer: "Créer le lien",
    invitationLien: "Lien à partager",
    copier: "Copier le lien",
    copie: "Lien copié",
    invitationExpire: "Valable jusqu'au",
    invitationUtilisee: "Utilisée le",
    invitationRevoquee: "Révoquée",
    invitationPerimee: "Périmée",
    invitationEnAttente: "En attente",
    aucuneInvitation: "Aucune invitation.",

    auditAucun: "Aucune modification enregistrée.",
    auditActions: {
      creation: "Création",
      modification: "Modification",
      suppression: "Suppression",
      acces: "Accès",
    },
    auditTables: {
      clubs: "le club",
      saisons: "une saison",
      equipes: "une équipe",
      adhesions: "une adhésion",
      invitations: "une invitation",
      joueurs: "une fiche joueur",
      joueurs_equipes: "le rattachement d'un joueur à une équipe",
      autre: "une donnée du club",
    },
    auditAide:
      "Les 20 dernières modifications du club, et les consultations de fiches joueurs. Les accès aux vidéos s'y ajouteront quand elles arriveront.",
  },

  // S-01 — rejoindre un club par lien
  invitation: {
    titre: "Invitation",
    inviteA: "Vous êtes invité à rejoindre",
    commeRole: "avec le rôle",
    boutonRejoindre: "Rejoindre ce club",
    boutonConnexion: "Se connecter pour rejoindre",
    boutonConnexionAide:
      "Créez votre compte ou connectez-vous : vous reviendrez ici automatiquement.",
    etatInconnue: "Ce lien d'invitation n'existe pas. Demandez-en un nouveau à votre club.",
    etatPerimee: "Ce lien a expiré. Demandez-en un nouveau à votre club.",
    etatUtilisee: "Ce lien a déjà servi. Demandez-en un nouveau à votre club.",
    etatRevoquee: "Ce lien a été annulé par le club.",
    etatDejaMembre: "Vous êtes déjà membre de ce club avec ce rôle.",
    etatRejoint: "C'est fait : vous faites partie du club.",
    allerAuClub: "Continuer",
  },


  // Module Présence (E13 à E16)
  evenements: {
    titreCalendrier: "Calendrier",
    sousTitreCalendrier: "Les séances et les matchs de l'équipe.",
    aVenir: "À venir",
    passes: "Passés",
    aucun: "Aucune séance ni match pour l'instant.",
    aucunAVenir: "Rien de prévu pour le moment.",
    seance: "Séance",
    match: "Match",
    contre: "contre",
    a: "à",
    annule: "Annulé",
    annuler: "Annuler l'événement",
    retablir: "Rétablir l'événement",
    annuleAide:
      "Un événement annulé ne compte ni en présence ni en absence, pour personne.",

    nouveau: "Nouvelle séance ou match",
    sousTitreNouveau: "Vous pourrez convoquer juste après.",
    champType: "Type",
    champEquipe: "Équipe",
    champDate: "Date",
    champHeure: "Heure",
    champLieu: "Lieu",
    champObjectif: "Objectif de la séance",
    champAdversaire: "Adversaire",
    creer: "Créer",

    convoquer: "Convoquer toute l'équipe",
    convoquerAide:
      "Convoque tous les joueurs rattachés à l'équipe. Ceux qui le sont déjà ne le sont pas deux fois.",
    convoques: "Convoqués",
    aucunConvoque: "Personne n'est encore convoqué.",
    partagerWhatsApp: "Partager sur WhatsApp",
    partagerAide:
      "Ouvre WhatsApp avec le message déjà écrit. Vous choisissez le groupe et vous envoyez.",

    maReponse: "Ma réponse",
    saisirPour: "Saisir sa réponse",
    saisirPourAide:
      "Pour un joueur qui n'a pas de compte : vous répondez à sa place, et le journal garde qui l'a fait.",
    dejaPointe: "Déjà pointé",
    jeViens: "Je viens",
    jeNeViensPas: "Je ne viens pas",
    changerMaReponse: "Changer ma réponse",
    reponseOui: "Présent annoncé",
    reponseNon: "Absence annoncée",
    sansReponse: "Sans réponse",
    reponseTardive: "Répondu après l'événement : la réponse n'a plus servi à préparer.",
    motifDeLAbsence: "Motif",

    pointage: "Pointage",
    sousTitrePointage: "Qui était là. C'est ce pointage qui compte dans les taux.",
    pointagePourPlusTard: "Cet événement n'a pas encore eu lieu.",
    present: "Présent",
    absent: "Absent",
    retard: "Retard",
    minutes: "min",
    enregistrerPointage: "Enregistrer le pointage",
    bilan: "Bilan",
    bilanAide: "Ce qui s'est passé, pour s'en souvenir. Visible du staff seulement.",
    score: "Score",
    scorePour: "Nous",
    scoreContre: "Eux",
    enregistrerBilan: "Enregistrer le bilan",
  },

  feuille: {
    titre: "Feuille de match",
    sousTitre: "Qui a joué, combien de minutes, et ce qu'il s'est passé.",
    lien: "Remplir la feuille de match",
    titulaire: "Titulaire",
    entree: "Entrée",
    sortie: "Sortie",
    minute: "min",
    sortieVideAide:
      "Sortie laissée vide : le joueur a fini le match, on compte 90 minutes.",
    buts: "Buts",
    passesD: "Passes D.",
    jaunes: "Jaunes",
    rouge: "Rouge",
    enregistrer: "Enregistrer la feuille",
    aucunConvoque:
      "Personne n'est convoqué à ce match. Convoquez d'abord, puis revenez ici.",
    pasUnMatch: "Cet événement est une séance : il n'y a pas de feuille de match.",
    total: "Total",
    titulaires: "titulaires",
    entres: "entrés en jeu",
    tropDeTitulaires:
      "Plus de onze titulaires sur la feuille. Ce n'est pas bloqué, mais vérifiez.",
    pasEntre: "Pas entré en jeu",
    titreTempsDeJeu: "Temps de jeu",
    minutesJouees: "Minutes jouées",
    matchsJoues: "Matchs joués",
    commeTitulaire: "dont titulaire",
    aucunMatch: "Aucun match joué pour l'instant.",
  },

  presence: {
    titre: "Présence",
    sousTitre: "Taux, séries et seuil de sélection de l'équipe.",
    joueur: "Joueur",
    tauxSaison: "Sur la saison",
    tauxQuatreSemaines: "4 semaines",
    serie: "Série",
    serieAide: "Séances suivies d'affilée. Une absence pour blessure ne la casse pas.",
    jamaisConvoque: "Jamais convoqué",
    surNSeances: "sur",
    seances: "séances",
    auDessus: "Au-dessus du seuil",
    enDessous: "En dessous du seuil",
    aucunJoueur: "Aucun joueur dans cette équipe.",

    titreSeuil: "Seuil de sélection",
    sousTitreSeuil:
      "La barre que vous vous fixez. L'application ne refusera jamais une convocation : la décision reste la vôtre.",
    seuilNonRegle: "Aucun seuil réglé : personne n'est « en dessous ».",
    champSeuil: "Seuil de présence (%)",
    champPeriode: "Sur combien de semaines",
    semaines: "semaines",
    enregistrerSeuil: "Enregistrer le seuil",
  },

  meta: {
    titreEffectif: "Effectif · CLUB XI",
    titreFiche: "Fiche joueur · CLUB XI",
    titreConnexion: "Connexion · CLUB XI",
    titreAccueil: "Accueil · CLUB XI",
    titreLabo: "Mesure d'une détente · CLUB XI",
    titreContexte: "Mes clubs · CLUB XI",
    titreCreationClub: "Créer un club · CLUB XI",
    titreParametres: "Paramètres du club · CLUB XI",
    titreInvitation: "Invitation · CLUB XI",
    titreNouveauJoueur: "Nouveau joueur · CLUB XI",
    titreCalendrier: "Calendrier · CLUB XI",
    titreEvenement: "Séance · CLUB XI",
    titreNouvelEvenement: "Nouvelle séance · CLUB XI",
    titrePresence: "Présence · CLUB XI",
    titreFeuille: "Feuille de match · CLUB XI",
  },
} as const;

export type Textes = typeof textes;
