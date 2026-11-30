/**
 * Lecture du formulaire « Créer un exercice » (D75), sans réseau : testable.
 *
 * Le serveur relit tout ce que le téléphone envoie ; la base revérifie ensuite
 * les mêmes bornes (contraintes de la migration 0012). Rien n'est cru sur parole.
 */

import {
  BORNES_EXERCICE,
  estCategorie,
  estIntensite,
  type Categorie,
  type Intensite,
} from "./types";

export type ExerciceSaisi = {
  titre: string;
  categorie: Categorie;
  dureeMin: number;
  joueursMin: number;
  joueursMax: number;
  intensite: Intensite;
  objectif: string;
  deroulement: string;
  consignes: string;
  materiel: string;
};

type Lecteur = { get(nom: string): unknown };

/** Pas de caractère de contrôle, sauf les retours à la ligne des textes longs. */
const CONTROLE_SAUF_LIGNE = /[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/u;
const CONTROLE = /[\u0000-\u001F\u007F]/u;

function texte(donnees: Lecteur, nom: string): string {
  const valeur = donnees.get(nom);
  return typeof valeur === "string" ? valeur.replace(/\r\n?/gu, "\n").trim() : "";
}

function entier(donnees: Lecteur, nom: string, min: number, max: number): number | null {
  const brut = texte(donnees, nom);
  if (!/^\d{1,3}$/u.test(brut)) return null;
  const lu = Number(brut);
  return lu >= min && lu <= max ? lu : null;
}

/** Rend l'exercice saisi, ou `null` si un champ manque ou sort des bornes. */
export function lireExerciceSaisi(donnees: Lecteur): ExerciceSaisi | null {
  const titre = texte(donnees, "titre");
  const objectif = texte(donnees, "objectif");
  const deroulement = texte(donnees, "deroulement");
  const consignes = texte(donnees, "consignes");
  const materiel = texte(donnees, "materiel");
  const categorie = donnees.get("categorie");
  const intensite = donnees.get("intensite");
  const dureeMin = entier(
    donnees,
    "dureeMin",
    BORNES_EXERCICE.dureeMin,
    BORNES_EXERCICE.dureeMax
  );
  const joueursMin = entier(
    donnees,
    "joueursMin",
    BORNES_EXERCICE.joueursMin,
    BORNES_EXERCICE.joueursMax
  );
  const joueursMax = entier(
    donnees,
    "joueursMax",
    BORNES_EXERCICE.joueursMin,
    BORNES_EXERCICE.joueursMax
  );

  if (!estCategorie(categorie) || !estIntensite(intensite)) return null;
  if (
    dureeMin === null ||
    joueursMin === null ||
    joueursMax === null ||
    joueursMin > joueursMax
  )
    return null;
  if (titre.length === 0 || titre.length > BORNES_EXERCICE.titre || CONTROLE.test(titre))
    return null;
  if (deroulement.length === 0) return null;

  const longs: [string, number][] = [
    [objectif, BORNES_EXERCICE.objectif],
    [deroulement, BORNES_EXERCICE.deroulement],
    [consignes, BORNES_EXERCICE.consignes],
    [materiel, BORNES_EXERCICE.materiel],
  ];
  if (longs.some(([valeur, max]) => valeur.length > max || CONTROLE_SAUF_LIGNE.test(valeur)))
    return null;

  return {
    titre,
    categorie,
    dureeMin,
    joueursMin,
    joueursMax,
    intensite,
    objectif,
    deroulement,
    consignes,
    materiel,
  };
}

/** Un texte sur plusieurs lignes → une étape par ligne non vide. */
export function enLignes(texteLong: string): string[] {
  return texteLong
    .split("\n")
    .map((ligne) => ligne.replace(/^[-•·*]\s*/u, "").trim())
    .filter((ligne) => ligne.length > 0);
}
