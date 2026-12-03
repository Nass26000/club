import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  aQuinzeAns,
  aVenir,
  buteursDuMatch,
  extraitAutourDuClub,
  issue,
  lireIdentifiantClub,
  regrouperClassements,
  resultats,
  type LigneClassementPublic,
} from "@/lib/supporter/calculs";
import type { MatchPublic } from "@/lib/supporter/types";

/**
 * L'espace supporter (D86) : les calculs sans base, et les garde-fous écrits
 * dans la migration 0017 (rien n'est ouvert à `anon` en direct).
 */

function match(id: string, date: string, autres: Partial<MatchPublic> = {}): MatchPublic {
  return {
    id,
    equipeId: "e1",
    equipe: "Seniors R3",
    date,
    heure: "18:00",
    lieu: null,
    competition: "Régional 3",
    adversaire: "Adversaire",
    domicile: true,
    scorePour: null,
    scoreContre: null,
    annule: false,
    ...autres,
  };
}

describe("les matchs vus par un supporter", () => {
  const matchs = [
    match("a", "2026-11-08", { scorePour: 2, scoreContre: 0 }),
    match("b", "2026-11-29", { scorePour: 1, scoreContre: 1 }),
    match("c", "2026-12-06"),
    match("d", "2026-12-03"),
    match("e", "2026-12-13", { annule: true }),
    match("f", "2026-11-22"),
  ];

  it("range les résultats du plus récent au plus ancien, sans les matchs sans score", () => {
    expect(resultats(matchs).map((m) => m.id)).toEqual(["b", "a"]);
  });

  it("garde les matchs à venir à partir d'aujourd'hui, sans les annulés, du plus proche au plus lointain", () => {
    expect(aVenir(matchs, "2026-12-03").map((m) => m.id)).toEqual(["d", "c"]);
  });

  it("dit l'issue du point de vue du club", () => {
    expect(issue(matchs[0]!)).toBe("victoire");
    expect(issue(matchs[1]!)).toBe("nul");
    expect(issue(match("x", "2026-01-01", { scorePour: 0, scoreContre: 3 }))).toBe("defaite");
    expect(issue(matchs[2]!)).toBeNull();
  });
});

describe("les buteurs d'un match", () => {
  it("nomme ceux qui l'acceptent et compte les autres sans dire qui", () => {
    const buteurs = [
      { matchId: "a", nom: "Karim Adulte", buts: 2 },
      { matchId: "a", nom: null, buts: 3 },
      { matchId: "b", nom: "Autre Match", buts: 1 },
    ];
    expect(buteursDuMatch(buteurs, "a")).toEqual({ noms: [{ nom: "Karim Adulte", buts: 2 }], autres: 3 });
    expect(buteursDuMatch(buteurs, "z")).toEqual({ noms: [], autres: 0 });
  });
});

describe("l'âge pour l'accord (15 ans révolus)", () => {
  it("accepte le jour des 15 ans, refuse la veille", () => {
    expect(aQuinzeAns("2011-12-03", "2026-12-03")).toBe(true);
    expect(aQuinzeAns("2011-12-04", "2026-12-03")).toBe(false);
    expect(aQuinzeAns("1998-05-01", "2026-12-03")).toBe(true);
  });

  it("né un 29 février : 15 ans le 1er mars d'une année ordinaire (choix prudent)", () => {
    expect(aQuinzeAns("2012-02-29", "2027-02-28")).toBe(false);
    expect(aQuinzeAns("2012-02-29", "2027-03-01")).toBe(true);
    expect(aQuinzeAns("2013-02-28", "2028-02-29")).toBe(true);
  });
});

describe("le cookie du club favori", () => {
  it("ne garde qu'un identifiant de club bien formé", () => {
    expect(lireIdentifiantClub("AAAAAAAA-0000-4000-8000-000000000000")).toBe("aaaaaaaa-0000-4000-8000-000000000000");
    expect(lireIdentifiantClub("../admin")).toBeNull();
    expect(lireIdentifiantClub("")).toBeNull();
    expect(lireIdentifiantClub(undefined)).toBeNull();
  });
});

describe("le classement vu par un supporter", () => {
  const ligne = (equipeId: string, place: number, estNous = false): LigneClassementPublic => ({
    equipe_id: equipeId,
    equipe_club: equipeId === "r3" ? "Seniors R3" : "Réserve",
    competition: "Poule",
    journee: 8,
    arrete_le: "2026-12-03",
    place,
    equipe: `Équipe ${place}`,
    est_nous: estNous,
    points: 0,
    joues: 0,
    gagnes: 0,
    nuls: 0,
    perdus: 0,
    buts_pour: 0,
    buts_contre: 0,
  });

  it("regroupe les lignes par équipe du club", () => {
    const classements = regrouperClassements([ligne("r3", 1), ligne("r3", 2, true), ligne("res", 1, true)]);
    expect(classements.map((c) => [c.equipe, c.lignes.length])).toEqual([
      ["Seniors R3", 2],
      ["Réserve", 1],
    ]);
  });

  it("montre cinq lignes autour du club, sans sortir du tableau", () => {
    const lignes = regrouperClassements(
      Array.from({ length: 12 }, (_, i) => ligne("r3", i + 1, i === 2))
    )[0]!.lignes;
    expect(extraitAutourDuClub(lignes).map((l) => l.place)).toEqual([1, 2, 3, 4, 5]);
    const enBas = regrouperClassements(Array.from({ length: 12 }, (_, i) => ligne("r3", i + 1, i === 11)))[0]!.lignes;
    expect(extraitAutourDuClub(enBas).map((l) => l.place)).toEqual([8, 9, 10, 11, 12]);
  });
});

describe("la migration 0017 (garde-fous écrits)", () => {
  const sql = readFileSync(
    join(import.meta.dirname, "..", "..", "supabase", "migrations", "0017_espace_supporter.sql"),
    "utf8"
  )
    .split("\n")
    .filter((ligneSql) => !ligneSql.trimStart().startsWith("--"))
    .join("\n");

  it("n'ouvre aucune table à anon : seulement des fonctions de lecture", () => {
    expect(sql).not.toMatch(/grant[^;]*on table[^;]*\banon\b/iu);
    const fonctionsAnon = [...sql.matchAll(/grant execute on function public\.(\w+)\([^)]*\) to anon/giu)].map(
      (m) => m[1]
    );
    expect(fonctionsAnon.sort()).toEqual(
      ["supporter_buteurs", "supporter_classements", "supporter_club", "supporter_clubs", "supporter_joueurs", "supporter_matchs"].sort()
    );
  });

  it("ne donne aucun droit d'écriture directe sur l'accord du joueur ni sur la publication", () => {
    expect(sql).not.toMatch(/grant[^;]*nom_public_le/iu);
    expect(sql).not.toMatch(/grant[^;]*supporter_publie_le/iu);
  });

  it("fait tomber l'accord quand la fiche change de compte ou de date de naissance", () => {
    expect(sql).toMatch(/create trigger oublier_nom_public before update of user_id, date_naissance, prenom, nom on public\.joueurs/u);
  });

  it("ne fait jamais sortir le bureau, l'e-mail, le bilan, la photo ou la date de naissance", () => {
    const lectures = sql.slice(sql.indexOf("create or replace function public.supporter_clubs"));
    for (const interdit of ["club_bureau", "email_officiel", "bilan", "photo", "siege"]) {
      expect(lectures).not.toContain(interdit);
    }
    expect(lectures).not.toMatch(/returns table \([^)]*date_naissance/iu);
  });
});
