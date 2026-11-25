/**
 * Dépôt : LE seul endroit du projet qui sait d'où viennent les données.
 *
 * Aujourd'hui il sert les données de démonstration gardées en mémoire
 * (décisions D19, D20, D21). Quand les tables existeront, seul ce fichier
 * changera : les écrans appellent ces fonctions et rien d'autre.
 *
 * Toutes les fonctions sont asynchrones exprès, pour que le passage à Supabase
 * ne modifie aucun écran.
 */

import {
  classer,
  fenetreGlissante,
  lireProgression,
  seriePresence,
  tauxPresence,
  tempsDeJeu,
  type LectureProgression,
} from "@/lib/metier";

import { FIN_DE_PERIODE, fabriquerDonneesDemo } from "./demo";
import type { Club, DonneesDemo, Equipe, Joueur, PiedFort, Poste, Protocole } from "./types";

let memoire: DonneesDemo | null = null;

function donnees(): DonneesDemo {
  memoire ??= fabriquerDonneesDemo();
  return memoire;
}

/**
 * Date à laquelle la démonstration se place. Les écrans passent par ici :
 * ils ne doivent jamais lire `demo.ts` directement, sinon brancher Supabase
 * demanderait de les modifier aussi (décision D20).
 */
export async function dateDuJour(): Promise<string> {
  return FIN_DE_PERIODE;
}

/** Remet les données de démonstration à neuf. */
export async function reinitialiser(): Promise<void> {
  memoire = null;
}

// ---------------------------------------------------------------------------
// Lectures simples
// ---------------------------------------------------------------------------

export async function lireClub(): Promise<Club> {
  return donnees().club;
}

export async function listerEquipes(): Promise<Equipe[]> {
  return donnees().equipes;
}

export async function listerProtocoles(): Promise<Protocole[]> {
  return donnees().protocoles;
}

// ---------------------------------------------------------------------------
// Liste de l'effectif (E06)
// ---------------------------------------------------------------------------

export type ResumeJoueur = {
  joueur: Joueur;
  equipeNom: string;
  /** Pourcentage sur toute la période, ou `null` si jamais convoqué. */
  tauxPresence: number | null;
  /** Faux tant qu'aucun test n'est validé : la fiche dira « non évalué » (T07). */
  evalue: boolean;
  matchsJoues: number;
};

export type FiltresEffectif = {
  equipeId?: string | undefined;
  poste?: Poste | undefined;
  recherche?: string | undefined;
};

function pointagesDuJoueur(base: DonneesDemo, joueurId: string) {
  const parEvenement = new Map(base.evenements.map((e) => [e.id, e]));
  return base.convocations
    .filter((convocation) => convocation.joueurId === joueurId)
    .map((convocation) => ({
      present: convocation.present,
      motif: convocation.motif,
      date: parEvenement.get(convocation.evenementId)?.date ?? FIN_DE_PERIODE,
      type: parEvenement.get(convocation.evenementId)?.type ?? "seance",
    }));
}

export async function listerJoueurs(filtres: FiltresEffectif = {}): Promise<ResumeJoueur[]> {
  const base = donnees();
  const equipes = new Map(base.equipes.map((equipe) => [equipe.id, equipe]));
  const recherche = filtres.recherche?.trim().toLocaleLowerCase("fr-FR") ?? "";

  return base.joueurs
    .filter((joueur) => {
      if (filtres.equipeId !== undefined && joueur.equipeId !== filtres.equipeId) return false;
      if (filtres.poste !== undefined && !joueur.postes.includes(filtres.poste)) return false;
      if (recherche.length > 0) {
        const entier = `${joueur.prenom} ${joueur.nom}`.toLocaleLowerCase("fr-FR");
        if (!entier.includes(recherche)) return false;
      }
      return true;
    })
    .map((joueur) => {
      const seances = pointagesDuJoueur(base, joueur.id).filter(
        (pointage) => pointage.type === "seance"
      );
      return {
        joueur,
        equipeNom: equipes.get(joueur.equipeId)?.nom ?? "",
        tauxPresence: tauxPresence(seances),
        evalue: base.tentatives.some(
          (tentative) => tentative.joueurId === joueur.id && tentative.valide
        ),
        matchsJoues: base.feuilles.filter(
          (ligne) => ligne.joueurId === joueur.id && ligne.minuteEntree !== null
        ).length,
      };
    })
    .sort((a, b) => a.joueur.numero - b.joueur.numero);
}

// ---------------------------------------------------------------------------
// Fiche joueur (E07)
// ---------------------------------------------------------------------------

export type ResultatProtocole = {
  protocole: Protocole;
  /** `null` = jamais mesuré : « non évalué », en gris. */
  derniere: { valeur: number; journeeLibelle: string; journeeDate: string } | null;
  precedente: { valeur: number; journeeLibelle: string } | null;
  progression: LectureProgression | null;
  rang: number | null;
  total: number | null;
  exAequo: boolean;
};

export type FicheJoueur = {
  joueur: Joueur;
  equipe: Equipe;
  resultats: ResultatProtocole[];
  presence: {
    tauxSaison: number | null;
    tauxQuatreSemaines: number | null;
    serie: number;
    seancesSuivies: number;
    seancesConvoque: number;
  };
  jeu: {
    minutes: number;
    matchsJoues: number;
    buts: number;
    passesD: number;
    cartonsJaunes: number;
    cartonsRouges: number;
  };
};

export async function lireJoueur(joueurId: string): Promise<FicheJoueur | null> {
  const base = donnees();
  const joueur = base.joueurs.find((candidat) => candidat.id === joueurId);
  if (joueur === undefined) return null;

  const equipe = base.equipes.find((candidate) => candidate.id === joueur.equipeId);
  if (equipe === undefined) return null;

  const journeesTriees = [...base.journees].sort((a, b) => a.date.localeCompare(b.date));

  const resultats: ResultatProtocole[] = base.protocoles.map((protocole) => {
    const siennes = journeesTriees
      .map((journee) => {
        const tentative = base.tentatives.find(
          (candidate) =>
            candidate.joueurId === joueur.id &&
            candidate.protocoleId === protocole.id &&
            candidate.journeeId === journee.id &&
            candidate.valide
        );
        return tentative === undefined ? null : { journee, valeur: tentative.valeur };
      })
      .filter((element): element is NonNullable<typeof element> => element !== null);

    const derniere = siennes.at(-1) ?? null;
    const precedente = siennes.length >= 2 ? (siennes.at(-2) ?? null) : null;

    if (derniere === null) {
      return {
        protocole,
        derniere: null,
        precedente: null,
        progression: null,
        rang: null,
        total: null,
        exAequo: false,
      };
    }

    // Rang dans SON équipe, sur la MÊME journée et le MÊME protocole (XI-01).
    const coequipiers = new Set(
      base.joueurs
        .filter((autre) => autre.equipeId === joueur.equipeId)
        .map((autre) => autre.id)
    );
    const mesures = base.tentatives
      .filter(
        (tentative) =>
          tentative.protocoleId === protocole.id &&
          tentative.journeeId === derniere.journee.id &&
          tentative.valide &&
          coequipiers.has(tentative.joueurId)
      )
      .map((tentative) => ({ joueurId: tentative.joueurId, valeur: tentative.valeur }));

    const classement = classer(mesures, protocole.sens, protocole.erreurType);
    const sienne = classement.find((ligne) => ligne.joueurId === joueur.id);

    return {
      protocole,
      derniere: {
        valeur: derniere.valeur,
        journeeLibelle: derniere.journee.libelle,
        journeeDate: derniere.journee.date,
      },
      precedente:
        precedente === null
          ? null
          : { valeur: precedente.valeur, journeeLibelle: precedente.journee.libelle },
      progression:
        precedente === null
          ? null
          : lireProgression(
              precedente.valeur,
              derniere.valeur,
              protocole.sens,
              protocole.erreurType
            ),
      rang: sienne?.rang ?? null,
      total: sienne?.total ?? null,
      exAequo: sienne?.exAequo ?? false,
    };
  });

  const pointages = pointagesDuJoueur(base, joueur.id);
  // Le taux porte sur les séances : être retenu pour un match est une sélection,
  // pas une présence à l'entraînement. « Séances suivies » compte donc la même chose.
  const seances = pointages.filter((pointage) => pointage.type === "seance");
  const lignes = base.feuilles.filter((ligne) => ligne.joueurId === joueur.id);

  return {
    joueur,
    equipe,
    resultats,
    presence: {
      tauxSaison: tauxPresence(seances),
      tauxQuatreSemaines: tauxPresence(fenetreGlissante(seances, FIN_DE_PERIODE, 4)),
      serie: seriePresence(seances),
      seancesSuivies: seances.filter((pointage) => pointage.present).length,
      seancesConvoque: seances.length,
    },
    jeu: {
      minutes: tempsDeJeu(lignes),
      matchsJoues: lignes.filter((ligne) => ligne.minuteEntree !== null).length,
      buts: lignes.reduce((total, ligne) => total + ligne.buts, 0),
      passesD: lignes.reduce((total, ligne) => total + ligne.passesD, 0),
      cartonsJaunes: lignes.reduce((total, ligne) => total + ligne.cartonsJaunes, 0),
      cartonsRouges: lignes.filter((ligne) => ligne.cartonRouge).length,
    },
  };
}

// ---------------------------------------------------------------------------
// Écriture (règle « tous les champs modifiables »)
// ---------------------------------------------------------------------------

export type ChampsJoueurModifiables = {
  prenom: string;
  nom: string;
  dateNaissance: string;
  numero: number;
  piedFort: PiedFort;
  postes: Poste[];
  equipeId: string;
};

/**
 * Enregistre une fiche. La validation est faite ICI, côté serveur, et pas
 * seulement par les champs du formulaire : c'est le serveur qui décide, jamais
 * l'affichage (règle non négociable de CLAUDE.md). Une valeur refusée laisse
 * l'ancienne en place plutôt que d'abîmer la fiche.
 */
export async function modifierJoueur(
  joueurId: string,
  champs: ChampsJoueurModifiables
): Promise<void> {
  const base = donnees();
  const index = base.joueurs.findIndex((joueur) => joueur.id === joueurId);
  const existant = index === -1 ? undefined : base.joueurs[index];
  if (existant === undefined) throw new Error("joueur introuvable");

  const prenom = champs.prenom.trim();
  const nom = champs.nom.trim();
  // Une équipe inconnue rendrait le joueur orphelin, et sa propre fiche
  // introuvable : on garde la sienne.
  const equipeConnue = base.equipes.some((equipe) => equipe.id === champs.equipeId);
  const dateValide = /^\d{4}-\d{2}-\d{2}$/u.test(champs.dateNaissance);
  const numeroValide =
    Number.isInteger(champs.numero) && champs.numero >= 1 && champs.numero <= 99;

  base.joueurs[index] = {
    ...existant,
    prenom: prenom.length > 0 ? prenom.slice(0, 60) : existant.prenom,
    nom: nom.length > 0 ? nom.slice(0, 60) : existant.nom,
    dateNaissance: dateValide ? champs.dateNaissance : existant.dateNaissance,
    numero: numeroValide ? champs.numero : existant.numero,
    piedFort: champs.piedFort,
    postes: champs.postes.length > 0 ? champs.postes : existant.postes,
    equipeId: equipeConnue ? champs.equipeId : existant.equipeId,
  };
}
