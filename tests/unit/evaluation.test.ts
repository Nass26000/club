import { describe, expect, it } from "vitest";

import { carteEnTexte, lignesDeLaCarte } from "@/lib/evaluation/carte";
import type { ResultatJoueur } from "@/lib/evaluation/fiche";
import {
  construireRapport,
  mesureRetenue,
  trierRapport,
  type MesureHistorique,
} from "@/lib/evaluation/rapport";
import {
  groupesSeChevauchent,
  joueurDansLeGroupe,
  postesDuGroupe,
  type Atelier,
  type Groupe,
} from "@/lib/evaluation/types";

/**
 * Le centre d'évaluation, côté calcul. Trois choses sont testées ici parce que
 * se tromper dessus ne se voit pas : la tentative qui compte, le seuil de
 * progrès, et le fait qu'un rang sur un seul joueur n'existe pas.
 */

describe("quelle tentative compte", () => {
  it("retient la plus BASSE quand plus bas est meilleur", () => {
    expect(
      mesureRetenue(
        [
          { joueurId: "j", valeur: 4.5, valide: true },
          { joueurId: "j", valeur: 4.21, valide: true },
          { joueurId: "j", valeur: 4.38, valide: true },
        ],
        "plus_bas"
      )
    ).toBe(4.21);
  });

  it("retient la plus HAUTE quand plus haut est meilleur", () => {
    expect(
      mesureRetenue(
        [
          { joueurId: "j", valeur: 28, valide: true },
          { joueurId: "j", valeur: 30.7, valide: true },
        ],
        "plus_haut"
      )
    ).toBe(30.7);
  });

  it("ignore une tentative écartée, même si elle est la meilleure", () => {
    // Un chrono mal déclenché donne souvent le « meilleur » temps du jour.
    // S'il comptait, écarter une tentative n'aurait aucun effet.
    expect(
      mesureRetenue(
        [
          { joueurId: "j", valeur: 2.9, valide: false },
          { joueurId: "j", valeur: 4.21, valide: true },
        ],
        "plus_bas"
      )
    ).toBe(4.21);
  });

  it("rend null quand tout est écarté : non évalué, et c'est juste", () => {
    expect(
      mesureRetenue([{ joueurId: "j", valeur: 2.9, valide: false }], "plus_bas")
    ).toBeNull();
  });

  it("rend null quand il n'y a aucune tentative", () => {
    expect(mesureRetenue([], "plus_bas")).toBeNull();
  });
});

const SENIORS = "e-seniors";
const RESERVE = "e-reserve";

const JOUEURS = [
  { id: "j1", nom: "Abel Un", numero: 7, equipeId: SENIORS },
  { id: "j2", nom: "Boris Deux", numero: 9, equipeId: SENIORS },
  { id: "j3", nom: "Chloe Trois", numero: 4, equipeId: SENIORS },
];

const REGLAGE = {
  sens: "plus_bas" as const,
  erreurType: 0.05,
  journeeId: "s0",
  dateJournee: "2027-03-03",
  erreurTypeMesuree: true,
};

describe("le rapport d'une journée", () => {
  it("classe les mesurés et laisse les autres « non évalué »", () => {
    const lignes = construireRapport(
      JOUEURS,
      [
        { joueurId: "j1", valeur: 4.21, valide: true },
        { joueurId: "j2", valeur: 4.5, valide: true },
      ],
      [],
      REGLAGE
    );

    const parJoueur = new Map(lignes.map((ligne) => [ligne.joueurId, ligne]));
    expect(parJoueur.get("j1")?.rang).toBe(1);
    expect(parJoueur.get("j2")?.rang).toBe(2);
    expect(parJoueur.get("j3")?.valeur).toBeNull();
    expect(parJoueur.get("j3")?.rang).toBeNull();
    // L'effectif, c'est le nombre de MESURÉS, pas celui du groupe.
    expect(parJoueur.get("j1")?.effectif).toBe(2);
  });

  it("ne donne pas de rang quand un seul joueur est mesuré", () => {
    // « 1er sur 1 » n'est pas un classement, c'est une illusion de classement.
    const lignes = construireRapport(
      JOUEURS,
      [{ joueurId: "j1", valeur: 4.21, valide: true }],
      [],
      REGLAGE
    );
    expect(lignes.find((ligne) => ligne.joueurId === "j1")?.rang).toBeNull();
    expect(lignes.find((ligne) => ligne.joueurId === "j1")?.valeur).toBe(4.21);
  });

  it("met ex aequo deux mesures que la marge ne sépare pas", () => {
    const lignes = construireRapport(
      JOUEURS,
      [
        { joueurId: "j1", valeur: 4.21, valide: true },
        { joueurId: "j2", valeur: 4.24, valide: true },
      ],
      [],
      REGLAGE
    );
    expect(lignes.every((ligne) => ligne.valeur === null || ligne.exAequo)).toBe(true);
    expect(lignes.filter((ligne) => ligne.rang === 1)).toHaveLength(2);
  });

  it("déclare un progrès seulement au-delà de deux erreurs types", () => {
    const avant: MesureHistorique[] = [
      { joueurId: "j1", valeur: 4.5, journeeId: "essai", date: "2027-02-24" },
      { joueurId: "j2", valeur: 4.5, journeeId: "essai", date: "2027-02-24" },
    ];
    const lignes = construireRapport(
      JOUEURS,
      [
        // 0,29 s de mieux : bien au-delà de 2 × 0,05.
        { joueurId: "j1", valeur: 4.21, valide: true },
        // 0,04 s de mieux : dans le bruit.
        { joueurId: "j2", valeur: 4.46, valide: true },
      ],
      avant,
      REGLAGE
    );

    const parJoueur = new Map(lignes.map((ligne) => [ligne.joueurId, ligne]));
    expect(parJoueur.get("j1")?.progression).toBe("progres");
    expect(parJoueur.get("j2")?.progression).toBe("incertain");
    expect(parJoueur.get("j1")?.dateComparaison).toBe("2027-02-24");
  });

  it("n'annonce AUCUNE progression tant que l'erreur type est estimée", () => {
    // Un « progrès » calculé sur une erreur type devinée serait une affirmation
    // sans mesure derrière : EVAL-F06 l'interdit.
    const lignes = construireRapport(
      JOUEURS,
      [{ joueurId: "j1", valeur: 4.21, valide: true }],
      [{ joueurId: "j1", valeur: 4.9, journeeId: "essai", date: "2027-02-24" }],
      { ...REGLAGE, erreurTypeMesuree: false }
    );
    expect(lignes.find((ligne) => ligne.joueurId === "j1")?.progression).toBeNull();
    // L'écart reste visible : c'est un fait, pas une conclusion.
    expect(lignes.find((ligne) => ligne.joueurId === "j1")?.ecart).toBeCloseTo(-0.69, 5);
  });

  it("ne compare pas une première mesure, et ce n'est pas un manque", () => {
    const lignes = construireRapport(
      JOUEURS,
      [{ joueurId: "j1", valeur: 4.21, valide: true }],
      [],
      REGLAGE
    );
    const ligne = lignes.find((autre) => autre.joueurId === "j1");
    expect(ligne?.progression).toBeNull();
    expect(ligne?.dateComparaison).toBeNull();
  });

  it("compare à la journée la plus proche dans le PASSÉ, jamais à une future", () => {
    const historique: MesureHistorique[] = [
      { joueurId: "j1", valeur: 4.9, journeeId: "vieux", date: "2026-09-01" },
      { joueurId: "j1", valeur: 4.5, journeeId: "essai", date: "2027-02-24" },
      // Une journée postérieure ne doit jamais servir de référence.
      { joueurId: "j1", valeur: 4.0, journeeId: "futur", date: "2027-06-01" },
    ];
    const lignes = construireRapport(
      JOUEURS,
      [{ joueurId: "j1", valeur: 4.21, valide: true }],
      historique,
      REGLAGE
    );
    expect(lignes.find((ligne) => ligne.joueurId === "j1")?.dateComparaison).toBe("2027-02-24");
  });

  it("classe DANS l'équipe, jamais à travers les équipes (XI-01)", () => {
    // L'atelier traverse les équipes — EVAL-F01 le découpe par poste sur tout
    // le club — mais le rang est « dans son équipe ». Sans cette séparation, un
    // joueur de la réserve se retrouve classé parmi les seniors, et l'effectif
    // annoncé mélange les deux. `rang_du_joueur()` dans la base fait pareil.
    const lignes = construireRapport(
      [
        ...JOUEURS,
        { id: "r1", nom: "Denis Reserve", numero: 11, equipeId: RESERVE },
        { id: "r2", nom: "Eva Reserve", numero: 12, equipeId: RESERVE },
      ],
      [
        { joueurId: "j1", valeur: 4.21, valide: true },
        { joueurId: "j2", valeur: 4.5, valide: true },
        { joueurId: "j3", valeur: 4.9, valide: true },
        { joueurId: "r1", valeur: 4.3, valide: true },
        { joueurId: "r2", valeur: 4.7, valide: true },
      ],
      [],
      REGLAGE
    );

    const parJoueur = new Map(lignes.map((ligne) => [ligne.joueurId, ligne]));
    // Trois seniors mesurés, deux réservistes : deux classements séparés.
    expect(parJoueur.get("j1")?.rang).toBe(1);
    expect(parJoueur.get("j1")?.effectif).toBe(3);
    expect(parJoueur.get("r1")?.rang).toBe(1);
    expect(parJoueur.get("r1")?.effectif).toBe(2);
    // Le réserviste à 4,30 s ne devance pas le senior à 4,50 s : ils ne sont
    // pas dans le même classement du tout.
    expect(parJoueur.get("j2")?.rang).toBe(2);
  });

  it("ne classe pas un joueur sans équipe : on ne sait pas parmi qui", () => {
    const lignes = construireRapport(
      [{ id: "x", nom: "Sans Equipe", numero: null, equipeId: null }],
      [{ joueurId: "x", valeur: 4.21, valide: true }],
      [],
      REGLAGE
    );
    const ligne = lignes[0];
    expect(ligne?.valeur).toBe(4.21);
    expect(ligne?.rang).toBeNull();
  });

  it("affiche les mesurés avant les non évalués", () => {
    const lignes = trierRapport(
      construireRapport(
        JOUEURS,
        [
          { joueurId: "j2", valeur: 4.5, valide: true },
          { joueurId: "j1", valeur: 4.21, valide: true },
        ],
        [],
        REGLAGE
      )
    );
    expect(lignes.map((ligne) => ligne.joueurId)).toEqual(["j1", "j2", "j3"]);
  });
});

describe("les groupes d'ateliers", () => {
  it("découpe l'effectif par poste, comme EVAL-F01 le demande", () => {
    expect(postesDuGroupe("gardiens_defenseurs")).toEqual(["gardien", "defenseur"]);
    expect(joueurDansLeGroupe(["gardien"], "gardiens_defenseurs")).toBe(true);
    expect(joueurDansLeGroupe(["milieu"], "gardiens_defenseurs")).toBe(false);
    expect(joueurDansLeGroupe(["milieu", "attaquant"], "attaquants")).toBe(true);
  });

  it("met un joueur sans poste dans « tout l'effectif » et nulle part ailleurs", () => {
    // On ne le devine pas milieu parce qu'il n'a rien coché.
    expect(joueurDansLeGroupe([], "tous")).toBe(true);
    expect(joueurDansLeGroupe([], "milieux")).toBe(false);
  });

  it("refuse un atelier qui chevaucherait un autre sur le même test", () => {
    // Le même joueur mesuré deux fois sur le même test, et son rang ne veut
    // plus rien dire : XI-01 trouverait deux valeurs sans savoir laquelle vaut.
    expect(groupesSeChevauchent(["milieux"], "tous")).toBe(true);
    expect(groupesSeChevauchent(["tous"], "milieux")).toBe(true);
    expect(groupesSeChevauchent(["milieux"], "milieux")).toBe(true);
    expect(groupesSeChevauchent(["milieux"], "attaquants")).toBe(false);
    expect(groupesSeChevauchent([], "tous")).toBe(false);
  });

  it("accepte les trois groupes d'EVAL-F01 côte à côte", () => {
    const poses: Groupe[] = [];
    for (const groupe of ["gardiens_defenseurs", "milieux", "attaquants"] as Groupe[]) {
      expect(groupesSeChevauchent(poses, groupe)).toBe(false);
      poses.push(groupe);
    }
  });
});

function atelierFictif(nom: string, version: number, mesuree: boolean): Atelier {
  return {
    id: `a-${nom}-${version}`,
    clubId: "c",
    journeeId: "s0",
    protocoleId: `p-${nom}-${version}`,
    protocoleNom: nom,
    protocoleVersion: version,
    dimension: "vitesse",
    unite: "s",
    sens: "plus_bas",
    methode: "video",
    decimales: 2,
    erreurType: 0.05,
    erreurTypeMesuree: mesuree,
    nbTentatives: 3,
    evaluateurId: null,
    evaluateurNom: null,
    groupe: "tous",
    aMoi: false,
  };
}

function resultatFictif(
  nom: string,
  version: number,
  valeur: number,
  date: string,
  mesuree = true
): ResultatJoueur {
  return {
    atelier: atelierFictif(nom, version, mesuree),
    journee: {
      id: `j-${date}`,
      clubId: "c",
      libelle: date,
      date,
      lieu: null,
      conditions: null,
      type: "retest",
      statut: "publiee",
      publieeLe: `${date}T18:00:00Z`,
    },
    valeur,
    rang: null,
    progression: null,
    ecart: null,
    dateComparaison: null,
    tentativesEcartees: 0,
  };
}

describe("la carte du joueur (XI-02)", () => {
  it("garde la mesure la plus récente de chaque test", () => {
    const lignes = lignesDeLaCarte([
      resultatFictif("Sprint 30 m", 1, 4.5, "2027-02-24"),
      resultatFictif("Sprint 30 m", 1, 4.21, "2027-03-03"),
    ]);
    expect(lignes).toHaveLength(1);
    expect(lignes[0]?.mesure).toContain("4,21");
  });

  it("ne fond jamais deux versions d'un test en une seule ligne", () => {
    // Deux versions ne se comparent pas (EVAL-F02) : elles ne se fondent pas
    // non plus, sinon la carte affirmerait une continuité qui n'existe pas.
    const lignes = lignesDeLaCarte([
      resultatFictif("Sprint 30 m", 1, 4.5, "2027-02-24"),
      resultatFictif("Sprint 30 m", 2, 4.21, "2027-03-03"),
    ]);
    expect(lignes).toHaveLength(2);
  });

  it("porte toujours la marge d'erreur, jamais une note", () => {
    const lignes = lignesDeLaCarte([resultatFictif("Sprint 30 m", 1, 4.21, "2027-03-03")]);
    expect(lignes[0]?.mesure).toBe("4,21 s ± 0,05 s");

    const texte = carteEnTexte("Abel Un", lignes);
    expect(texte).toContain("4,21 s ± 0,05 s");

    // On regarde les LIGNES DE MESURE : la phrase de bas de carte dit
    // elle-même « aucune note, aucun score », et c'est très bien ainsi.
    const mesures = texte.split("\n").filter((ligne) => ligne.startsWith("·"));
    expect(mesures).toHaveLength(1);
    expect(mesures.join(" ")).not.toMatch(/\/100|\bnote\b|\bscore\b|\bpoints?\b/iu);
  });

  it("dit quand la marge vient d'une estimation", () => {
    const lignes = lignesDeLaCarte([
      resultatFictif("Sprint 30 m", 1, 4.21, "2027-03-03", false),
    ]);
    expect(lignes[0]?.margeEstimee).toBe(true);
    expect(carteEnTexte("Abel Un", lignes)).toContain("estimée");
  });

  it("écarte une mesure introuvable (toutes les tentatives écartées)", () => {
    const resultat = resultatFictif("Sprint 30 m", 1, Number.NaN, "2027-03-03");
    expect(lignesDeLaCarte([resultat])).toEqual([]);
  });

  it("dit « non évalué » plutôt que de rendre une carte vide", () => {
    expect(carteEnTexte("Abel Un", [])).toContain("Non évalué");
  });
});
