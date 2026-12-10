/**
 * Les textes de l'écran Autorisations (D103, D104), onglet de Réglages réservé
 * au responsable, et les noms de modules du registre (`src/lib/modules/
 * registre.ts`) que `textes.menu` n'a pas. Textes de l'interface (règle L1),
 * branchés dans `fr.ts` sous `textes.autorisations`.
 */

export const autorisations = {
  titre: "Autorisations",
  intro:
    "Choisissez qui voit chaque module. Une case décochée retire le module de l'espace concerné et ferme son adresse, dès la navigation suivante.",
  noteResponsable: "Le responsable voit tous les modules.",
  /** Le lien depuis Réglages. */
  lienReglages: "Autorisations",
  lienReglagesAide: "Qui voit chaque module : le staff, les joueurs, les supporters.",

  colonneModule: "Module",
  colonnes: {
    entraineur: "Staff",
    joueur: "Joueur",
    supporter: "Supporter",
  },
  colonnesAide: {
    entraineur: "Les entraîneurs du club.",
    joueur: "Les joueurs du club.",
    supporter: "Les comptes supporter qui suivent le club.",
  },
  /** Une case sans objet : le module n'existe pas dans cet espace. */
  sansObjet: "Sans objet",
  ouvert: "Ouvert",
  ferme: "Fermé",
  /** L'étiquette d'une case : « Ouvrir <module> pour <colonne> ». */
  ouvrir: "Ouvrir",
  fermer: "Fermer",
  pour: "pour",

  /** Pourquoi une case est grisée (cadenas). */
  raisons: {
    santeJamaisAuStaff:
      "Jamais au staff : les données de santé sont au joueur seul (D83).",
    responsableSeul: "Réservé au responsable du club.",
    toujoursOuvert: "Toujours ouvert : c'est la porte d'entrée de l'espace.",
    compteToujours: "Toujours ouvert : chacun garde l'accès à son compte.",
  },

  enregistre: "Enregistré.",
  erreur: "Le changement n'a pas été enregistré. Réessayez.",
  interdit: "Ce changement n'est pas permis par les règles du club.",
  pasAJour: "Les autorisations arrivent avec la migration 0025, pas encore jouée.",

  /** Les noms de modules que `textes.menu` n'a pas. */
  libelles: {
    matchs: "Matchs",
    sante: "Santé",
    ficheClub: "Fiche du club",
    autorisations: "Autorisations",
    compteSupporter: "Mon compte supporter",
    shorts: "Shorts",
  },
} as const;
