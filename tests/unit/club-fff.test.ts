import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { difference, formaterDifference, ligneDuClub, lireSaisieClassement } from "@/lib/classement/calculs";
import { lireErreurBase } from "@/lib/club/erreurs";
import { lireDeuxTextes, lireFiche } from "@/lib/club/fiche";

/** D85 : la fiche du club, la compétition des matchs et le classement de la poule. */

function formulaire(valeurs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [cle, valeur] of Object.entries(valeurs)) donnees.set(cle, valeur);
  return donnees;
}

describe("la fiche du club (Paramètres)", () => {
  const complete = {
    numeroAffiliation: " 528 941 ",
    ligue: "Auvergne-Rhône-Alpes",
    district: "Drôme-Ardèche",
    siege: "BP 75\r\n  rue André Messager \n\nStade Bagatelle\n26200 Montélimar",
    couleurs: "Blanc et bleu",
    emailOfficiel: "528941@laurafoot.net",
    nombreEquipes: "15",
  };

  it("lit une fiche complète, garde les lignes du siège et retire les blancs", () => {
    expect(lireFiche(formulaire(complete))).toEqual({
      numero_affiliation: "528941",
      ligue: "Auvergne-Rhône-Alpes",
      district: "Drôme-Ardèche",
      siege: "BP 75\nrue André Messager\nStade Bagatelle\n26200 Montélimar",
      couleurs: "Blanc et bleu",
      email_officiel: "528941@laurafoot.net",
      nombre_equipes: 15,
    });
  });

  it("vide un champ laissé blanc (null), sans refuser", () => {
    expect(lireFiche(formulaire({}))).toEqual({
      numero_affiliation: null,
      ligue: null,
      district: null,
      siege: null,
      couleurs: null,
      email_officiel: null,
      nombre_equipes: null,
    });
  });

  it.each([
    ["une affiliation avec des lettres", { numeroAffiliation: "52A941" }],
    ["une affiliation de 13 chiffres", { numeroAffiliation: "1234567890123" }],
    ["un e-mail sans arobase", { emailOfficiel: "club.laurafoot.net" }],
    ["un e-mail sans domaine", { emailOfficiel: "club@laurafoot" }],
    ["100 équipes", { nombreEquipes: "100" }],
    ["un nombre d'équipes à virgule", { nombreEquipes: "2.5" }],
    ["une ligue de 81 caractères", { ligue: "x".repeat(81) }],
    ["un siège de 201 caractères", { siege: "x".repeat(201) }],
    ["un caractère de contrôle", { couleurs: "Bleu\u0007" }],
  ])("refuse %s", (_, valeurs) => {
    expect(lireFiche(formulaire(valeurs))).toBeNull();
  });

  it("un stade : le nom obligatoire, l'adresse facultative", () => {
    const nom = { nom: "nom", max: 80 };
    const adresse = { nom: "adresse", max: 200, obligatoire: false };
    expect(lireDeuxTextes(formulaire({ nom: "Stade Bagatelle" }), nom, adresse)).toEqual([
      "Stade Bagatelle",
      "",
    ]);
    expect(lireDeuxTextes(formulaire({ adresse: "17 rue Jules Michelet" }), nom, adresse)).toBeNull();
  });

  it("un dirigeant : le nom et le rôle, tous deux obligatoires", () => {
    const nom = { nom: "nom", max: 80 };
    const role = { nom: "role", max: 80, obligatoire: true };
    expect(lireDeuxTextes(formulaire({ nom: "A", role: "Trésorier" }), nom, role)).toEqual(["A", "Trésorier"]);
    expect(lireDeuxTextes(formulaire({ nom: "A" }), nom, role)).toBeNull();
  });
});

describe("le classement (D85)", () => {
  it("calcule le différentiel à l'affichage, avec son signe", () => {
    expect(difference({ butsPour: 24, butsContre: 9 })).toBe(15);
    expect(formaterDifference(15)).toBe("+15");
    expect(formaterDifference(0)).toBe("0");
    expect(formaterDifference(-5)).toBe("−5");
  });

  function rangee(i: number, valeurs: Record<string, string>): Record<string, string> {
    return Object.fromEntries(Object.entries(valeurs).map(([cle, valeur]) => [`${cle}-${i}`, valeur]));
  }

  const entete = { competition: "Régional 3 · Poule G", journee: "8", arreteLe: "2026-12-03" };
  const fcm = { place: "3", equipe: "FC Montélimar", points: "18", joues: "8", gagnes: "6", nuls: "0", perdus: "2", butsPour: "24", butsContre: "9" };
  const usvo = { place: "1", equipe: "USVO Grenoble", points: "20", joues: "8", gagnes: "6", nuls: "2", perdus: "0", butsPour: "20", butsContre: "7" };
  const crest = { place: "2", equipe: "Ent. Crest Aouste 2", points: "18", joues: "8", gagnes: "6", nuls: "0", perdus: "2", butsPour: "24", butsContre: "15" };

  it("lit la saisie, range par place et marque la ligne du club", () => {
    const saisie = lireSaisieClassement(
      formulaire({ ...entete, ...rangee(0, fcm), ...rangee(1, usvo), ...rangee(2, crest), nous: "0" }),
      3
    );
    expect(saisie?.competition).toBe("Régional 3 · Poule G");
    expect(saisie?.journee).toBe(8);
    expect(saisie?.lignes.map((ligne) => ligne.equipe)).toEqual([
      "USVO Grenoble",
      "Ent. Crest Aouste 2",
      "FC Montélimar",
    ]);
    expect(saisie?.lignes.map((ligne) => ligne.place)).toEqual([1, 2, 3]);
    expect(saisie === null ? null : ligneDuClub(saisie.lignes)?.equipe).toBe("FC Montélimar");
  });

  it("ignore une rangée dont le nom est vide : c'est ainsi qu'on retire une équipe", () => {
    const saisie = lireSaisieClassement(
      formulaire({ ...entete, ...rangee(0, usvo), ...rangee(1, crest), ...rangee(2, { ...fcm, equipe: " " }) }),
      3
    );
    expect(saisie?.lignes).toHaveLength(2);
  });

  it("refuse plus de victoires, nuls et défaites que de matchs joués", () => {
    expect(
      lireSaisieClassement(
        formulaire({ ...entete, ...rangee(0, usvo), ...rangee(1, { ...crest, nuls: "1" }) }),
        2
      )
    ).toBeNull();
  });

  it("refuse deux équipes à la même place", () => {
    expect(
      lireSaisieClassement(formulaire({ ...entete, ...rangee(0, usvo), ...rangee(1, { ...crest, place: "1" }) }), 2)
    ).toBeNull();
  });

  it.each([
    ["une seule équipe", { ...entete, ...rangee(0, usvo) }, 1],
    ["une compétition vide", { ...entete, competition: " ", ...rangee(0, usvo), ...rangee(1, crest) }, 2],
    ["une journée 51", { ...entete, journee: "51", ...rangee(0, usvo), ...rangee(1, crest) }, 2],
    ["une date mal formée", { ...entete, arreteLe: "03/12/2026", ...rangee(0, usvo), ...rangee(1, crest) }, 2],
    ["une date qui n'existe pas", { ...entete, arreteLe: "2026-02-31", ...rangee(0, usvo), ...rangee(1, crest) }, 2],
    ["des points à virgule", { ...entete, ...rangee(0, { ...usvo, points: "20.5" }), ...rangee(1, crest) }, 2],
    ["301 buts", { ...entete, ...rangee(0, { ...usvo, butsPour: "301" }), ...rangee(1, crest) }, 2],
  ])("refuse %s", (_, valeurs, rangees) => {
    expect(lireSaisieClassement(formulaire(valeurs), rangees)).toBeNull();
  });

  it("accepte des points négatifs (une pénalité) dans les bornes de la base", () => {
    const saisie = lireSaisieClassement(
      formulaire({ ...entete, ...rangee(0, usvo), ...rangee(1, { ...crest, points: "-3" }) }),
      2
    );
    expect(saisie?.lignes[1]?.points).toBe(-3);
  });

  it("traduit les refus de la base en message clair", () => {
    expect(lireErreurBase({ message: 'violates check constraint "classement_ligne_bilan"' })).toBe("CLASSEMENT_INVALIDE");
    expect(lireErreurBase({ message: 'duplicate key value violates unique constraint "classement_une_ligne_nous"' })).toBe(
      "CLASSEMENT_INVALIDE"
    );
    expect(lireErreurBase({ message: "classement_refuse", code: "42501" })).toBe("ACCES_REFUSE");
    expect(lireErreurBase({ message: 'new row violates row-level security policy for table "classement_lignes"' })).toBe(
      "ACCES_REFUSE"
    );
    expect(lireErreurBase({ message: 'violates check constraint "clubs_email_officiel_check"' })).toBe("FICHE_CLUB_INVALIDE");
    expect(lireErreurBase({ message: 'violates check constraint "evenement_competition_seulement_pour_un_match"' })).toBe(
      "EVENEMENT_INVALIDE"
    );
  });
});

/**
 * Le fichier de données du FCM, relevé à la main sur le site de la FFF : on
 * recoupe ce qu'on peut sans base. Les bilans du club doivent sortir de ses
 * matchs, et le classement d'une poule doit tenir debout.
 */
describe("les données du FCM (supabase/donnees/fcm-2026-2027.sql)", () => {
  const sql = readFileSync(join(import.meta.dirname, "..", "..", "supabase", "donnees", "fcm-2026-2027.sql"), "utf8");

  type Match = { equipe: string; journee: string; domicile: boolean; pour: number | null; contre: number | null };
  const matchs: Match[] = [
    ...sql.matchAll(
      /\((v_r3|v_reserve), '(\d{4}-\d{2}-\d{2})', '\d{2}:\d{2}', '([^']+)', +'(?:[^']|'')+', +(true|false), +(\d+|null), (\d+|null),/gu
    ),
  ].map((m) => ({
    equipe: m[1] ?? "",
    journee: m[3] ?? "",
    domicile: m[4] === "true",
    pour: m[5] === "null" ? null : Number(m[5]),
    contre: m[6] === "null" ? null : Number(m[6]),
  }));

  type Ligne = { nous: boolean; pts: number; j: number; g: number; n: number; p: number; bp: number; bc: number };
  function lignes(competition: string): Ligne[] {
    const debut = sql.indexOf(`'${competition}'`);
    const fin = sql.indexOf(") as l;", debut);
    return [...sql.slice(debut, fin).matchAll(/\(\s*\d+, '(?:[^']|'')+', +(true|false), +(-?\d+), (\d+), (\d+), (\d+), (\d+), +(\d+), +(\d+)\)/gu)].map(
      (m) => ({
        nous: m[1] === "true",
        pts: Number(m[2]),
        j: Number(m[3]),
        g: Number(m[4]),
        n: Number(m[5]),
        p: Number(m[6]),
        bp: Number(m[7]),
        bc: Number(m[8]),
      })
    );
  }

  it("a 26 matchs pour les Seniors R3 et 24 pour la réserve, 22 journées de championnat chacun", () => {
    expect(matchs.filter((m) => m.equipe === "v_r3")).toHaveLength(26);
    expect(matchs.filter((m) => m.equipe === "v_reserve")).toHaveLength(24);
    expect(matchs.filter((m) => m.equipe === "v_r3" && m.journee.startsWith("Régional 3"))).toHaveLength(22);
    expect(matchs.filter((m) => m.equipe === "v_reserve" && m.journee.startsWith("District 3"))).toHaveLength(22);
  });

  it.each([
    ["v_r3", "Régional 3", "Régional 3 · Poule G"],
    ["v_reserve", "District 3", "District 3 · Poule C"],
  ])("recalcule le bilan de %s depuis ses matchs : c'est la ligne du club", (equipe, prefixe, poule) => {
    const joues = matchs.filter(
      (m) => m.equipe === equipe && m.journee.startsWith(prefixe) && m.pour !== null && m.contre !== null
    );
    const nous = lignes(poule).find((ligne) => ligne.nous);
    const g = joues.filter((m) => (m.pour ?? 0) > (m.contre ?? 0)).length;
    const n = joues.filter((m) => m.pour === m.contre).length;
    expect({
      j: joues.length,
      g,
      n,
      p: joues.length - g - n,
      bp: joues.reduce((total, m) => total + (m.pour ?? 0), 0),
      bc: joues.reduce((total, m) => total + (m.contre ?? 0), 0),
      pts: 3 * g + n,
    }).toEqual({ j: nous?.j, g: nous?.g, n: nous?.n, p: nous?.p, bp: nous?.bp, bc: nous?.bc, pts: nous?.pts });
  });

  it.each(["Régional 3 · Poule G", "District 3 · Poule C"])("tient debout : %s", (poule) => {
    const toutes = lignes(poule);
    expect(toutes).toHaveLength(12);
    expect(toutes.filter((ligne) => ligne.nous)).toHaveLength(1);
    for (const ligne of toutes) {
      expect(ligne.pts).toBe(3 * ligne.g + ligne.n);
      expect(ligne.g + ligne.n + ligne.p).toBe(ligne.j);
    }
    // Ce qu'une équipe marque, une autre l'encaisse ; une victoire est une défaite ailleurs.
    expect(toutes.reduce((t, l) => t + l.bp, 0)).toBe(toutes.reduce((t, l) => t + l.bc, 0));
    expect(toutes.reduce((t, l) => t + l.g, 0)).toBe(toutes.reduce((t, l) => t + l.p, 0));
  });

  it("ne reprend aucune coordonnée personnelle : seul l'e-mail officiel du club, aucun téléphone", () => {
    const adresses = [...sql.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/gu)].map((m) => m[0]);
    expect(new Set(adresses)).toEqual(new Set(["528941@laurafoot.net"]));
    expect(sql).not.toMatch(/(?:\+33|\b0)[1-9](?:[ .]?\d{2}){4}\b/u);
  });

  it("vise le club par son numéro d'affiliation, et n'écrase rien de ce qui a été saisi", () => {
    // Le nom seul ne suffit pas : n'importe quel compte peut appeler son club « Montélimar ».
    expect(sql).toMatch(/into v_club from public\.clubs where numero_affiliation = '528941'/u);
    expect(sql).not.toMatch(/set\s+numero_affiliation/u);
    // Ni stades ni bureau effacés ; un classement plus récent que la 8e journée gardé.
    expect(sql).not.toMatch(/delete from public\.club_(?:stades|bureau)/u);
    expect(sql).toMatch(/delete from public\.classements where equipe_id in \(v_r3, v_reserve\) and journee <= 8;/u);
  });
});
