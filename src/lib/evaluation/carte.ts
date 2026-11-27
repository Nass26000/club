/**
 * XI-02 — la carte du joueur (E19).
 *
 * Une carte partageable qui ne porte QUE des mesures brutes avec leur unité et
 * leur marge. Aucune note, aucun score, aucun total : c'est précisément ce que
 * le produit refuse de faire, et une carte est l'endroit où la tentation est la
 * plus forte, parce qu'on la partage et qu'un chiffre unique se partage mieux.
 *
 * Elle ne porte pas non plus de rang : un rang n'a de sens que dans son club,
 * et la carte sort du club.
 */

import { formaterDate } from "@/lib/affichage";
import { formaterMesure } from "@/lib/metier";
import { textes } from "@/textes/fr";

import type { ResultatJoueur } from "./fiche";

export type LigneCarte = {
  intitule: string;
  mesure: string;
  journee: string;
  /** Vrai quand la marge affichée vient d'une estimation, pas d'un étalonnage. */
  margeEstimee: boolean;
};

/**
 * Les lignes de la carte : une par test, sa mesure la plus récente.
 *
 * Deux versions d'un même test ne se fondent jamais en une ligne — ce serait
 * comparer ce qui ne se compare pas (EVAL-F02). Chacune garde la sienne.
 */
export function lignesDeLaCarte(resultats: readonly ResultatJoueur[]): LigneCarte[] {
  const parProtocole = new Map<string, ResultatJoueur>();

  for (const resultat of resultats) {
    if (!Number.isFinite(resultat.valeur)) continue;
    const deja = parProtocole.get(resultat.atelier.protocoleId);
    if (deja === undefined || deja.journee.date < resultat.journee.date) {
      parProtocole.set(resultat.atelier.protocoleId, resultat);
    }
  }

  return [...parProtocole.values()]
    .sort((a, b) => a.atelier.protocoleNom.localeCompare(b.atelier.protocoleNom, "fr-FR"))
    .map((resultat) => ({
      intitule: `${resultat.atelier.protocoleNom} (${textes.protocoles.version} ${resultat.atelier.protocoleVersion})`,
      mesure: formaterMesure(
        resultat.valeur,
        resultat.atelier.unite,
        resultat.atelier.erreurType,
        resultat.atelier.decimales
      ),
      journee: formaterDate(resultat.journee.date),
      margeEstimee: !resultat.atelier.erreurTypeMesuree,
    }));
}

/**
 * La carte en texte, prête à coller dans un message.
 *
 * Pas d'image : une image se recadre, et un recadrage fait sauter la marge
 * d'erreur avant la mesure. Le texte, lui, part entier.
 */
export function carteEnTexte(nom: string, lignes: readonly LigneCarte[]): string {
  if (lignes.length === 0) {
    return `${nom}\n${textes.rapport.nonEvalue}`;
  }

  const corps = lignes.map(
    (ligne) =>
      `· ${ligne.intitule} : ${ligne.mesure} — ${ligne.journee}` +
      (ligne.margeEstimee ? ` (${textes.protocoles.erreurTypeEstimee})` : "")
  );

  return [nom, ...corps, "", textes.rapport.carteAide].join("\n");
}
