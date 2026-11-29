import { describe, expect, it } from "vitest";

import {
  aujourdhuiAParis,
  initiales,
  matchDeReference,
  repartir,
} from "@/lib/joueurs/composition";
import { CODES_PAYS, drapeau, estCodePays, nomDuPays, paysParNom } from "@/lib/joueurs/pays";
import { lireChamps } from "@/lib/joueurs/saisie";
import type { Evenement } from "@/lib/presence/types";

const effectif = ["a", "b", "c", "d", "e"].map((id) => ({ id }));

function match(partiel: Partial<Evenement>): Evenement {
  return {
    id: "m",
    clubId: "c",
    equipeId: "e",
    equipeNom: "Seniors",
    type: "match",
    date: "2027-03-07",
    heure: null,
    lieu: null,
    objectif: null,
    bilan: null,
    adversaire: null,
    domicile: null,
    scorePour: null,
    scoreContre: null,
    annuleLe: null,
    ...partiel,
  };
}

describe("répartition titulaires, remplaçants, réservistes (D66)", () => {
  it("lit les titulaires et les remplaçants sur la feuille, le reste est réserviste", () => {
    const r = repartir(
      effectif,
      [
        { joueurId: "a", titulaire: true },
        { joueurId: "b", titulaire: false },
      ],
      []
    );
    expect(r.titulaires.map((j) => j.id)).toEqual(["a"]);
    expect(r.remplacants.map((j) => j.id)).toEqual(["b"]);
    expect(r.reservistes.map((j) => j.id)).toEqual(["c", "d", "e"]);
  });

  it("un convoqué qui n'a pas dit non est remplaçant, même absent de la feuille", () => {
    const r = repartir(effectif, [{ joueurId: "a", titulaire: true }], [
      { joueurId: "a", reponse: "oui" },
      { joueurId: "c", reponse: null },
      { joueurId: "d", reponse: "non" },
    ]);
    expect(r.titulaires.map((j) => j.id)).toEqual(["a"]);
    expect(r.remplacants.map((j) => j.id)).toEqual(["c"]);
    expect(r.reservistes.map((j) => j.id)).toEqual(["b", "d", "e"]);
  });

  it("un joueur n'est jamais rangé deux fois, et personne n'est perdu", () => {
    const r = repartir(effectif, [{ joueurId: "a", titulaire: true }], [
      { joueurId: "a", reponse: "oui" },
    ]);
    const tous = [...r.titulaires, ...r.remplacants, ...r.reservistes].map((j) => j.id);
    expect(tous.sort()).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("sans match, tout l'effectif est réserviste", () => {
    const r = repartir(effectif, [], []);
    expect(r.reservistes).toHaveLength(5);
  });
});

describe("match de référence", () => {
  it("la date du jour est celle de Paris, pas celle de Londres", () => {
    // 00 h 30 à Paris le 8 mars = 23 h 30 à Londres le 7.
    expect(aujourdhuiAParis(new Date("2027-03-07T23:30:00Z"))).toBe("2027-03-08");
    expect(aujourdhuiAParis(new Date("2027-07-01T21:59:00Z"))).toBe("2027-07-01");
  });

  it("prend le prochain match, aujourd'hui compris", () => {
    const retenu = matchDeReference(
      [
        match({ id: "passe", date: "2027-03-01" }),
        match({ id: "loin", date: "2027-03-20" }),
        match({ id: "auj", date: "2027-03-07" }),
      ],
      "2027-03-07"
    );
    expect(retenu?.id).toBe("auj");
  });

  it("à défaut, le dernier joué ; jamais une séance ni un match annulé", () => {
    const retenu = matchDeReference(
      [
        match({ id: "ancien", date: "2027-02-01" }),
        match({ id: "dernier", date: "2027-02-20" }),
        match({ id: "annule", date: "2027-03-10", annuleLe: "2027-03-01T00:00:00Z" }),
        match({ id: "seance", date: "2027-03-12", type: "seance" }),
      ],
      "2027-03-07"
    );
    expect(retenu?.id).toBe("dernier");
  });

  it("aucun match : null", () => {
    expect(matchDeReference([], "2027-03-07")).toBeNull();
  });
});

describe("pays et drapeaux (D65)", () => {
  it("donne le nom français et le drapeau", () => {
    expect(nomDuPays("FR")).toBe("France");
    expect(nomDuPays("DZ")).toBe("Algérie");
    expect(drapeau("FR")).toBe("🇫🇷");
    expect(drapeau("MA")).toBe("🇲🇦");
  });

  it("refuse un code inconnu sans inventer de drapeau", () => {
    expect(estCodePays("ZZ")).toBe(false);
    expect(estCodePays("fr")).toBe(false);
    expect(drapeau("ZZ")).toBe("");
    expect(nomDuPays("ZZ")).toBe("ZZ");
  });

  it("la liste de la fiche est complète et triée par nom", () => {
    const liste = paysParNom();
    expect(liste).toHaveLength(CODES_PAYS.length);
    const noms = liste.map((pays) => pays.nom);
    expect([...noms].sort((a, b) => a.localeCompare(b, "fr-FR"))).toEqual(noms);
  });

  it("les initiales remplacent la photo absente", () => {
    expect(initiales("Karim", "Benali")).toBe("KB");
    expect(initiales(" élias ", "zerrouki")).toBe("ÉZ");
  });
});

describe("saisie de la nationalité", () => {
  function formulaire(nationalite?: string): FormData {
    const donnees = new FormData();
    donnees.set("prenom", "Karim");
    donnees.set("nom", "Benali");
    donnees.set("dateNaissance", "1998-03-12");
    donnees.append("postes", "milieu");
    if (nationalite !== undefined) donnees.set("nationalite", nationalite);
    return donnees;
  }

  it("garde un code valide, en majuscules", () => {
    expect(lireChamps(formulaire("dz"), "2026-11-29")?.nationalite).toBe("DZ");
  });

  it("champ vide : non renseignée", () => {
    expect(lireChamps(formulaire(""), "2026-11-29")?.nationalite).toBeNull();
  });

  it("champ absent : on n'y touche pas", () => {
    const champs = lireChamps(formulaire(), "2026-11-29");
    expect(champs).not.toBeNull();
    expect(champs !== null && "nationalite" in champs).toBe(false);
  });

  it("code inconnu : saisie refusée", () => {
    expect(lireChamps(formulaire("XX"), "2026-11-29")).toBeNull();
  });
});
