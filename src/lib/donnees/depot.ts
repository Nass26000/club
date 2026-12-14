/**
 * Les données des deux exemples restés sous `/demo` (XI Évolution et XI Quête),
 * gardées en mémoire (D19 à D21). Le reste de la démo est la vraie application,
 * sur le club fictif de la base (D118, `outils/demo/preparer.mjs`).
 */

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

import { fabriquerDonneesDemo } from "./demo";
import { fabriquerEspaceDemo } from "./evolution";
import { fabriquerClassementDemo, fabriquerQueteDemo } from "./quete";
import { fabriquerSanteDemo } from "./sante";
import type { DonneesDemo } from "./types";

let memoire: DonneesDemo | null = null;

function donnees(): DonneesDemo {
  memoire ??= fabriquerDonneesDemo();
  return memoire;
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
