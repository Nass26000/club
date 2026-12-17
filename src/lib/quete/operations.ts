/**
 * Les opérations de XI Quête (D79), les mêmes pour la vraie base et pour la
 * maquette : seul le « magasin » change. Pures à magasin donné, donc testables.
 *
 * Le serveur ne croit pas le téléphone sur ce qui se calcule : le jour est celui
 * de Paris côté serveur ; palier, série et XP se recalculent à partir de l'historique.
 */

import { randomUUID } from "node:crypto";

import { estIdentifiant } from "@/lib/forme";

import {
  ajouterJours,
  type EtatQuete,
  etatQuete,
  palierDepuisTests,
  reposDejaPris,
} from "./calculs";
import { numerosDeLaQuete, queteDuJour } from "./generateur";
import { BORNES_TESTS, NUMERO_MAX_QUETE, REPOS_A_L_AVANCE } from "./regles";
import {
  DEFIS_BONUS,
  type DefiBonus,
  type DonneesQuete,
  type JourneeQuete,
  type ResultatsTests,
  TESTS_ENTREE,
} from "./types";

export type MagasinQuete = {
  /** `null` : la base n'est pas à jour (migration 0013 non jouée). */
  lire(): Promise<DonneesQuete | null>;
  creerProfil(palierDepart: number): Promise<void>;
  ajouterTest(id: string, resultats: ResultatsTests): Promise<void>;
  enregistrerJournee(journee: JourneeQuete): Promise<void>;
  supprimerJournee(id: string): Promise<void>;
  /** Tout effacer : journées, tests, profil (RGPD). */
  effacerTout(): Promise<void>;
  /** Apparaître (ou non) avec son nom et sa photo dans le classement (D80). */
  changerVisibilite(visible: boolean): Promise<void>;
};

export type IssueQuete =
  | "valide"
  | "repos"
  | "annule"
  | "commence"
  | "test"
  | "efface"
  | "visible"
  | "masque"
  | "deja-validee"
  | "repos-deja-pris"
  | "repos-hors-fenetre"
  | "test-invalide"
  | "base-pas-a-jour";

/** Les numéros cochés : entiers de 1 à 120, sans doublon, 20 au plus (comme la base, 0032). */
export function lireNumeros(formulaire: FormData): number[] {
  const numeros = formulaire
    .getAll("exercice")
    .map((valeur) => (typeof valeur === "string" ? Number(valeur) : Number.NaN))
    .filter((numero) => Number.isInteger(numero) && numero >= 1 && numero <= NUMERO_MAX_QUETE);
  return [...new Set(numeros)].slice(0, 20);
}

export function lireDefis(formulaire: FormData): DefiBonus[] {
  const defis = formulaire
    .getAll("defi")
    .filter(
      (valeur): valeur is DefiBonus =>
        typeof valeur === "string" && (DEFIS_BONUS as readonly string[]).includes(valeur)
    );
  return [...new Set(defis)];
}

/** Les six résultats du test d'entrée, ou `null` s'il en manque un ou s'il sort des bornes. */
export function lireTests(formulaire: FormData): ResultatsTests | null {
  const resultats: Partial<ResultatsTests> = {};
  for (const test of TESTS_ENTREE) {
    const brut = formulaire.get(test);
    if (typeof brut !== "string" || brut.trim() === "") return null;
    const valeur = Number(brut.replace(",", ".").trim());
    const [min, max] = BORNES_TESTS[test];
    if (!Number.isFinite(valeur) || valeur < min || valeur > max) return null;
    resultats[test] = Math.round(valeur);
  }
  return resultats as ResultatsTests;
}

function identifiant(formulaire: FormData): string {
  const id = formulaire.get("id");
  return estIdentifiant(id) ? id : randomUUID();
}

/**
 * Les exercices que la quête du jour peut contenir, quelles que soient les
 * réponses à la checklist (gardées dans le téléphone) et la reprise : le serveur
 * ne compte jamais un exercice hors de la quête (D130 : trois au plus).
 */
export function numerosPossiblesDuJour(etat: EtatQuete, jour: string): Set<number> {
  const possibles = new Set<number>();
  for (const repriseAcceptee of [false, true]) {
    for (const malDormi of [false, true]) {
      for (const jambesLourdes of [false, true]) {
        for (const presse of [false, true]) {
          const quete = queteDuJour({
            jour,
            palier: etat.palier,
            rang: etat.rang,
            serie: etat.serie,
            penalite: etat.penalite,
            axeFaible: etat.axeFaible,
            repriseAcceptee,
            semaineAllegee: etat.semaineAllegee,
            allegements: { malDormi, jambesLourdes, presse },
          });
          for (const numero of numerosDeLaQuete(quete)) possibles.add(numero);
        }
      }
    }
  }
  return possibles;
}

/** Valider la quête du jour (le jour est celui du serveur, à Paris). */
export async function validerQuete(
  magasin: MagasinQuete,
  formulaire: FormData,
  aujourdhui: string
): Promise<IssueQuete> {
  const donnees = await magasin.lire();
  if (donnees === null) return "base-pas-a-jour";
  if (donnees.profil === null) await magasin.creerProfil(1);
  const etat = etatQuete(donnees, aujourdhui);
  if (etat.aujourdhui?.statut === "validee") return "deja-validee";
  const possibles = numerosPossiblesDuJour(etat, aujourdhui);
  await magasin.enregistrerJournee({
    id: etat.aujourdhui?.id ?? identifiant(formulaire),
    jour: aujourdhui,
    statut: "validee",
    exercices: lireNumeros(formulaire).filter((numero) => possibles.has(numero)),
    defis: lireDefis(formulaire),
  });
  return "valide";
}

/** Poser un jour de repos : aujourd'hui ou jusqu'à 7 jours à l'avance, un par semaine. */
export async function poserRepos(
  magasin: MagasinQuete,
  formulaire: FormData,
  aujourdhui: string
): Promise<IssueQuete> {
  const brut = formulaire.get("jour");
  const jour =
    typeof brut === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(brut) ? brut : aujourdhui;
  if (jour < aujourdhui || jour > ajouterJours(aujourdhui, REPOS_A_L_AVANCE)) {
    return "repos-hors-fenetre";
  }
  const donnees = await magasin.lire();
  if (donnees === null) return "base-pas-a-jour";
  if (donnees.profil === null) await magasin.creerProfil(1);
  const existante = donnees.journees.find((journee) => journee.jour === jour);
  if (existante?.statut === "validee") return "deja-validee";
  if (reposDejaPris(donnees.journees, jour)) return "repos-deja-pris";
  await magasin.enregistrerJournee({
    id: existante?.id ?? identifiant(formulaire),
    jour,
    statut: "repos",
    exercices: [],
    defis: [],
  });
  return "repos";
}

/** Annuler une journée encore ouverte (la base refuse le passé figé). */
export async function annulerJournee(
  magasin: MagasinQuete,
  formulaire: FormData
): Promise<IssueQuete> {
  const id = formulaire.get("id");
  if (!estIdentifiant(id)) return "annule";
  await magasin.supprimerJournee(id);
  return "annule";
}

/** Le premier pas : le test d'entrée (palier calculé), ou le palier 1 sans test. */
export async function commencer(
  magasin: MagasinQuete,
  formulaire: FormData
): Promise<IssueQuete> {
  const donnees = await magasin.lire();
  if (donnees === null) return "base-pas-a-jour";
  if (formulaire.get("mode") === "sans-test") {
    if (donnees.profil === null) await magasin.creerProfil(1);
    return "commence";
  }
  const resultats = lireTests(formulaire);
  if (resultats === null) return "test-invalide";
  await magasin.ajouterTest(identifiant(formulaire), resultats);
  if (donnees.profil === null) await magasin.creerProfil(palierDepuisTests(resultats));
  return "commence";
}

/** Refaire le test (tous les deux mois) : on l'ajoute, le palier ne bouge pas (loi 4). */
export async function refaireTest(
  magasin: MagasinQuete,
  formulaire: FormData
): Promise<IssueQuete> {
  const resultats = lireTests(formulaire);
  if (resultats === null) return "test-invalide";
  await magasin.ajouterTest(identifiant(formulaire), resultats);
  return "test";
}

/** Effacer toute sa quête, sur demande (RGPD). Il faut le confirmer explicitement. */
export async function effacerTout(
  magasin: MagasinQuete,
  formulaire: FormData
): Promise<IssueQuete> {
  if (formulaire.get("confirmation") !== "oui") return "annule";
  await magasin.effacerTout();
  return "efface";
}

/**
 * Apparaître dans le classement avec son nom et sa photo, ou redevenir anonyme
 * (D80). Il faut avoir commencé sa quête : on ne classe pas qui ne joue pas.
 */
export async function changerVisibilite(
  magasin: MagasinQuete,
  formulaire: FormData
): Promise<IssueQuete> {
  const donnees = await magasin.lire();
  if (donnees === null) return "base-pas-a-jour";
  if (donnees.profil === null) return "annule";
  const visible = formulaire.get("visible") === "oui";
  await magasin.changerVisibilite(visible);
  return visible ? "visible" : "masque";
}
