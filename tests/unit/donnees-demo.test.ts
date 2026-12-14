import { describe, expect, it } from "vitest";

import { ageEnAnnees } from "@/lib/affichage";
import { FIN_DE_PERIODE, fabriquerDonneesDemo } from "@/lib/donnees/demo";

/**
 * Le jeu de démonstration doit respecter la commande : 22 + 18 joueurs, des
 * adultes, des mesures plausibles pour des seniors amateurs, et aucune note
 * globale nulle part.
 */
const donnees = fabriquerDonneesDemo();

describe("effectif de démonstration", () => {
  it("compte 22 seniors R3 et 18 joueurs en réserve", () => {
    const seniors = donnees.joueurs.filter((joueur) => joueur.equipeId === "eq-seniors");
    const reserve = donnees.joueurs.filter((joueur) => joueur.equipeId === "eq-reserve");
    expect(seniors).toHaveLength(22);
    expect(reserve).toHaveLength(18);
  });

  it("ne contient que des adultes à la date de la démonstration", () => {
    for (const joueur of donnees.joueurs) {
      const age = ageEnAnnees(joueur.dateNaissance, FIN_DE_PERIODE);
      expect(age, `${joueur.prenom} ${joueur.nom}`).toBeGreaterThanOrEqual(18);
      expect(age).toBeLessThan(45);
    }
  });

  it("fabrique exactement les mêmes données à chaque appel", () => {
    // La décision D21 promet qu'un redémarrage remet la démonstration à neuf,
    // pas qu'il invente un autre club.
    const premier = fabriquerDonneesDemo();
    const second = fabriquerDonneesDemo();
    expect(JSON.stringify(second.joueurs)).toBe(JSON.stringify(premier.joueurs));
    expect(JSON.stringify(second.tentatives)).toBe(JSON.stringify(premier.tentatives));
    expect(JSON.stringify(second.feuilles)).toBe(JSON.stringify(premier.feuilles));
  });

  it("donne un numéro unique dans chaque équipe", () => {
    for (const equipe of donnees.equipes) {
      const numeros = donnees.joueurs
        .filter((joueur) => joueur.equipeId === equipe.id)
        .map((joueur) => joueur.numero);
      expect(new Set(numeros).size).toBe(numeros.length);
    }
  });

  it("donne au moins un poste à chaque joueur", () => {
    for (const joueur of donnees.joueurs) {
      expect(joueur.postes.length).toBeGreaterThan(0);
    }
  });

  it("laisse quelques joueurs sans aucun test : « non évalué » doit exister", () => {
    const sansTest = donnees.joueurs.filter(
      (joueur) => !donnees.tentatives.some((tentative) => tentative.joueurId === joueur.id)
    );
    expect(sansTest.length).toBeGreaterThan(0);
  });
});

describe("mesures de démonstration", () => {
  // Exactement les fourchettes demandées pour des seniors amateurs.
  const bornes: Record<string, [number, number]> = {
    "p-sprint-10": [1.7, 2.1],
    "p-sprint-30": [4.0, 4.7],
    "p-detente": [30, 55],
    "p-t-test": [9.5, 11.5],
  };

  it("reste dans les ordres de grandeur de seniors amateurs", () => {
    for (const tentative of donnees.tentatives) {
      const borne = bornes[tentative.protocoleId];
      expect(borne, `protocole inconnu : ${tentative.protocoleId}`).toBeDefined();
      if (borne === undefined) continue;
      expect(tentative.valeur).toBeGreaterThanOrEqual(borne[0]);
      expect(tentative.valeur).toBeLessThanOrEqual(borne[1]);
    }
  });

  it("donne une erreur type à chaque protocole : sans elle, pas de rang ni de progrès", () => {
    for (const protocole of donnees.protocoles) {
      expect(protocole.erreurType).toBeGreaterThan(0);
    }
  });
});

describe("activité de démonstration", () => {
  it("simule des séances et six matchs par équipe", () => {
    for (const equipe of donnees.equipes) {
      const seances = donnees.evenements.filter(
        (evenement) => evenement.equipeId === equipe.id && evenement.type === "seance"
      );
      const matchs = donnees.evenements.filter(
        (evenement) => evenement.equipeId === equipe.id && evenement.type === "match"
      );
      expect(seances).toHaveLength(16);
      expect(matchs).toHaveLength(6);
    }
  });





  it("ne fait jamais sortir un joueur avant son entrée", () => {
    for (const ligne of donnees.feuilles) {
      if (ligne.minuteEntree === null || ligne.minuteSortie === null) continue;
      expect(ligne.minuteSortie).toBeGreaterThanOrEqual(ligne.minuteEntree);
    }
  });

  it("ne met jamais plus de onze joueurs sur le terrain en même temps", () => {
    const matchs = donnees.evenements.filter((evenement) => evenement.type === "match");
    for (const match of matchs) {
      const lignes = donnees.feuilles.filter((ligne) => ligne.evenementId === match.id);
      for (let minute = 0; minute <= 90; minute++) {
        const surLeTerrain = lignes.filter(
          (ligne) =>
            ligne.minuteEntree !== null &&
            ligne.minuteEntree <= minute &&
            (ligne.minuteSortie ?? 90) > minute
        ).length;
        expect(surLeTerrain, `${match.id} à la ${minute}e minute`).toBeLessThanOrEqual(11);
      }
    }
  });

  it("fait entrer un remplaçant seulement si quelqu'un sort", () => {
    const matchs = donnees.evenements.filter((evenement) => evenement.type === "match");
    for (const match of matchs) {
      const lignes = donnees.feuilles.filter((ligne) => ligne.evenementId === match.id);
      const entrees = lignes.filter(
        (ligne) => !ligne.titulaire && ligne.minuteEntree !== null
      ).length;
      const sorties = lignes.filter(
        (ligne) => ligne.titulaire && (ligne.minuteSortie ?? 90) < 90
      ).length;
      expect(entrees).toBe(sorties);
    }
  });


});
