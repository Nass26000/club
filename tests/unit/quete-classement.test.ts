import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { fabriquerClassementDemo, fabriquerQueteDemo } from "@/lib/donnees/quete";
import { ajouterJours, etatQuete, type JourResume, rejouer, resumer } from "@/lib/quete/calculs";
import { classer, type LigneBrute, totauxDe, valeurDans } from "@/lib/quete/classement";
import { changerVisibilite } from "@/lib/quete/operations";
import { EXERCICES_QUETE } from "@/textes/quete-exercices";

/** Mercredi 2 décembre 2026. */
const AUJOURDHUI = "2026-12-02";

function validee(jour: string, sommeXp = 100): JourResume {
  return { jour, statut: "validee", sommeXp, defis: [] };
}

function ligne(
  nom: string,
  jours: JourResume[],
  autres: Partial<LigneBrute> = {}
): LigneBrute {
  return {
    estMoi: false,
    visible: true,
    joueurId: `id-${nom}`,
    prenom: nom,
    nom: "Test",
    photoLe: null,
    totaux: totauxDe({ palierDepart: 1, commenceLe: jours[0]?.jour ?? AUJOURDHUI }, jours, AUJOURDHUI),
    ...autres,
  };
}

describe("le classement de XI Quête (D80)", () => {
  it("compte les points avec le même cœur que l'espace du joueur", () => {
    const demo = fabriquerQueteDemo(AUJOURDHUI);
    const etat = etatQuete(demo, AUJOURDHUI);
    const rejeu = rejouer(demo.profil, demo.journees.map(resumer), AUJOURDHUI);
    expect(rejeu.xpTotal).toBe(etat.xpTotal);
    expect(rejeu.palier).toBe(etat.palier);
    expect(rejeu.serie).toBe(etat.serie);
    expect(rejeu.validees).toBe(etat.validees);
  });

  it("classe par valeur, donne la même place aux ex æquo et saute la suivante", () => {
    const lignes = [
      ligne("Un", [validee("2026-12-01", 100)]),
      ligne("Deux", [validee("2026-12-01", 200)]),
      ligne("Trois", [validee("2026-12-01", 100)]),
      ligne("Quatre", [validee("2026-12-01", 50)]),
    ];
    const classees = classer(lignes, "points");
    expect(classees.map((l) => [l.prenom, l.place, l.exAequo])).toEqual([
      ["Deux", 1, false],
      ["Trois", 2, true],
      ["Un", 2, true],
      ["Quatre", 4, false],
    ]);
  });

  it("garde à un joueur masqué sa place et ses points, sans nom, photo ni identifiant", () => {
    const masque = ligne("Cache", [validee("2026-12-01", 300)], {
      visible: false,
      joueurId: "secret",
      prenom: "Secret",
      nom: "Secret",
      photoLe: "2026-11-01T00:00:00Z",
    });
    const classees = classer([ligne("Vu", [validee("2026-12-01", 100)]), masque], "points");
    const premier = classees[0];
    expect(premier?.place).toBe(1);
    expect(premier?.nomme).toBe(false);
    expect([premier?.prenom, premier?.nom, premier?.joueurId, premier?.photoLe]).toEqual([null, null, null, null]);
    expect(premier?.valeur).toBeGreaterThan(classees[1]?.valeur ?? 0);
  });

  it("me nomme toujours, même masqué pour les autres", () => {
    const moi = ligne("Moi", [validee("2026-12-01")], { estMoi: true, visible: false });
    const [classee] = classer([moi], "points");
    expect(classee?.nomme).toBe(true);
    expect(classee?.visible).toBe(false);
    expect(classee?.prenom).toBe("Moi");
  });

  it("compte la semaine depuis lundi, la série en cours et les quêtes validées", () => {
    const jours = [validee("2026-11-27"), validee("2026-11-28"), validee("2026-11-30"), validee("2026-12-01")];
    const { totaux } = ligne("A", jours);
    const points = valeurDans(totaux, "points");
    const semaine = valeurDans(totaux, "semaine");
    expect(semaine).toBeGreaterThan(0);
    expect(semaine).toBeLessThan(points);
    expect(valeurDans(totaux, "serie")).toBe(2);
    expect(valeurDans(totaux, "validees")).toBe(4);
  });

  it("ne départage jamais sur l'ordre de la base : nommés par ordre alphabétique, puis masqués", () => {
    const jour = [validee("2026-12-01", 100)];
    const ordreA = [
      ligne("Zoé", jour),
      ligne("Cache", jour, { visible: false, joueurId: null, prenom: null, nom: null }),
      ligne("Adam", jour),
    ];
    const ordreB = [ordreA[2]!, ordreA[0]!, ordreA[1]!];
    const noms = (lignes: LigneBrute[]) => classer(lignes, "points").map((l) => l.prenom ?? "masqué");
    expect(noms(ordreA)).toEqual(["Adam", "Zoé", "masqué"]);
    expect(noms(ordreB)).toEqual(noms(ordreA));
  });

  it("à valeur égale, met le palier le plus haut d'abord", () => {
    const egal = { points: 500, semaine: 0, serie: 0, validees: 5 };
    const bas = { ...ligne("Bas", []), totaux: { ...egal, palier: 2 } };
    const haut = { ...ligne("Haut", []), totaux: { ...egal, palier: 6 } };
    const classees = classer([bas, haut], "points");
    expect(classees.map((l) => [l.prenom, l.place, l.rang])).toEqual([
      ["Haut", 1, "C"],
      ["Bas", 1, "E"],
    ]);
  });

  it("l'opération « apparaître » change mon réglage, jamais sans quête commencée", async () => {
    const choix: boolean[] = [];
    const magasin = (profil: boolean) => ({
      lire: async () => ({
        profil: profil ? { palierDepart: 1, commenceLe: AUJOURDHUI } : null,
        journees: [],
        tests: [],
      }),
      creerProfil: async () => {},
      ajouterTest: async () => {},
      enregistrerJournee: async () => {},
      supprimerJournee: async () => {},
      effacerTout: async () => {},
      changerVisibilite: async (visible: boolean) => {
        choix.push(visible);
      },
    });
    const formulaire = (visible: string) => {
      const donnees = new FormData();
      donnees.set("visible", visible);
      return donnees;
    };
    expect(await changerVisibilite(magasin(true), formulaire("oui"))).toBe("visible");
    expect(await changerVisibilite(magasin(true), formulaire("non"))).toBe("masque");
    expect(await changerVisibilite(magasin(false), formulaire("oui"))).toBe("annule");
    expect(choix).toEqual([true, false]);
  });

  it("garde en base les XP du catalogue, dans l'ordre (migration 0032, après 0014)", () => {
    const migration = readFileSync("supabase/migrations/0032_quete_maison.sql", "utf8");
    const tableau = /array\[([\d,\s]+)\]\)\[p_numero\]/u.exec(migration)?.[1] ?? "";
    const valeurs = tableau.split(",").map((valeur) => Number(valeur.trim()));
    expect(valeurs).toEqual(EXERCICES_QUETE.map((exercice) => exercice.xp));
    // Les 100 premières n'ont pas bougé depuis la 0014 : les points déjà gagnés restent.
    const avant = readFileSync("supabase/migrations/0014_quete_classement.sql", "utf8");
    const tableau0014 = /array\[([\d,\s]+)\]\)\[p_numero\]/u.exec(avant)?.[1] ?? "";
    expect(valeurs.slice(0, 100)).toEqual(tableau0014.split(",").map((valeur) => Number(valeur.trim())));
  });

  it("met le joueur fictif dans le classement de la maquette, avec des coéquipiers masqués", () => {
    const joueurs = Array.from({ length: 12 }, (_, index) => ({
      id: `j${index}`,
      prenom: `P${index}`,
      nom: `N${index}`,
      equipeId: index < 8 ? "eq-a" : "eq-b",
    }));
    const moi = { donnees: fabriquerQueteDemo(AUJOURDHUI), visible: false, equipeId: "eq-a" };
    const equipe = fabriquerClassementDemo(AUJOURDHUI, joueurs, moi, "eq-a");
    expect(equipe).toHaveLength(9);
    expect(equipe.filter((l) => l.estMoi)).toHaveLength(1);
    expect(equipe.some((l) => !l.visible && !l.estMoi && l.prenom === null && l.joueurId === null)).toBe(true);
    // Tout le club : les deux équipes, et moi.
    expect(fabriquerClassementDemo(AUJOURDHUI, joueurs, moi, null)).toHaveLength(13);
    // Une autre équipe : je n'y suis pas.
    expect(fabriquerClassementDemo(AUJOURDHUI, joueurs, moi, "eq-b").some((l) => l.estMoi)).toBe(false);
    expect(ajouterJours(AUJOURDHUI, 0)).toBe(AUJOURDHUI);
  });
});
