/**
 * Les textes de la météo de l'accueil (D109) : la date du jour et les
 * prévisions sur 3 jours à la ville du club, comme l'app Météo de l'iPhone.
 * Branchés dans `fr.ts` sous `textes.meteo`.
 */

export const meteo = {
  titre: "Météo",
  aujourdhui: "Auj",
  degres: "°",
  /** Lu par un lecteur d'écran : « Montélimar : 8 degrés, nuageux ». */
  resumeMaintenant: (ville: string, temperature: number, condition: string) =>
    `${ville} : ${temperature} degrés, ${condition.toLowerCase()}`,
  /** Lu par un lecteur d'écran : « vendredi : pluie, de 6 à 11 degrés ». */
  resumeJour: (jour: string, condition: string, min: number, max: number) =>
    `${jour} : ${condition}, de ${min} à ${max} degrés`,
  sansVille: "Ajoutez la ville du club dans les Réglages pour voir la météo.",
  indisponible: "Météo indisponible pour le moment.",
  source: "Prévisions Open-Meteo",
  conditions: {
    soleil: "Ensoleillé",
    eclaircies: "Éclaircies",
    nuages: "Nuageux",
    brouillard: "Brouillard",
    bruine: "Bruine",
    pluie: "Pluie",
    neige: "Neige",
    orage: "Orage",
  },
} as const;
