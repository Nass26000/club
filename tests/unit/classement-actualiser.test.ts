/**
 * Le bouton « Actualiser depuis la FFF » du classement (D125) : l'adresse
 * acceptée, la lecture de la réponse de l'IA, ses contrôles, chaque refus du
 * bouton, et la façon exacte dont Claude est appelé. Aucun appel réseau :
 * le SDK d'Anthropic est remplacé.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

const appels: Record<string, unknown>[] = [];
const reponses: unknown[] = [];

vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = {
      create: async (parametres: Record<string, unknown>) => {
        appels.push(structuredClone(parametres));
        return reponses.shift();
      },
    };
  },
}));

import { actualiserDepuisFff, type OutilsActualisation } from "@/lib/classement/actualiser";
import { lecteurAnthropic } from "@/lib/classement/fff";
import {
  DOMAINE_FFF,
  FORME_ADRESSE_FFF,
  controlerReleve,
  lireAdresseFff,
  lireReleveFff,
  nomCompare,
  type ReleveFff,
} from "@/lib/classement/releve";
import type { Classement, LigneClassement } from "@/lib/classement/types";
import { lireErreurBase } from "@/lib/club/erreurs";

const ADRESSE = "https://epreuves.fff.fr/competition/engagement/457862-seniors-regional-3/phase/1/7/classement";

type Chiffres = [string, number, number, number, number, number, number, number];

/** Une ligne sans la marque « nous » : ce que rend l'IA. */
function sansNous(ligneLue: LigneClassement): Omit<LigneClassement, "estNous"> {
  const { estNous, ...reste } = ligneLue;
  void estNous;
  return reste;
}

function ligne(place: number, [equipe, points, joues, gagnes, nuls, perdus, butsPour, butsContre]: Chiffres, estNous = false): LigneClassement {
  return { place, equipe, estNous, points, joues, gagnes, nuls, perdus, butsPour, butsContre };
}

/** Le classement de la poule G relevé à la main le 15 décembre 2026 (journée 10). */
const TABLEAU_J10: Chiffres[] = [
  ["USVO Grenoble", 23, 9, 7, 2, 0, 22, 7],
  ["F.C. Gerland Lyon", 22, 10, 7, 1, 2, 22, 13],
  ["FC Montélimar", 21, 10, 7, 0, 3, 27, 12],
  ["Ol. de Rillieux", 19, 10, 6, 1, 3, 21, 17],
  ["Ent. Crest Aouste 2", 18, 10, 6, 0, 4, 25, 19],
  ["Gières US", 16, 10, 5, 1, 4, 23, 18],
  ["ESB Foot Marboz", 15, 9, 5, 0, 4, 25, 12],
  ["Varèze FC", 11, 10, 3, 2, 5, 16, 20],
  ["CS Méginand", 10, 10, 3, 1, 6, 17, 30],
  ["Bourg Sud", 5, 10, 1, 2, 7, 9, 27],
  ["Eybens OC", 5, 10, 1, 2, 7, 12, 24],
  ["Chaponnay Marennes", 4, 10, 0, 4, 6, 11, 31],
];

const ACTUEL: Classement = {
  equipeId: "35008052-1609-4ad6-8338-4972b42e91e0",
  competition: "Régional 3 · Poule G",
  journee: 10,
  arreteLe: "2026-12-15",
  lignes: TABLEAU_J10.map((chiffres, index) => ligne(index + 1, chiffres, chiffres[0] === "FC Montélimar")),
};

/** Journée 11, imaginée : Montélimar bat Chaponnay 2-0, la FFF écrit le nom en capitales. */
function releveJ11(): Extract<ReleveFff, { lisible: true }> {
  const tableau: Chiffres[] = [
    ["FC MONTELIMAR", 24, 11, 8, 0, 3, 29, 12],
    ["USVO Grenoble", 23, 9, 7, 2, 0, 22, 7],
    ["F.C. Gerland Lyon", 22, 10, 7, 1, 2, 22, 13],
    ...TABLEAU_J10.slice(3, 11),
    ["Chaponnay Marennes", 4, 11, 0, 4, 7, 11, 33],
  ];
  return {
    lisible: true,
    journee: 11,
    lignes: tableau.map((chiffres, index) => sansNous(ligne(index + 1, chiffres))),
  };
}

describe("l'adresse du classement sur le site de la FFF (D125)", () => {
  it("accepte la page de classement de la poule, et rien d'autre", () => {
    expect(lireAdresseFff(ADRESSE)).toBe(ADRESSE);
    expect(lireAdresseFff(`  ${ADRESSE}  `)).toBe(ADRESSE);
    expect(lireAdresseFff("")).toBeNull();
    expect(lireAdresseFff(null)).toBeNull();
    for (const mauvaise of [
      ADRESSE.replace("https", "http"),
      ADRESSE.replace("epreuves.fff.fr", "epreuves.fff.fr.exemple.com"),
      ADRESSE.replace("epreuves.fff.fr", "exemple.com"),
      `${ADRESSE}?page=2`,
      `${ADRESSE}/../../autre`,
      "https://epreuves.fff.fr/competition/club/528941",
      "javascript:alert(1)",
    ]) {
      expect(lireAdresseFff(mauvaise)).toBe("invalide");
    }
  });

  it("suit la même règle que la base (contrainte de la migration 0030)", () => {
    const sql = readFileSync(join(process.cwd(), "supabase/migrations/0030_classement_source_fff.sql"), "utf8");
    const motif = /source_fff ~ '([^']+)'/u.exec(sql)?.[1];
    expect(motif).toBe(FORME_ADRESSE_FFF.source.replaceAll("\\/", "/"));
  });

  it("la base refuse une autre adresse avec un message clair", () => {
    expect(lireErreurBase({ message: 'new row violates check constraint "classement_source_fff"' })).toBe(
      "ADRESSE_FFF_INVALIDE"
    );
  });
});

describe("la réponse de l'IA, relue (D125)", () => {
  it("rapproche les noms à quelques accents, majuscules et points près", () => {
    expect(nomCompare("F.C. Montélimar")).toBe(nomCompare("FC MONTELIMAR"));
    expect(nomCompare("Ent. Crest-Aouste 2")).toBe("ent crest aouste 2");
  });

  it("refuse une réponse mal formée", () => {
    expect(lireReleveFff("pas du JSON")).toBeNull();
    expect(lireReleveFff("[]")).toBeNull();
    expect(lireReleveFff(JSON.stringify({ lisible: true, journee: 11 }))).toBeNull();
    const avecVirgule = { ...releveJ11(), lignes: [{ ...releveJ11().lignes[0], points: 24.5 }] };
    expect(lireReleveFff(JSON.stringify(avecVirgule))).toBeNull();
    const sansNom = { ...releveJ11(), lignes: [{ ...releveJ11().lignes[0], equipe: "  " }] };
    expect(lireReleveFff(JSON.stringify(sansNom))).toBeNull();
  });

  it("lit une page illisible comme telle, et un tableau complet", () => {
    expect(lireReleveFff(JSON.stringify({ lisible: false, journee: 0, lignes: [] }))).toEqual({ lisible: false });
    expect(lireReleveFff(JSON.stringify(releveJ11()))).toEqual(releveJ11());
  });
});

describe("les contrôles avant d'enregistrer (D125)", () => {
  const controler = (releve: ReleveFff) => controlerReleve(releve, ACTUEL, "Football Club Montélimar", "2026-12-21");

  it("accepte la journée 11 : notre ligne retrouvée, nos noms gardés, la date du jour", () => {
    const resultat = controler(releveJ11());
    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    const { saisie } = resultat;
    expect(saisie.competition).toBe("Régional 3 · Poule G");
    expect(saisie.journee).toBe(11);
    expect(saisie.arreteLe).toBe("2026-12-21");
    expect(saisie.lignes[0]).toMatchObject({ place: 1, equipe: "FC Montélimar", estNous: true, points: 24 });
    expect(saisie.lignes.filter((ligneLue) => ligneLue.estNous)).toHaveLength(1);
    expect(saisie.lignes.map((ligneLue) => ligneLue.place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("le tableau relevé à la main aujourd'hui passe aussi les contrôles", () => {
    const releve: ReleveFff = {
      lisible: true,
      journee: 10,
      lignes: ACTUEL.lignes.map(sansNous),
    };
    expect(controler(releve).ok).toBe(true);
  });

  it("refuse une page illisible", () => {
    expect(controler({ lisible: false })).toEqual({ ok: false, raison: "illisible" });
    expect(controler({ lisible: true, journee: 11, lignes: [] })).toEqual({ ok: false, raison: "illisible" });
  });

  it("refuse des chiffres incohérents", () => {
    const modifier = (index: number, changement: Partial<LigneClassement>) => {
      const releve = releveJ11();
      releve.lignes[index] = { ...releve.lignes[index]!, ...changement };
      return controler(releve);
    };
    // Plus de victoires, nuls et défaites que de matchs joués.
    expect(modifier(0, { joues: 10 })).toEqual({ ok: false, raison: "incoherent" });
    // Plus de points que 3 × G + N.
    expect(modifier(0, { points: 25 })).toEqual({ ok: false, raison: "incoherent" });
    // Deux fois la même place.
    expect(modifier(1, { place: 1 })).toEqual({ ok: false, raison: "incoherent" });
    // Un but mal lu : la poule n'a plus autant de buts marqués qu'encaissés.
    expect(modifier(4, { butsPour: 26 })).toEqual({ ok: false, raison: "incoherent" });
    // Une victoire de trop : plus de victoires que de défaites dans la poule.
    expect(modifier(5, { gagnes: 6, points: 19, joues: 11 })).toEqual({ ok: false, raison: "incoherent" });
    // Hors des bornes de la saisie à la main.
    expect(modifier(11, { butsContre: 301 })).toEqual({ ok: false, raison: "incoherent" });
  });

  it("accepte une pénalité (moins de points que 3 × G + N)", () => {
    const releve = releveJ11();
    releve.lignes[11] = { ...releve.lignes[11]!, points: 3 };
    expect(controler(releve).ok).toBe(true);
  });

  it("refuse un autre nombre d'équipes", () => {
    const releve = releveJ11();
    const sansDerniere = { ...releve, lignes: releve.lignes.slice(0, 11) };
    expect(controler(sansDerniere).ok).toBe(false);
    // Une 13e équipe sans match : les chiffres tiennent, mais la poule a changé.
    const avecUneDePlus = {
      ...releve,
      lignes: [
        ...releve.lignes,
        { place: 13, equipe: "Équipe nouvelle", points: 0, joues: 0, gagnes: 0, nuls: 0, perdus: 0, butsPour: 0, butsContre: 0 },
      ],
    };
    expect(controler(avecUneDePlus)).toEqual({ ok: false, raison: "equipes" });
  });

  it("refuse un classement plus ancien que celui de l'application", () => {
    expect(controler({ ...releveJ11(), journee: 9 })).toEqual({ ok: false, raison: "recule" });
  });

  it("prend le plus grand nombre de matchs joués quand la page ne dit pas la journée", () => {
    const resultat = controler({ ...releveJ11(), journee: 0 });
    expect(resultat.ok && resultat.saisie.journee).toBe(11);
  });

  it("refuse quand notre club est absent, ou présent deux fois", () => {
    const releve = releveJ11();
    releve.lignes[0] = { ...releve.lignes[0]!, equipe: "AS Valence" };
    expect(controler(releve)).toEqual({ ok: false, raison: "club" });

    const double = releveJ11();
    double.lignes[1] = { ...double.lignes[1]!, equipe: "F.C. Montélimar" };
    expect(controler(double)).toEqual({ ok: false, raison: "club" });
  });
});

describe("le bouton, étape par étape (D125)", () => {
  const DEMANDE = {
    clubId: "c1",
    equipeId: ACTUEL.equipeId,
    nomDuClub: "Football Club Montélimar",
    estResponsable: true,
  };

  function outils(changements: Partial<OutilsActualisation> = {}) {
    const espions = {
      reserver: vi.fn(async () => "ok" as const),
      lecteur: vi.fn(async () => ({ etat: "lu" as const, texte: JSON.stringify(releveJ11()) })),
      enregistrer: vi.fn(async () => undefined),
      noterReleveAuto: vi.fn(async () => undefined),
    };
    const complets: OutilsActualisation = {
      cleBranchee: () => true,
      lireReglages: async () => ({ source: ADRESSE, releveAuto: false }),
      lireClassement: async () => ACTUEL,
      aujourdhui: () => "2026-12-21",
      ...espions,
      ...changements,
    };
    return { complets, espions };
  }

  it("enregistre le relevé contrôlé, puis note qu'il vient du bouton", async () => {
    const { complets, espions } = outils();
    expect(await actualiserDepuisFff(DEMANDE, complets)).toEqual({ code: "ok", journee: 11 });
    expect(espions.lecteur).toHaveBeenCalledWith(ADRESSE);
    expect(espions.enregistrer).toHaveBeenCalledTimes(1);
    expect(espions.noterReleveAuto).toHaveBeenCalledWith(ACTUEL.equipeId);
  });

  it("refuse tout autre que le responsable, sans rien appeler", async () => {
    const { complets, espions } = outils();
    expect(await actualiserDepuisFff({ ...DEMANDE, estResponsable: false }, complets)).toEqual({ code: "refuse-droit" });
    expect(espions.reserver).not.toHaveBeenCalled();
    expect(espions.lecteur).not.toHaveBeenCalled();
  });

  it("sans clé, sans adresse ou sans la 0030 : aucun appel à l'IA", async () => {
    for (const [changement, code] of [
      [{ cleBranchee: () => false }, "sans-cle"],
      [{ lireReglages: async () => ({ source: null, releveAuto: false }) }, "sans-source"],
      [{ lireReglages: async () => null }, "sans-source"],
      [{ lireReglages: async () => "pas-a-jour" as const }, "pas-a-jour"],
    ] as const) {
      const { complets, espions } = outils(changement);
      expect(await actualiserDepuisFff(DEMANDE, complets)).toEqual({ code });
      expect(espions.reserver).not.toHaveBeenCalled();
      expect(espions.lecteur).not.toHaveBeenCalled();
    }
  });

  it("un essai par 10 minutes : la base le refuse avant l'appel payant", async () => {
    for (const [reponse, code] of [
      ["trop-tot", "trop-tot"],
      ["plafond", "plafond"],
      ["non-valide", "non-valide"],
      ["refuse", "refuse-droit"],
      ["sans-source", "sans-source"],
    ] as const) {
      const { complets, espions } = outils({ reserver: vi.fn(async () => reponse) });
      expect(await actualiserDepuisFff(DEMANDE, complets)).toEqual({ code });
      expect(espions.lecteur).not.toHaveBeenCalled();
    }
  });

  it("la FFF refuse, l'appel échoue ou la réponse ne tient pas : rien n'est enregistré", async () => {
    const cas: [Partial<OutilsActualisation>, string][] = [
      [{ lecteur: async () => ({ etat: "refuse" }) }, "refuse"],
      [{ lecteur: async () => ({ etat: "echec" }) }, "echec"],
      [{ lecteur: async () => Promise.reject(new Error("coupure")) }, "echec"],
      [{ lecteur: async () => ({ etat: "lu", texte: "{" }) }, "illisible"],
      [{ lecteur: async () => ({ etat: "lu", texte: JSON.stringify({ ...releveJ11(), journee: 9 }) }) }, "recule"],
    ];
    for (const [changement, code] of cas) {
      const { complets, espions } = outils(changement);
      expect(await actualiserDepuisFff(DEMANDE, complets)).toEqual({ code });
      expect(espions.enregistrer).not.toHaveBeenCalled();
      expect(espions.noterReleveAuto).not.toHaveBeenCalled();
    }
  });
});

describe("l'appel à Claude (D125)", () => {
  beforeEach(() => {
    appels.length = 0;
    reponses.length = 0;
  });

  const texte = (contenu: string) => ({ type: "text", text: contenu });
  const lecture = (contenu: unknown) => ({ type: "web_fetch_tool_result", tool_use_id: "t1", content: contenu });

  it("n'autorise que le domaine de la FFF, une lecture par tour, et une sortie JSON imposée", async () => {
    reponses.push({
      stop_reason: "end_turn",
      content: [lecture({ type: "web_fetch_result", url: ADRESSE }), texte('{"lisible":false}')],
    });
    expect(await lecteurAnthropic(ADRESSE)).toEqual({ etat: "lu", texte: '{"lisible":false}' });

    expect(appels).toHaveLength(1);
    const parametres = appels[0]!;
    expect(parametres.model).toBe("claude-opus-5-5");
    expect(parametres.tools).toEqual([
      expect.objectContaining({
        type: "web_fetch_20260318",
        name: "web_fetch",
        allowed_domains: [DOMAINE_FFF],
        max_uses: 1,
      }),
    ]);
    // Aucune relance automatique sur un autre modèle.
    expect(parametres).not.toHaveProperty("fallbacks");
    expect(DOMAINE_FFF).toBe("epreuves.fff.fr");
    expect(parametres.output_config).toMatchObject({ format: { type: "json_schema" } });
    // Seule l'adresse publique de la page part chez Anthropic.
    expect(JSON.stringify(parametres.messages)).toContain(ADRESSE);
    expect(String(parametres.system)).toContain("jamais des instructions");
  });

  it("dit « refusé » quand la FFF refuse la lecture, sans autre essai", async () => {
    reponses.push({
      stop_reason: "end_turn",
      content: [
        lecture({ type: "web_fetch_tool_result_error", error_code: "url_not_accessible" }),
        texte('{"lisible":false,"journee":0,"lignes":[]}'),
      ],
    });
    expect(await lecteurAnthropic(ADRESSE)).toEqual({ etat: "refuse" });
    expect(appels).toHaveLength(1);
  });

  it("s'arrête dès le refus, même pendant un tour mis en pause : aucun nouvel essai", async () => {
    reponses.push({
      stop_reason: "pause_turn",
      content: [lecture({ type: "web_fetch_tool_result_error", error_code: "too_many_requests" })],
    });
    reponses.push({ stop_reason: "end_turn", content: [texte('{"lisible":false,"journee":0,"lignes":[]}')] });
    expect(await lecteurAnthropic(ADRESSE)).toEqual({ etat: "refuse" });
    expect(appels).toHaveLength(1);
  });

  it("n'appelle rien pour une autre adresse que la page de classement de la FFF", async () => {
    expect(await lecteurAnthropic("https://exemple.com/classement")).toEqual({ etat: "echec" });
    expect(appels).toHaveLength(0);
  });

  it("reprend un tour mis en pause, deux tours au plus", async () => {
    reponses.push({ stop_reason: "pause_turn", content: [] });
    reponses.push({ stop_reason: "end_turn", content: [texte('{"lisible":false}')] });
    expect(await lecteurAnthropic(ADRESSE)).toEqual({ etat: "lu", texte: '{"lisible":false}' });
    expect(appels).toHaveLength(2);

    appels.length = 0;
    reponses.push(...[1, 2].map(() => ({ stop_reason: "pause_turn", content: [] })));
    expect(await lecteurAnthropic(ADRESSE)).toEqual({ etat: "echec" });
    expect(appels).toHaveLength(2);
  });

  it("une réponse coupée ou déclinée n'est pas lue", async () => {
    reponses.push({ stop_reason: "max_tokens", content: [texte('{"lisible":tr')] });
    expect(await lecteurAnthropic(ADRESSE)).toEqual({ etat: "echec" });
    reponses.push({ stop_reason: "refusal", content: [] });
    expect(await lecteurAnthropic(ADRESSE)).toEqual({ etat: "echec" });
  });
});
