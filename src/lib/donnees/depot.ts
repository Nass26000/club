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
  lireProgression,
  tempsDeJeu,
  type LectureProgression,
} from "@/lib/metier";

import type { EspaceJoueur } from "@/lib/evolution/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import type { DonneesClassement } from "@/lib/quete/depot";
import type { DonneesQuete, JourneeQuete, ResultatsTests } from "@/lib/quete/types";
import {
  type AccesSante,
  type DonneesSante,
  type PasSante,
  type PoidsSante,
  QUOTA_ESTIMATIONS,
  type RepasSante,
} from "@/lib/sante/types";

import { FIN_DE_PERIODE, fabriquerDonneesDemo } from "./demo";
import { fabriquerEspaceDemo } from "./evolution";
import { fabriquerClassementDemo, fabriquerQueteDemo } from "./quete";
import { fabriquerSanteDemo } from "./sante";
import type { DonneesDemo, Equipe, Joueur, PiedFort, Poste, Protocole } from "./types";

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

// ------------------------------------------------------------------ XI Quête (D79)

let queteDemo: DonneesQuete | null = null;

function quete(): DonneesQuete {
  queteDemo ??= fabriquerQueteDemo(aujourdhuiAParis());
  return queteDemo;
}

/** La quête du joueur fictif, en mémoire : ce qu'on y valide disparaît au redémarrage (D21). */
export async function lireQueteDemo(): Promise<DonneesQuete> {
  const actuelle = quete();
  return actuelle.profil === null
    ? actuelle
    : { ...actuelle, profil: { ...actuelle.profil, visibleClassement: visibleDemo } };
}

export async function creerProfilQueteDemo(palierDepart: number): Promise<void> {
  const actuelle = quete();
  if (actuelle.profil !== null) return;
  queteDemo = { ...actuelle, profil: { palierDepart, commenceLe: aujourdhuiAParis() } };
}

export async function ajouterTestQueteDemo(id: string, resultats: ResultatsTests): Promise<void> {
  const actuelle = quete();
  if (actuelle.tests.some((test) => test.id === id)) return;
  queteDemo = { ...actuelle, tests: [...actuelle.tests, { id, jour: aujourdhuiAParis(), resultats }] };
}

/** Une journée par jour : la nouvelle remplace celle du même jour. */
export async function enregistrerJourneeQueteDemo(journee: JourneeQuete): Promise<void> {
  const actuelle = quete();
  const autres = actuelle.journees.filter((existante) => existante.jour !== journee.jour);
  queteDemo = {
    ...actuelle,
    journees: [...autres, journee].sort((a, b) => a.jour.localeCompare(b.jour)),
  };
}

export async function supprimerJourneeQueteDemo(id: string): Promise<void> {
  const actuelle = quete();
  queteDemo = { ...actuelle, journees: actuelle.journees.filter((journee) => journee.id !== id) };
}

export async function effacerQueteDemo(): Promise<void> {
  queteDemo = { profil: null, journees: [], tests: [] };
  visibleDemo = false;
}

/** Le joueur fictif apparaît-il nommé dans le classement ? Non au départ, comme un vrai. */
let visibleDemo = false;

export async function changerVisibiliteDemo(visible: boolean): Promise<void> {
  visibleDemo = visible;
}

/** Le classement de la maquette : l'équipe Seniors R3 fictive, ou tout le club. */
export async function lireClassementDemo(equipeDemandee: string | undefined): Promise<DonneesClassement> {
  const base = donnees();
  const equipes = base.equipes.map((equipe) => ({ id: equipe.id, nom: equipe.nom }));
  const sienne = equipes[0]?.id ?? "";
  const equipe =
    equipeDemandee === "club" ? null : equipes.some((choix) => choix.id === equipeDemandee) ? (equipeDemandee ?? null) : sienne;
  const lignes = fabriquerClassementDemo(
    aujourdhuiAParis(),
    base.joueurs,
    { donnees: quete(), visible: visibleDemo, equipeId: sienne },
    equipe
  );
  return { equipes, equipe, lignes, photos: new Map() };
}

/** L'espace « XI Évolution » du joueur fictif (D78). */
export async function lireEspaceJoueurDemo(): Promise<EspaceJoueur> {
  return fabriquerEspaceDemo();
}

// ---------------------------------------------------------------------------
// Lectures simples
// ---------------------------------------------------------------------------

export async function listerEquipes(): Promise<Equipe[]> {
  return donnees().equipes;
}

// ---------------------------------------------------------------------------
// Liste de l'effectif (E06)
// ---------------------------------------------------------------------------

export type ResumeJoueur = {
  joueur: Joueur;
  equipeNom: string;
  /** Faux tant qu'aucun test n'est validé : la fiche dira « non évalué » (T07). */
  evalue: boolean;
  matchsJoues: number;
};

export type FiltresEffectif = {
  equipeId?: string | undefined;
  poste?: Poste | undefined;
  recherche?: string | undefined;
};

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
      return {
        joueur,
        equipeNom: equipes.get(joueur.equipeId)?.nom ?? "",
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

  const lignes = base.feuilles.filter((ligne) => ligne.joueurId === joueur.id);

  return {
    joueur,
    equipe,
    resultats,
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

// ------------------------------------------------------------------ Santé (D83)

let santeDemo: DonneesSante | null = null;
const REPAS_DEMO_MAX = 60;

function sante(): DonneesSante {
  santeDemo ??= fabriquerSanteDemo(aujourdhuiAParis());
  return santeDemo;
}

/** Le suivi santé du joueur fictif, en mémoire : ce qu'on y ajoute disparaît au redémarrage (D21). */
export async function lireSanteDemo(): Promise<DonneesSante> {
  return sante();
}

export async function activerSanteDemo(tailleCm: number | null): Promise<void> {
  const actuelle = sante();
  if (actuelle.profil !== null) return;
  santeDemo = { ...actuelle, profil: { tailleCm, activeLe: aujourdhuiAParis(), photoIaLe: null } };
}

export async function changerTailleDemo(tailleCm: number | null): Promise<void> {
  const actuelle = sante();
  if (actuelle.profil === null) return;
  santeDemo = { ...actuelle, profil: { ...actuelle.profil, tailleCm } };
}

export async function ajouterRepasDemo(repas: Omit<RepasSante, "creeLe">): Promise<void> {
  const actuelle = sante();
  if (actuelle.repas.some((existant) => existant.id === repas.id)) return;
  // Maquette partagée entre visiteurs : la mémoire ne grossit pas sans fin.
  const repasGardes = [...actuelle.repas, { ...repas, creeLe: new Date().toISOString() }].slice(-REPAS_DEMO_MAX);
  santeDemo = { ...actuelle, repas: repasGardes };
}

export async function supprimerRepasDemo(id: string): Promise<void> {
  const actuelle = sante();
  santeDemo = { ...actuelle, repas: actuelle.repas.filter((repas) => repas.id !== id) };
}

export async function enregistrerPoidsDemo(poids: PoidsSante): Promise<void> {
  const actuelle = sante();
  santeDemo = { ...actuelle, poids: [...actuelle.poids.filter((p) => p.jour !== poids.jour), poids] };
}

export async function enregistrerPasDemo(pas: PasSante): Promise<void> {
  const actuelle = sante();
  santeDemo = { ...actuelle, pas: [...actuelle.pas.filter((p) => p.jour !== pas.jour), pas] };
}

/** Le joueur fictif a plus de 15 ans : l'onglet lui est ouvert (D84). */
export async function accesSanteDemo(): Promise<AccesSante> {
  return "ouvert";
}

export async function accordPhotoDemo(accepte: boolean): Promise<void> {
  const actuelle = sante();
  if (actuelle.profil === null) return;
  santeDemo = {
    ...actuelle,
    profil: { ...actuelle.profil, photoIaLe: accepte ? new Date().toISOString() : null },
  };
}

/**
 * Le plafond d'estimations de la maquette : 8 par jour POUR TOUTE LA MAQUETTE
 * (un seul joueur fictif, ouvert sans connexion). Il borne le coût si la
 * maquette est ouverte par n'importe qui.
 */
let estimationsDemo = { jour: "", nombre: 0 };

export async function reserverEstimationDemo(): Promise<boolean> {
  const jour = aujourdhuiAParis();
  if (estimationsDemo.jour !== jour) estimationsDemo = { jour, nombre: 0 };
  if (sante().profil?.photoIaLe == null || estimationsDemo.nombre >= QUOTA_ESTIMATIONS) return false;
  estimationsDemo = { jour, nombre: estimationsDemo.nombre + 1 };
  return true;
}

export async function effacerSanteDemo(): Promise<void> {
  santeDemo = { profil: null, repas: [], poids: [], pas: [] };
}
