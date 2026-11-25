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
    lienEffectifAide: "Maquette : liste des joueurs, fiches, présence et résultats.",
    compte: "Compte",
    sansNom: "Sans nom",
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
    presence: "Présence",
    matchs: "Matchs",
    voirLaFiche: "Voir la fiche",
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
    evolution: "Évolution",
    progres: "Progrès",
    recul: "Recul",
    incertain: "Incertain",
    incertainAide:
      "L'écart est plus petit que deux fois l'erreur type du test : on ne peut pas conclure.",
    precedent: "précédent :",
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
  },

  meta: {
    titreEffectif: "Effectif · CLUB XI",
    titreFiche: "Fiche joueur · CLUB XI",
    titreConnexion: "Connexion · CLUB XI",
    titreAccueil: "Accueil · CLUB XI",
    titreLabo: "Mesure d'une détente · CLUB XI",
  },
} as const;

export type Textes = typeof textes;
