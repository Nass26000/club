import { describe, expect, it } from "vitest";

import { ageEnAnnees } from "@/lib/affichage";
import { FIN_DE_PERIODE, fabriquerDonneesDemo } from "@/lib/donnees/demo";
import { MOTIFS_ABSENCE } from "@/lib/donnees/types";
import { listerJoueurs, lireJoueur, modifierJoueur } from "@/lib/donnees/depot";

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
    expect(JSON.stringify(second.convocations)).toBe(JSON.stringify(premier.convocations));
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

  it("n'utilise que les motifs d'absence de la liste fermée", () => {
    for (const convocation of donnees.convocations) {
      if (convocation.motif === null) continue;
      expect(MOTIFS_ABSENCE).toContain(convocation.motif);
    }
  });

  it("ne note jamais un absent comme ayant un motif, ni l'inverse", () => {
    for (const convocation of donnees.convocations) {
      if (convocation.present) expect(convocation.motif).toBeNull();
      else expect(convocation.motif).not.toBeNull();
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

  it("montre des absences pour blessure : sans elles, la règle des séries ne se voit pas", () => {
    const blessures = donnees.convocations.filter(
      (convocation) => convocation.motif === "blesse"
    );
    expect(blessures.length).toBeGreaterThan(30);
  });
});

describe("dépôt", () => {
  it("rend tout l'effectif", async () => {
    await expect(listerJoueurs()).resolves.toHaveLength(40);
  });

  it("filtre par équipe et par poste", async () => {
    const gardiensSeniors = await listerJoueurs({
      equipeId: "eq-seniors",
      poste: "gardien",
    });
    expect(gardiensSeniors.length).toBeGreaterThan(0);
    for (const resume of gardiensSeniors) {
      expect(resume.joueur.equipeId).toBe("eq-seniors");
      expect(resume.joueur.postes).toContain("gardien");
    }
  });

  it("calcule la fiche d'un joueur sans jamais inventer de note", async () => {
    const effectif = await listerJoueurs();
    const premier = effectif[0];
    expect(premier).toBeDefined();
    if (premier === undefined) return;

    const fiche = await lireJoueur(premier.joueur.id);
    expect(fiche).not.toBeNull();
    if (fiche === null) return;

    expect(fiche.resultats).toHaveLength(4);
    expect(fiche.presence.seancesConvoque).toBeGreaterThan(0);
    expect(fiche.jeu.minutes).toBeGreaterThanOrEqual(0);

    for (const resultat of fiche.resultats) {
      if (resultat.derniere === null) {
        expect(resultat.rang).toBeNull();
      } else {
        expect(resultat.rang).not.toBeNull();
        expect(resultat.total).toBeGreaterThan(0);
      }
    }
  });

  it("renvoie null pour un joueur qui n'existe pas", async () => {
    expect(await lireJoueur("j-inconnu")).toBeNull();
  });

  it("refuse une équipe inconnue au lieu de rendre le joueur orphelin", async () => {
    const avant = await lireJoueur("j-eq-seniors-1");
    expect(avant).not.toBeNull();
    if (avant === null) return;

    await modifierJoueur("j-eq-seniors-1", {
      prenom: "  ",
      nom: avant.joueur.nom,
      dateNaissance: "pas-une-date",
      numero: 999,
      piedFort: avant.joueur.piedFort,
      postes: avant.joueur.postes,
      equipeId: "eq-qui-nexiste-pas",
    });

    const apres = await lireJoueur("j-eq-seniors-1");
    expect(apres).not.toBeNull();
    // Chaque valeur refusée laisse l'ancienne en place : la fiche reste utilisable.
    expect(apres?.joueur.equipeId).toBe(avant.joueur.equipeId);
    expect(apres?.joueur.prenom).toBe(avant.joueur.prenom);
    expect(apres?.joueur.dateNaissance).toBe(avant.joueur.dateNaissance);
    expect(apres?.joueur.numero).toBe(avant.joueur.numero);
  });
});
