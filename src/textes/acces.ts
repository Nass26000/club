/**
 * Les textes de l'accès : la page de connexion unique (D102), l'accès rapide
 * de démonstration (D105) et le message d'un module fermé (D104). Textes de
 * l'interface (règle L1), branchés dans `fr.ts` sous `textes.acces`.
 */

export const acces = {
  /** L'accès rapide de démonstration, sous le formulaire de connexion (D105). */
  demo: {
    titre: "Accès rapide (démo)",
    aide: "Ouvre un des comptes du club fictif « XI Démo FC », sans mot de passe à taper.",
    admin: "Admin",
    coach: "Coach",
    joueur: "Joueur",
    supporter: "Supporter",
    enCours: "Ouverture en cours…",
    comptesAbsents: "Comptes de démo absents : lancer npm run demo:preparer.",
    echec: "Ce compte de démo n'a pas pu s'ouvrir. Relancez npm run demo:preparer, puis réessayez.",
  },

  /** Le choix à l'inscription : membre d'un club ou supporter (D102). */
  inscription: {
    question: "Vous êtes…",
    rejoindreClub: "Je rejoins un club",
    rejoindreClubAide: "Vous rejoindrez votre club avec le lien d'invitation de votre responsable.",
    supporter: "Je suis supporter",
    supporterAide: "Vous suivez un club : ses matchs, son classement, ses actus et ses Shorts.",
  },

  /** Un module fermé par le responsable (D104). */
  moduleFerme: {
    titre: "Module fermé",
    texte:
      "Ce module n'est pas ouvert à votre espace dans ce club. C'est le responsable du club qui choisit les modules de chaque espace.",
    retourAccueil: "Retour à l'accueil",
  },
  // Le compte supporter supprimé (`/connexion?supprime=1`) garde son texte :
  // `textes.supporter.supprime`.
} as const;
