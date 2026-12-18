import { redirect } from "next/navigation";

import { lireFichesAChoisir } from "./depot";

/**
 * « Qui es-tu ? » (D135) : un joueur encore sans fiche, alors que des fiches
 * libres l'attendent dans son club, est envoyé choisir la sienne. Appelé par
 * les écrans qui ont besoin de la fiche (accueil, Évolution, Santé). Sans
 * fiche libre (ou 0033 pas jouée), rien ne se passe : l'écran garde son
 * message « demande à ton responsable ».
 */
export async function allerChoisirSaFicheSiPossible(clubId: string): Promise<void> {
  let libres = 0;
  try {
    libres = (await lireFichesAChoisir(clubId)).length;
  } catch {
    libres = 0;
  }
  if (libres > 0) redirect("/qui-es-tu");
}
