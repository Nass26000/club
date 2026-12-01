/**
 * Le joueur FICTIF de la maquette « XI Évolution » (D78, D19).
 *
 * Écrit à la main plutôt que tiré au sort : une maquette doit montrer chaque
 * état au moins une fois (progrès, incertain, recul, point fort, axe de
 * travail). Les lectures de progression et les points forts ne sont PAS écrits
 * ici : ils sont calculés par les mêmes fonctions que la vraie page.
 *
 * Défis, quêtes, conseils et recommandations sont hors V1 (`docs/PRD.md` §5) :
 * ils n'existent qu'ici. Ils ne s'appuient ni sur la présence (D74), ni sur la
 * santé (M08), ni sur des capteurs (D3).
 */

import { lireProgression } from "@/lib/metier";
import type { ConseilMaquette, EspaceJoueur, TestSuivi } from "@/lib/evolution/types";
import { CATALOGUE_EXERCICES } from "@/textes/exercices";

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

/** Un exercice du VRAI catalogue, présenté comme une recommandation. */
function depuisCatalogue(id: string, testVise: string): ConseilMaquette {
  const exercice = CATALOGUE_EXERCICES.find((candidat) => candidat.id === id);
  if (exercice === undefined) throw new Error(`exercice inconnu : ${id}`);
  return {
    titre: exercice.titre,
    detail: exercice.objectif,
    testVise,
    categorie: exercice.categorie,
    dureeMin: exercice.dureeMin,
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
    maquette: {
      points: 2450,
      defiDuMoment: {
        titre: "Défi vitesse",
        detail: "Gagner 10 centièmes au sprint 30 m d'ici le prochain retest.",
        fait: 7,
        objectif: 10,
        points: 500,
        joursRestants: 6,
      },
      quetesSemaine: [
        {
          titre: "Lire le programme",
          detail: "Ouvrir le programme des entraînements de la semaine.",
          fait: 1,
          objectif: 1,
          points: 50,
        },
        {
          titre: "Préparer le retest",
          detail: "Lire les consignes des cinq tests de la prochaine journée.",
          fait: 3,
          objectif: 5,
          points: 100,
        },
        {
          titre: "Revoir ta courbe",
          detail: "Ouvrir ta progression au sprint 30 m.",
          fait: 0,
          objectif: 1,
          points: 20,
        },
      ],
      defisSpeciaux: [
        {
          titre: "Défi performance",
          detail: "Rester dans le premier tiers au T-test sur deux retests.",
          points: 1000,
          couleur: "incertain",
        },
        {
          titre: "Défi progression",
          detail: "Être en progrès sur trois tests à la même journée.",
          points: 750,
          couleur: "cyan",
        },
        {
          titre: "Défi collectif",
          detail: "Que la médiane de l'équipe progresse au sprint 30 m.",
          points: 500,
          couleur: "accent",
        },
      ],
      recompenses: [
        { titre: "Bonus technique", points: 5, obtenue: true },
        { titre: "Bonus physique", points: 5, obtenue: true },
        { titre: "Bonus régularité", points: 5, obtenue: false },
        { titre: "Badge progression", points: 3000, obtenue: false },
      ],
      conseils: [
        {
          titre: "Retrouve ta conduite de balle",
          detail: "Ton slalom a reculé : deux ateliers de conduite par semaine, 10 minutes.",
          testVise: "Slalom balle au pied",
          categorie: "technique",
          dureeMin: 10,
        },
        {
          titre: "Garde ton avance sur les appuis",
          detail: "Changements de direction courts : 3 séries de 6 minutes.",
          testVise: "Agilité T-test",
          categorie: "physique",
          dureeMin: 18,
        },
        {
          titre: "Stabilise tes 10 premiers mètres",
          detail: "Départs arrêtés, 6 fois 10 m, récupération complète.",
          testVise: "Sprint 10 m",
          categorie: "physique",
          dureeMin: 12,
        },
      ],
      focusTactique:
        "Entre les lignes : reçois orienté, côté demi-espace, pour enchaîner vers l'avant.",
      recommandations: [
        depuisCatalogue("tech-conduite-duel", "Slalom balle au pied"),
        depuisCatalogue("phy-vivacite-appuis", "Agilité T-test"),
        depuisCatalogue("phy-sprints-repetes", "Sprint 10 m"),
      ],
    },
  };
}
