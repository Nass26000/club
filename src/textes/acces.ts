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
    /** Retour de `?demo=absent` : un profil inconnu ou le mot de passe de démo absent. */
    pasEncoreCrees:
      "Les comptes de démo ne sont pas encore créés : lancer npm run demo:preparer.",
    echec:
      "Ce compte de démo n'a pas pu s'ouvrir. Relancez npm run demo:preparer, puis réessayez.",
  },

  /** Le choix à l'inscription : membre d'un club ou supporter (D102). */
  inscription: {
    question: "Vous êtes…",
    rejoindreClub: "Je rejoins un club",
    rejoindreClubAide:
      "Vous rejoindrez votre club avec le lien d'invitation de votre responsable.",
    supporter: "Je suis supporter",
    supporterAide: "Vous suivez un club : ses matchs, son classement, ses actus et ses Shorts.",
  },

  /** La grille Autorisations refuse un geste (D104). */
  bascule: {
    refusee: "Seul le responsable du club choisit les modules de chaque espace.",
    verrouillee: "Cette case ne se change pas : une règle de l'application la fixe.",
  },

  /** Un module fermé par le responsable (D104). */
  moduleFerme: {
    titre: "Module fermé",
    texte:
      "Ce module n'est pas ouvert à votre espace dans ce club. C'est le responsable du club qui choisit les modules de chaque espace.",
    retourAccueil: "Retour à l'accueil",
  },
  /**
   * Effacer ses données quand le module est fermé (RGPD, D84) : dans
   * `/evolution?onglet=profil`, l'effacement reste toujours possible.
   */
  effacerFerme: {
    titre: "Tes données d'un module fermé",
    aide: "Le responsable a fermé ce module à ton espace. Tes données restent à toi : tu peux les effacer quand tu veux.",
    quete: "Effacer mes données XI Quête",
    sante: "Effacer mes données Santé",
    courses: "Effacer mes courses à pied de ce téléphone",
    retirerClassement: "Me retirer du classement",
    retireClassement: "Tu n'apparais plus avec ton nom dans le classement.",
    queteEffacee: "Tes données XI Quête sont effacées.",
    santeEffacee: "Tes données Santé sont effacées.",
    coursesEffacees: "Tes courses à pied sont effacées de ce téléphone.",
    echec: "L'effacement n'a pas abouti. Réessaie dans un instant.",
  },

  /** XI Évolution fermé par le responsable : retirer ses accords reste possible (RGPD). */
  retirerAccords: {
    titre: "Tes accords",
    aide: "Le responsable a fermé XI Évolution. Tu peux quand même retirer un accord que tu as donné.",
    nomPublic: "Ne plus montrer mon nom aux supporters",
    partage: "Ne plus partager ma carte de résultats",
    lien: "Mes accords et mes données",
    lienAide:
      "XI Évolution est fermé, mais tu peux toujours retirer un accord ou effacer tes données.",
  },

  // Le compte supporter supprimé (`/connexion?supprime=1`) garde son texte :
  // `textes.supporter.supprime`.
} as const;
