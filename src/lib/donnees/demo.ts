/**
 * Fabrique le jeu de données de DÉMONSTRATION (décision D19).
 *
 * Tout est fictif : le club, les joueurs, les séances, les matchs, les mesures.
 * Aucun joueur réel, aucune note globale, aucun score sur 100 — seulement des
 * mesures brutes, comme l'exige `CLAUDE.md`.
 *
 * Le tirage est reproductible : même graine, mêmes données à chaque démarrage.
 */

import {
  MOTIFS_ABSENCE,
  type Club,
  type Convocation,
  type DonneesDemo,
  type Equipe,
  type Evenement,
  type Joueur,
  type JourneeEval,
  type LigneFeuilleMatch,
  type MotifAbsence,
  type PiedFort,
  type Poste,
  type Protocole,
  type Tentative,
} from "./types";

/** Date de fin de la période simulée. Figée pour que la démo ne bouge pas. */
export const FIN_DE_PERIODE = "2026-11-23";
const SEMAINES_SIMULEES = 8;

// ---------------------------------------------------------------------------
// Tirage reproductible
// ---------------------------------------------------------------------------

function generateur(graine: number) {
  let etat = graine >>> 0;
  return function suivant(): number {
    etat = (etat + 0x6d2b79f5) >>> 0;
    let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Graine figée : semaine 0 du pilote. Même graine, mêmes données. */
const GRAINE = 20270303;

// Réinitialisé par `fabriquerDonneesDemo()` : sans cela, deux appels successifs
// fabriqueraient deux clubs différents, et `reinitialiser()` ne remettrait rien
// à neuf (contrairement à ce qu'annonce la décision D21).
let alea = generateur(GRAINE);

function entre(min: number, max: number): number {
  return min + alea() * (max - min);
}

function entier(min: number, max: number): number {
  return Math.floor(entre(min, max + 1));
}

function parmi<T>(liste: readonly T[]): T {
  const element = liste[Math.floor(alea() * liste.length)];
  if (element === undefined) throw new Error("liste vide");
  return element;
}

function chance(probabilite: number): boolean {
  return alea() < probabilite;
}

function arrondir(valeur: number, decimales: number): number {
  const facteur = 10 ** decimales;
  return Math.round(valeur * facteur) / facteur;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

function jour(decalageJours: number): string {
  const date = new Date(`${FIN_DE_PERIODE}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + decalageJours);
  return date.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Noms fictifs
// ---------------------------------------------------------------------------

const PRENOMS = [
  "Yacine",
  "Mehdi",
  "Riad",
  "Sofiane",
  "Amine",
  "Karim",
  "Bilal",
  "Nabil",
  "Walid",
  "Adel",
  "Hichem",
  "Toufik",
  "Rachid",
  "Islam",
  "Zinedine",
  "Ayoub",
  "Oussama",
  "Fares",
  "Lamine",
  "Samir",
  "Anis",
  "Redouane",
  "Younes",
  "Chakib",
  "Abdelkader",
  "Ilyes",
  "Mourad",
  "Hamza",
  "Khaled",
  "Nassim",
  "Sid Ali",
  "Brahim",
  "Tarek",
  "Yanis",
  "Zakaria",
  "Djamel",
  "Salim",
  "Omar",
  "Reda",
  "Kamel",
] as const;

const NOMS = [
  "Benali",
  "Haddad",
  "Belkacem",
  "Zerrouki",
  "Mansouri",
  "Boudjema",
  "Cherif",
  "Amrani",
  "Khelifi",
  "Slimani",
  "Bouzid",
  "Meziane",
  "Taleb",
  "Ferhat",
  "鬼", // remplacé plus bas, sécurité contre un copier-coller distrait
  "Hamdani",
  "Ouali",
  "Brahimi",
  "Larbi",
  "Saadi",
  "鬼",
  "Bensalem",
  "Djebbar",
  "Kaci",
  "Rahmani",
  "Mokrani",
  "Bouchenak",
  "Yahiaoui",
  "Attia",
  "Belhadj",
  "Guerbaa",
  "Nedjar",
  "Sahraoui",
  "Tounsi",
  "Zidane",
  "Allaoui",
  "Berkane",
  "Madani",
  "Rebbah",
  "Zeghdoud",
].filter((nom) => nom !== "鬼");

// ---------------------------------------------------------------------------
// Club et équipes
// ---------------------------------------------------------------------------

const CLUB: Club = {
  id: "club-demo",
  nom: "CLUB DÉMO",
  ville: "Ville fictive",
  pays: "France",
};

const EQUIPES: Equipe[] = [
  { id: "eq-seniors", clubId: CLUB.id, nom: "Seniors R3", categorie: "seniors_r3" },
  { id: "eq-reserve", clubId: CLUB.id, nom: "Réserve", categorie: "reserve" },
];

/** Combien de joueurs par poste dans une équipe de `taille` joueurs. */
function repartitionPostes(taille: number): Poste[] {
  const gardiens = taille >= 22 ? 3 : 2;
  const attaquants = taille >= 22 ? 5 : 4;
  const restant = taille - gardiens - attaquants;
  const defenseurs = Math.ceil(restant / 2);
  const milieux = restant - defenseurs;
  return [
    ...Array<Poste>(gardiens).fill("gardien"),
    ...Array<Poste>(defenseurs).fill("defenseur"),
    ...Array<Poste>(milieux).fill("milieu"),
    ...Array<Poste>(attaquants).fill("attaquant"),
  ];
}

const PIEDS_TIRAGE: PiedFort[] = [
  "droit",
  "droit",
  "droit",
  "droit",
  "droit",
  "droit",
  "gauche",
  "gauche",
  "les_deux",
];

function construireJoueurs(): Joueur[] {
  const joueurs: Joueur[] = [];
  const nomsUtilises = new Set<string>();

  for (const [index, equipe] of EQUIPES.entries()) {
    const taille = index === 0 ? 22 : 18;
    const postes = repartitionPostes(taille);

    for (let rang = 0; rang < taille; rang++) {
      let prenom = parmi(PRENOMS);
      let nom = parmi(NOMS);
      let essais = 0;
      while (nomsUtilises.has(`${prenom} ${nom}`) && essais < 50) {
        prenom = parmi(PRENOMS);
        nom = parmi(NOMS);
        essais++;
      }
      nomsUtilises.add(`${prenom} ${nom}`);

      const postePrincipal = postes[rang] ?? "milieu";
      const postesDuJoueur: Poste[] = [postePrincipal];
      // Un joueur sur cinq est polyvalent, sauf les gardiens.
      if (postePrincipal !== "gardien" && chance(0.2)) {
        const second = parmi(["defenseur", "milieu", "attaquant"] as const);
        if (second !== postePrincipal) postesDuJoueur.push(second);
      }

      joueurs.push({
        id: `j-${equipe.id}-${rang + 1}`,
        clubId: CLUB.id,
        equipeId: equipe.id,
        prenom,
        nom,
        dateNaissance: `${entier(1991, 2007)}-${String(entier(1, 12)).padStart(2, "0")}-${String(entier(1, 28)).padStart(2, "0")}`,
        postes: postesDuJoueur,
        piedFort: parmi(PIEDS_TIRAGE),
        numero: rang + 1,
      });
    }
  }
  return joueurs;
}

// ---------------------------------------------------------------------------
// Protocoles (EVAL-F02 : versionnés, erreur type explicite)
// ---------------------------------------------------------------------------

const PROTOCOLES: Protocole[] = [
  {
    id: "p-sprint-10",
    nom: "Sprint 10 m",
    version: 1,
    dimension: "Vitesse",
    unite: "s",
    sens: "plus_bas",
    erreurType: 0.03,
    decimales: 2,
    verrouille: true,
  },
  {
    id: "p-sprint-30",
    nom: "Sprint 30 m",
    version: 1,
    dimension: "Vitesse",
    unite: "s",
    sens: "plus_bas",
    erreurType: 0.05,
    decimales: 2,
    verrouille: true,
  },
  {
    id: "p-detente",
    nom: "Détente verticale",
    version: 1,
    dimension: "Puissance",
    unite: "cm",
    sens: "plus_haut",
    erreurType: 1.5,
    decimales: 1,
    verrouille: true,
  },
  {
    id: "p-t-test",
    nom: "Agilité T-test",
    version: 1,
    dimension: "Agilité",
    unite: "s",
    sens: "plus_bas",
    erreurType: 0.15,
    decimales: 2,
    verrouille: true,
  },
];

const JOURNEES: JourneeEval[] = [
  {
    id: "je-reference",
    clubId: CLUB.id,
    date: jour(-7 * SEMAINES_SIMULEES + 2),
    libelle: "Journée de référence",
    type: "reference",
    statut: "publiee",
  },
  {
    id: "je-retest",
    clubId: CLUB.id,
    date: jour(-5),
    libelle: "Retest 6 semaines",
    type: "retest",
    statut: "publiee",
  },
];

/**
 * Fourchettes demandées pour des seniors amateurs. Toute mesure produite y est
 * ramenée : une démonstration qui sortirait de ces bornes ne ressemblerait à rien.
 */
const BORNES: Record<string, [number, number]> = {
  "p-sprint-10": [1.7, 2.1],
  "p-sprint-30": [4.0, 4.7],
  "p-detente": [30, 55],
  "p-t-test": [9.5, 11.5],
};

/** Mesure attendue pour un joueur de niveau `niveau` (0 = faible, 1 = fort). */
function mesureAttendue(protocoleId: string, niveau: number): number {
  const bornes = BORNES[protocoleId];
  if (bornes === undefined) return 0;
  const [bas, haut] = bornes;
  // On garde une marge aux deux bouts pour que progrès et recul restent dans la
  // fourchette au lieu d'être écrasés contre elle.
  const marge = (haut - bas) * 0.12;
  const minUtile = bas + marge;
  const maxUtile = haut - marge;
  const sensMeilleur = protocoleId === "p-detente";
  return sensMeilleur
    ? minUtile + niveau * (maxUtile - minUtile)
    : maxUtile - niveau * (maxUtile - minUtile);
}

function ramenerDansLesBornes(protocoleId: string, valeur: number): number {
  const bornes = BORNES[protocoleId];
  if (bornes === undefined) return valeur;
  return Math.min(bornes[1], Math.max(bornes[0], valeur));
}

function construireTentatives(joueurs: Joueur[]): Tentative[] {
  const tentatives: Tentative[] = [];

  for (const joueur of joueurs) {
    // Quelques joueurs n'ont jamais été évalués : leur fiche dira « non évalué » (T07).
    if (chance(0.1)) continue;
    // D'autres n'ont que la journée de référence.
    const journeesDuJoueur = chance(0.12) ? JOURNEES.slice(0, 1) : JOURNEES;

    const niveau = Math.min(1, Math.max(0, entre(0.15, 0.95)));

    for (const protocole of PROTOCOLES) {
      const base = mesureAttendue(protocole.id, niveau);
      // Progrès pour la moitié, trop petit pour être sûr pour un tiers, recul sinon.
      const tirage = alea();
      const sensMeilleur = protocole.sens === "plus_haut" ? 1 : -1;
      const ecart =
        tirage < 0.5
          ? sensMeilleur * protocole.erreurType * entre(2.2, 5)
          : tirage < 0.85
            ? sensMeilleur * protocole.erreurType * entre(-1.5, 1.5)
            : -sensMeilleur * protocole.erreurType * entre(2.2, 4);

      for (const [index, journee] of journeesDuJoueur.entries()) {
        const bruit = (alea() - 0.5) * protocole.erreurType;
        let deplacement = index === 1 ? ecart : 0;
        // Si la progression sortait de la fourchette, on l'applique à l'envers :
        // mieux vaut un recul plausible qu'un paquet de joueurs collés à la borne.
        const bornes = BORNES[protocole.id];
        if (bornes !== undefined && deplacement !== 0) {
          const vise = base + deplacement + bruit;
          if (vise < bornes[0] || vise > bornes[1]) deplacement = -deplacement;
        }
        const valeur = base + deplacement + bruit;
        tentatives.push({
          id: `t-${journee.id}-${protocole.id}-${joueur.id}`,
          journeeId: journee.id,
          protocoleId: protocole.id,
          joueurId: joueur.id,
          valeur: arrondir(ramenerDansLesBornes(protocole.id, valeur), protocole.decimales),
          valide: true,
        });
      }
    }
  }
  return tentatives;
}

// ---------------------------------------------------------------------------
// Séances, matchs, présence, feuilles de match
// ---------------------------------------------------------------------------

const OBJECTIFS_SEANCE = [
  "Conservation et appui-soutien",
  "Pressing haut par zone",
  "Transitions offensives",
  "Jeu de tête défensif",
  "Fixation et débordement",
  "Sorties de balle sous pression",
  "Coups de pied arrêtés",
  "Duels et agressivité",
];

const ADVERSAIRES = [
  "ES Fictive",
  "AS Imaginaire",
  "FC Exemple",
  "US Modèle",
  "SC Témoin",
  "RC Essai",
];

function construireEvenements(): Evenement[] {
  const evenements: Evenement[] = [];

  for (const equipe of EQUIPES) {
    for (let semaine = SEMAINES_SIMULEES; semaine >= 1; semaine--) {
      const debutSemaine = -7 * semaine;
      // Deux séances par semaine : mardi et jeudi.
      for (const [rang, decalage] of [1, 3].entries()) {
        evenements.push({
          id: `ev-${equipe.id}-s${semaine}-${rang}`,
          equipeId: equipe.id,
          type: "seance",
          date: jour(debutSemaine + decalage),
          lieu: "Stade municipal (fictif)",
          objectif: parmi(OBJECTIFS_SEANCE),
          adversaire: null,
          scorePour: null,
          scoreContre: null,
        });
      }
      // Un match un samedi sur deux : six matchs par équipe.
      if (semaine % 2 === 0 || semaine === 1 || semaine === 7) {
        if (
          evenements.filter((e) => e.equipeId === equipe.id && e.type === "match").length < 6
        ) {
          const pour = entier(0, 4);
          const contre = entier(0, 3);
          evenements.push({
            id: `ev-${equipe.id}-m${semaine}`,
            equipeId: equipe.id,
            type: "match",
            date: jour(debutSemaine + 5),
            lieu: chance(0.5) ? "Stade municipal (fictif)" : "Extérieur",
            objectif: "Match de championnat",
            adversaire: parmi(ADVERSAIRES),
            scorePour: pour,
            scoreContre: contre,
          });
        }
      }
    }
  }
  return evenements.sort((a, b) => a.date.localeCompare(b.date));
}

function construirePresence(
  joueurs: Joueur[],
  evenements: Evenement[]
): { convocations: Convocation[]; feuilles: LigneFeuilleMatch[] } {
  const convocations: Convocation[] = [];
  const feuilles: LigneFeuilleMatch[] = [];

  // Chaque joueur a sa propre assiduité, et certains se blessent.
  const assiduite = new Map<string, number>();
  const blessure = new Map<string, { debut: number; fin: number }>();
  for (const joueur of joueurs) {
    assiduite.set(joueur.id, entre(0.55, 0.98));
    if (chance(0.25)) {
      // 22 événements par équipe : la fenêtre doit tomber dedans, sinon la
      // blessure n'existe que sur le papier et la règle XI-06 ne se voit pas.
      const debut = entier(0, 16);
      blessure.set(joueur.id, { debut, fin: debut + entier(3, 7) });
    }
  }

  const evenementsParEquipe = new Map<string, Evenement[]>();
  for (const evenement of evenements) {
    const liste = evenementsParEquipe.get(evenement.equipeId) ?? [];
    liste.push(evenement);
    evenementsParEquipe.set(evenement.equipeId, liste);
  }

  for (const equipe of EQUIPES) {
    const joueursEquipe = joueurs.filter((j) => j.equipeId === equipe.id);
    const liste = evenementsParEquipe.get(equipe.id) ?? [];

    for (const [rangEvenement, evenement] of liste.entries()) {
      const disponibles: Joueur[] = [];

      for (const joueur of joueursEquipe) {
        const blesse = blessure.get(joueur.id);
        const estBlesse =
          blesse !== undefined && rangEvenement >= blesse.debut && rangEvenement <= blesse.fin;
        const present = !estBlesse && chance(assiduite.get(joueur.id) ?? 0.8);

        let motif: MotifAbsence | null = null;
        if (!present) {
          motif = estBlesse ? "blesse" : parmi(MOTIFS_ABSENCE.filter((m) => m !== "blesse"));
        }

        convocations.push({
          evenementId: evenement.id,
          joueurId: joueur.id,
          reponse: present ? "oui" : chance(0.75) ? "non" : null,
          motif,
          present,
          retardMin: present && chance(0.08) ? entier(5, 20) : 0,
        });

        if (present) disponibles.push(joueur);
      }

      if (evenement.type !== "match") continue;

      // Composition : un gardien, puis dix joueurs de champ, puis cinq remplaçants.
      const gardiens = disponibles.filter((j) => j.postes.includes("gardien"));
      const champ = disponibles.filter((j) => !j.postes.includes("gardien"));
      const titulairesChamp = champ.slice(0, 10);
      const titulaires = [...gardiens.slice(0, 1), ...titulairesChamp];
      const remplacants = champ.slice(10, 15);
      const butsAMarquer = evenement.scorePour ?? 0;

      // Chaque entrant remplace quelqu'un : sans ça, on se retrouverait à treize
      // sur le terrain, ce qui rendrait la maquette inutilisable pour juger
      // l'écran de feuille de match.
      const nombreChangements = Math.min(entier(0, 3), remplacants.length, titulairesChamp.length);
      const sortants = new Map<string, number>();
      const entrants = new Map<string, number>();
      for (let changement = 0; changement < nombreChangements; changement++) {
        const sortant = titulairesChamp[changement];
        const entrant = remplacants[changement];
        if (sortant === undefined || entrant === undefined) continue;
        const minute = entier(55, 85);
        sortants.set(sortant.id, minute);
        entrants.set(entrant.id, minute);
      }

      for (const joueur of titulaires) {
        feuilles.push({
          evenementId: evenement.id,
          joueurId: joueur.id,
          titulaire: true,
          minuteEntree: 0,
          minuteSortie: sortants.get(joueur.id) ?? 90,
          buts: 0,
          passesD: 0,
          cartonsJaunes: chance(0.12) ? 1 : 0,
          cartonRouge: chance(0.015),
        });
      }
      for (const joueur of remplacants) {
        const entree = entrants.get(joueur.id) ?? null;
        feuilles.push({
          evenementId: evenement.id,
          joueurId: joueur.id,
          titulaire: false,
          minuteEntree: entree,
          minuteSortie: entree === null ? null : 90,
          buts: 0,
          passesD: 0,
          cartonsJaunes: entree !== null && chance(0.06) ? 1 : 0,
          cartonRouge: false,
        });
      }

      // On distribue les buts du match, en visant surtout les attaquants.
      const surLeTerrain = feuilles.filter(
        (ligne) => ligne.evenementId === evenement.id && ligne.minuteEntree !== null
      );
      for (let but = 0; but < butsAMarquer; but++) {
        const candidats = surLeTerrain.filter((ligne) => {
          const joueur = joueursEquipe.find((j) => j.id === ligne.joueurId);
          return joueur !== undefined && !joueur.postes.includes("gardien");
        });
        const buteur = candidats[Math.floor(alea() * candidats.length)];
        if (buteur !== undefined) buteur.buts += 1;
        const passeurs = candidats.filter((ligne) => ligne !== buteur);
        const passeur = passeurs[Math.floor(alea() * passeurs.length)];
        if (passeur !== undefined && chance(0.7)) passeur.passesD += 1;
      }
    }
  }

  return { convocations, feuilles };
}

// ---------------------------------------------------------------------------

export function fabriquerDonneesDemo(): DonneesDemo {
  alea = generateur(GRAINE);

  const joueurs = construireJoueurs();
  const evenements = construireEvenements();
  const { convocations, feuilles } = construirePresence(joueurs, evenements);

  return {
    club: CLUB,
    equipes: EQUIPES,
    joueurs,
    protocoles: PROTOCOLES,
    journees: JOURNEES,
    tentatives: construireTentatives(joueurs),
    evenements,
    convocations,
    feuilles,
  };
}
