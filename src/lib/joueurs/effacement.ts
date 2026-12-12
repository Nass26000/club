import { accorder } from "@/lib/affichage";
import { textes } from "@/textes/fr";

/** Ce qui part avec un joueur effacé, compté par la base (D112). */
export type ApercuEffacement = {
  mesures: number;
  mesuresPubliees: number;
  videos: number;
  /** Les résultats d'AUTRES joueurs, mesurés contre lui : ils restent. */
  duels: number;
  notes: number;
  feuilles: number;
  evenements: number;
};

/** La liste à lire avant de confirmer : seulement ce qui existe vraiment. */
export function lignesEffacement(apercu: ApercuEffacement): string[] {
  const T = textes.effacement;
  const lignes: string[] = [];
  if (apercu.mesures > 0) {
    const publiees =
      apercu.mesuresPubliees > 0
        ? ` (${T.dont} ${accorder(apercu.mesuresPubliees, T.publiee, T.publiees)})`
        : "";
    lignes.push(accorder(apercu.mesures, T.mesure, T.mesures) + publiees);
  }
  if (apercu.videos > 0) lignes.push(accorder(apercu.videos, T.video, T.videos));
  if (apercu.notes > 0) lignes.push(accorder(apercu.notes, T.note, T.notes));
  if (apercu.feuilles > 0) lignes.push(accorder(apercu.feuilles, T.feuille, T.feuilles));
  if (apercu.evenements > 0) lignes.push(accorder(apercu.evenements, T.evenement, T.evenements));
  return lignes;
}
