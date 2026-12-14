/**
 * Le joueur FICTIF de la maquette « XI Évolution » (D78, D19).
 *
 * Écrit à la main plutôt que tiré au sort : une maquette doit montrer chaque
 * état au moins une fois (progrès, incertain, recul, point fort, axe de
 * travail). Les lectures de progression et les points forts ne sont PAS écrits
 * ici : ils sont calculés par les mêmes fonctions que la vraie page.
 *
 * Les mêmes onglets que la vraie page, rien de plus (D118) : défis et conseils,
 * hors V1, n'y sont plus.
 */

import { lireProgression } from "@/lib/metier";
import type { EspaceJoueur, TestSuivi } from "@/lib/evolution/types";

import { FIN_DE_PERIODE } from "./demo";

const JOURNEES = [
  { date: "2026-09-07", libelle: "Journée de référence" },
  { date: "2026-09-28", libelle: "Retest 3 semaines" },
  { date: "2026-10-19", libelle: "Retest 6 semaines" },
  { date: "2026-11-02", libelle: "Retest 8 semaines" },
  { date: "2026-11-16", libelle: "Retest 10 semaines" },
] as const;

type Gabarit = Omit<TestSuivi, "mesures" | "progression" | "ecart"> & { valeurs: number[] };

const GABARITS: Gabarit[] = [
  {
    cle: "demo-sprint-30",
    nom: "Sprint 30 m",
    dimension: "Vitesse",
    version: 1,
    unite: "s",
    sens: "plus_bas",
    erreurType: 0.05,
    erreurTypeMesuree: true,
    decimales: 2,
    valeurs: [4.42, 4.38, 4.33, 4.3, 4.18],
    rang: { rang: 3, effectif: 24, exAequo: false },
  },
  {
    cle: "demo-sprint-10",
    nom: "Sprint 10 m",
    dimension: "Vitesse",
    version: 1,
    unite: "s",
    sens: "plus_bas",
    erreurType: 0.03,
    erreurTypeMesuree: true,
    decimales: 2,
    valeurs: [1.88, 1.86, 1.84, 1.83, 1.82],
    rang: { rang: 9, effectif: 24, exAequo: true },
  },
  {
    cle: "demo-detente",
    nom: "Détente verticale",
    dimension: "Puissance",
    version: 1,
    unite: "cm",
    sens: "plus_haut",
    erreurType: 1.5,
    erreurTypeMesuree: true,
    decimales: 1,
    valeurs: [38.5, 39, 40.5, 41, 44.5],
    rang: { rang: 6, effectif: 24, exAequo: false },
  },
  {
    cle: "demo-t-test",
    nom: "Agilité T-test",
    dimension: "Agilité",
    version: 1,
    unite: "s",
    sens: "plus_bas",
    erreurType: 0.15,
    erreurTypeMesuree: true,
    decimales: 2,
    valeurs: [10.4, 10.25, 10.1, 10.05, 9.7],
    rang: { rang: 2, effectif: 24, exAequo: false },
  },
  {
    cle: "demo-slalom",
    nom: "Slalom balle au pied",
    dimension: "Technique",
    version: 1,
    unite: "s",
    sens: "plus_bas",
    erreurType: 0.2,
    erreurTypeMesuree: true,
    decimales: 1,
    valeurs: [12.4, 12.3, 12.2, 12.7],
    rang: { rang: 19, effectif: 24, exAequo: false },
  },
];

function enTest(gabarit: Gabarit): TestSuivi {
  const { valeurs, ...reste } = gabarit;
  // Le slalom n'a que quatre mesures : il manquait la journée du 2 novembre.
  const journees =
    valeurs.length === JOURNEES.length ? JOURNEES : JOURNEES.filter((_, index) => index !== 3);
  const mesures = valeurs.map((valeur, index) => ({
    date: journees[index]?.date ?? FIN_DE_PERIODE,
    libelle: journees[index]?.libelle ?? "",
    valeur,
  }));
  const derniere = mesures.at(-1);
  const avant = mesures.at(-2);
  return {
    ...reste,
    mesures,
    progression:
      derniere === undefined || avant === undefined
        ? null
        : lireProgression(avant.valeur, derniere.valeur, reste.sens, reste.erreurType),
    ecart: derniere === undefined || avant === undefined ? null : derniere.valeur - avant.valeur,
  };
}

function jourApres(jours: number): string {
  const date = new Date(`${FIN_DE_PERIODE}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + jours);
  return date.toISOString().slice(0, 10);
}

export function fabriquerEspaceDemo(): EspaceJoueur {
  return {
    identite: {
      prenom: "Amine",
      nom: "Kaci",
      numero: 10,
      postes: ["milieu", "attaquant"],
      piedFort: "droit",
      nationalite: "FR",
      photo: null,
      equipes: ["Seniors R3"],
    },
    tests: GABARITS.map(enTest),
    aVenir: [
      {
        id: "demo-rdv-1",
        type: "seance",
        date: jourApres(2),
        heure: "19:00",
        lieu: "Stade municipal, terrain B",
        objectif: "Transitions offensives",
        adversaire: null,
        domicile: null,
        equipeNom: "Seniors R3",
      },
      {
        id: "demo-rdv-2",
        type: "seance",
        date: jourApres(4),
        heure: "19:00",
        lieu: "Stade municipal, terrain B",
        objectif: "Vitesse et appuis",
        adversaire: null,
        domicile: null,
        equipeNom: "Seniors R3",
      },
      {
        id: "demo-rdv-3",
        type: "match",
        date: jourApres(6),
        heure: "15:00",
        lieu: "Stade municipal",
        objectif: null,
        adversaire: "FC Exemple",
        domicile: true,
        equipeNom: "Seniors R3",
      },
      {
        id: "demo-rdv-4",
        type: "seance",
        date: jourApres(9),
        heure: "19:00",
        lieu: "Stade municipal, terrain B",
        objectif: "Pressing haut par zone",
        adversaire: null,
        domicile: null,
        equipeNom: "Seniors R3",
      },
    ],
    stats: {
      matchsJoues: 11,
      matchsTitulaire: 9,
      minutes: 842,
      buts: 4,
      passesD: 6,
      cartonsJaunes: 2,
      cartonsRouges: 0,
    },
    ficheHref: null,
  };
}
