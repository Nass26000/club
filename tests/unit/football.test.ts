import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { textes } from "@/textes/fr";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ALaUne, Classements, JourneesChampionnats } from "@/components/supporter/ActuFootball";
import { MonEquipe } from "@/components/supporter/MonEquipe";
import {
  lireActusLequipe,
  lireClassements,
  lireJournees,
  oublierLaPause,
} from "@/lib/football/donnees";
import {
  classementsComplets,
  equipeRetenue,
  equipesConnues,
  identifiantEquipe,
} from "@/lib/football/equipe";
import {
  adresseSure,
  decoderEntites,
  formaterCoupDEnvoi,
  issuePour,
  journeesDe,
  jourDeParis,
  lireClassement,
  lireFlux,
  lireMatchs,
  matchsDeLEquipe,
  type MatchCourt,
} from "@/lib/football/lecture";

/**
 * Actu football (D93). Des réponses écrites à la main, au format de L'Équipe
 * (RSS) et de football-data.org (JSON) : aucun appel réseau ici.
 */

function article(titre: string, lien: string, photo: string, date = "Fri, 04 Dec 2026 23:22:24 +0100") {
  return `<item><title>${titre}</title><link>${lien}</link><description><![CDATA[<img src="${photo}">Résumé]]></description><enclosure url="${photo}" length="1" type="image/jpeg"></enclosure><pubDate>${date}</pubDate></item>`;
}

const PHOTO = "https://medias.lequipe.fr/img-photo-jpg/a/1/0:0,2000:1333-828-552-75/9d7b3.jpg";
const LIEN = (n: number) =>
  `https://www.lequipe.fr/Football/Actualites/article-${n}/17485${n}#at_medium=RSS_feeds`;

describe("Actu football : le flux de L'Équipe", () => {
  it("garde les 3 premiers articles, avec titre décodé, lien sans suivi et photo", () => {
    const xml = `<?xml version="1.0"?><rss><channel><title>Foot</title>${[1, 2, 3, 4]
      .map((n) => article(`En l&#039;absence de Diop &amp; co ${n}`, LIEN(n), PHOTO))
      .join("")}</channel></rss>`;
    const articles = lireFlux(xml, 3);
    expect(articles).toHaveLength(3);
    expect(articles[0]).toEqual({
      titre: "En l'absence de Diop & co 1",
      lien: "https://www.lequipe.fr/Football/Actualites/article-1/174851",
      photo: PHOTO,
      publieLe: "2026-12-04T22:22:24.000Z",
    });
  });

  it("écarte un lien hors de lequipe.fr ou en http, et une photo d'un autre domaine", () => {
    const xml = [
      article("Piège", "https://lequipe.fr.exemple.com/x", PHOTO),
      article("Pas chiffré", "http://www.lequipe.fr/Football/x", PHOTO),
      article("Script", "javascript:alert(1)", PHOTO),
      article("Bonne", LIEN(5), "https://exemple.com/photo.jpg"),
    ].join("");
    const articles = lireFlux(xml, 3);
    expect(articles).toHaveLength(1);
    expect(articles[0]?.titre).toBe("Bonne");
    expect(articles[0]?.photo).toBeNull();
  });

  it("sans photo, L'Équipe met son logo : on ne le montre pas", () => {
    const xml = `<item><title>Sans photo</title><link>${LIEN(8)}</link><description><![CDATA[<img src="${PHOTO}" alt="Logo L'ÉQUIPE">Résumé]]></description><enclosure url="${PHOTO}" type="image/jpeg"></enclosure></item>`;
    expect(lireFlux(xml, 3)[0]).toMatchObject({ titre: "Sans photo", photo: null });
  });

  it("écarte les vidéos de L'Équipe : seulement les articles écrits", () => {
    const xml = [
      article("Vidéo", "https://www.lequipe.fr/Football/Video/le-resume/1234", PHOTO),
      article("Article", LIEN(9), PHOTO),
    ].join("");
    expect(lireFlux(xml, 3).map((a) => a.titre)).toEqual(["Article"]);
  });

  it("rend une balise piégée du titre en texte, jamais en HTML", () => {
    const xml = article("&lt;script&gt;alert(1)&lt;/script&gt;Titre <b>gras</b>", LIEN(6), PHOTO);
    const [premier] = lireFlux(xml, 3);
    expect(premier?.titre).not.toContain("<");
    expect(premier?.titre).toContain("Titre gras");
  });

  it("lit un titre en CDATA et coupe un titre trop long", () => {
    const long = "A".repeat(400);
    const [premier] = lireFlux(article(`<![CDATA[${long}]]>`, LIEN(7), PHOTO), 3);
    expect(premier?.titre.length).toBeLessThanOrEqual(200);
    expect(premier?.titre.endsWith("…")).toBe(true);
  });

  it("flux vide, cassé ou sans article : aucune actu", () => {
    expect(lireFlux("", 3)).toEqual([]);
    expect(lireFlux("<html>Access Denied</html>", 3)).toEqual([]);
    expect(lireFlux("<rss><channel><item><title>Sans lien</title></item>", 3)).toEqual([]);
  });

  it("décode les entités connues et laisse les autres", () => {
    expect(decoderEntites("&eacute; &#233; &#xE9; &quot;")).toBe('&eacute; é é "');
    expect(adresseSure("https://user:mdp@www.lequipe.fr/x", "www.lequipe.fr")).toBeNull();
  });
});

const CLASSEMENT = {
  standings: [
    { type: "HOME", table: [] },
    {
      type: "TOTAL",
      table: [
        { position: 2, team: { id: 1045, name: "Paris FC", shortName: "Paris FC" }, playedGames: 13, points: 23 },
        { position: 1, team: { id: 524, name: "Paris Saint-Germain FC", shortName: "PSG" }, playedGames: 13, points: 32 },
        { position: 3, team: { name: "Olympique de Marseille" }, playedGames: 13, points: 21 },
        { position: 4, team: {}, playedGames: 13, points: 20 },
        { position: "5", team: { shortName: "Lyon" }, playedGames: 13, points: 19 },
      ],
    },
  ],
};

describe("Actu football : les classements", () => {
  it("lit le classement général, rangé par place, nom court sinon nom complet", () => {
    expect(lireClassement(CLASSEMENT)).toEqual([
      { place: 1, equipe: "PSG", equipeId: 524, joues: 13, points: 32 },
      { place: 2, equipe: "Paris FC", equipeId: 1045, joues: 13, points: 23 },
      { place: 3, equipe: "Olympique de Marseille", equipeId: null, joues: 13, points: 21 },
    ]);
  });

  it("une réponse de travers ne donne aucune ligne", () => {
    expect(lireClassement(null)).toEqual([]);
    expect(lireClassement({ message: "The resource you are looking for is restricted." })).toEqual([]);
    expect(lireClassement({ standings: "non" })).toEqual([]);
  });
});

function match(
  id: number,
  journee: number,
  status: string,
  utcDate: string,
  code = "FL1",
  score: [number, number] | null = null
) {
  return {
    id,
    competition: { code },
    matchday: journee,
    status,
    utcDate,
    homeTeam: { shortName: `Dom ${id}` },
    awayTeam: { shortName: `Ext ${id}` },
    score: { fullTime: { home: score?.[0] ?? null, away: score?.[1] ?? null } },
  };
}

describe("Actu football : la dernière journée et la prochaine", () => {
  const matchs = lireMatchs({
    matches: [
      match(1, 12, "FINISHED", "2026-11-29T20:00:00Z", "FL1", [2, 1]),
      match(2, 12, "FINISHED", "2026-11-28T16:00:00Z", "FL1", [0, 0]),
      match(3, 13, "TIMED", "2026-12-06T20:00:00Z"),
      match(4, 13, "SCHEDULED", "2026-12-05T19:00:00Z"),
      // Un match en retard d'une journée lointaine, joué cette semaine :
      match(5, 23, "FINISHED", "2026-12-02T18:00:00Z", "PD", [1, 0]),
      match(6, 14, "FINISHED", "2026-11-30T18:00:00Z", "PD", [3, 2]),
      match(7, 15, "TIMED", "2026-12-07T18:00:00Z", "PD"),
      match(8, 13, "POSTPONED", "2026-12-06T18:00:00Z"),
      match(9, 13, "TIMED", "2026-12-06T18:00:00Z", "CL"),
      // Une coupe nationale : écartée.
      match(11, 5, "TIMED", "2026-12-06T18:00:00Z", "FAC"),
    ],
  });

  it("garde les 5 championnats et la Ligue des champions, écarte les matchs reportés", () => {
    expect(matchs.map((m) => m.id).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 9]);
  });

  it("un match de Ligue des champions sans numéro de journée (phase finale) est gardé, journée 0", () => {
    const [finale] = lireMatchs({
      matches: [{ ...match(12, 1, "TIMED", "2027-05-29T19:00:00Z", "CL"), matchday: null }],
    });
    expect(finale).toMatchObject({ championnat: "CL", journee: 0 });
    expect(lireMatchs({ matches: [{ ...match(13, 1, "TIMED", "2027-05-29T19:00:00Z"), matchday: null }] })).toEqual([]);
  });

  it("les journées des championnats ne mélangent jamais la Ligue des champions", () => {
    expect(journeesDe(matchs, "FL1").prochaine?.matchs.some((m) => m.championnat === "CL")).toBe(
      false
    );
  });

  it("donne la journée jouée juste avant la prochaine, les matchs par heure", () => {
    const j = journeesDe(matchs, "FL1");
    expect(j.derniere?.numero).toBe(12);
    expect(j.derniere?.matchs.map((m) => m.id)).toEqual([2, 1]);
    expect(j.derniere?.matchs[1]).toMatchObject({ butsDomicile: 2, butsExterieur: 1 });
    expect(j.prochaine?.numero).toBe(13);
    expect(j.prochaine?.matchs.map((m) => m.id)).toEqual([4, 3]);
    expect(j.prochaine?.matchs[0]?.butsDomicile).toBeNull();
  });

  it("un match en retard d'une journée lointaine ne remplace pas la dernière journée", () => {
    const j = journeesDe(matchs, "PD");
    expect(j.derniere?.numero).toBe(14);
    expect(j.prochaine?.numero).toBe(15);
  });

  it("un match en retard d'une journée passée ne remplace pas la prochaine journée", () => {
    const rattrapage = lireMatchs({
      matches: [
        match(20, 8, "TIMED", "2026-12-09T19:00:00Z", "PD"),
        match(21, 15, "TIMED", "2026-12-12T20:00:00Z", "PD"),
        match(22, 15, "TIMED", "2026-12-13T20:00:00Z", "PD"),
        match(23, 14, "FINISHED", "2026-11-30T20:00:00Z", "PD", [1, 0]),
      ],
    });
    const j = journeesDe(rattrapage, "PD");
    expect(j.prochaine?.numero).toBe(15);
    expect(j.prochaine?.matchs.map((m) => m.id)).toEqual([21, 22]);
    expect(j.derniere?.numero).toBe(14);
  });

  it("en plein week-end, la journée commencée reste la prochaine, avec ses matchs joués", () => {
    const weekEnd = lireMatchs({
      matches: [
        match(30, 11, "FINISHED", "2026-11-28T14:30:00Z", "BL1", [3, 3]),
        match(31, 11, "FINISHED", "2026-11-29T14:30:00Z", "BL1", [5, 0]),
        match(32, 12, "FINISHED", "2026-12-04T19:30:00Z", "BL1", [2, 1]),
        match(33, 12, "TIMED", "2026-12-05T14:30:00Z", "BL1"),
        match(34, 13, "TIMED", "2026-12-11T19:30:00Z", "BL1"),
        match(35, 13, "TIMED", "2026-12-12T14:30:00Z", "BL1"),
      ],
    });
    const j = journeesDe(weekEnd, "BL1");
    expect(j.prochaine?.numero).toBe(12);
    expect(j.prochaine?.matchs.map((m) => m.id)).toEqual([32, 33]);
    expect(j.derniere?.numero).toBe(11);
  });

  it("championnat en pause ou sans données : rien à montrer, sans erreur", () => {
    const pause: MatchCourt[] = matchs.filter((m) => m.championnat === "FL1" && m.etat === "joue");
    expect(journeesDe(pause, "FL1")).toMatchObject({ derniere: { numero: 12 }, prochaine: null });
    expect(journeesDe([], "BL1")).toEqual({ championnat: "BL1", derniere: null, prochaine: null });
    expect(lireMatchs({ matches: [{ id: "x" }] })).toEqual([]);
  });

  it("un match en cours compte dans la prochaine journée, avec son score", () => {
    const enCours = lireMatchs({
      matches: [match(10, 16, "IN_PLAY", "2026-12-05T19:00:00Z", "SA", [1, 1])],
    });
    expect(journeesDe(enCours, "SA").prochaine?.matchs[0]).toMatchObject({
      etat: "en_cours",
      butsDomicile: 1,
    });
  });
});

describe("Actu football : Mon équipe (D94)", () => {
  function avecEquipes(
    id: number,
    status: string,
    utcDate: string,
    domicile: number,
    exterieur: number,
    code = "FL1",
    score: [number, number] | null = null
  ) {
    return {
      ...match(id, code === "CL" ? 6 : 13, status, utcDate, code, score),
      homeTeam: { id: domicile, shortName: `Équipe ${domicile}` },
      awayTeam: { id: exterieur, shortName: `Équipe ${exterieur}` },
    };
  }
  const OM = 516;
  const matchs = lireMatchs({
    matches: [
      avecEquipes(1, "FINISHED", "2026-11-22T20:00:00Z", OM, 2),
      avecEquipes(2, "FINISHED", "2026-11-29T20:00:00Z", 3, OM, "FL1", [1, 2]),
      avecEquipes(3, "TIMED", "2026-12-10T20:00:00Z", OM, 4, "CL"),
      avecEquipes(4, "TIMED", "2026-12-06T20:00:00Z", 5, OM),
      avecEquipes(5, "TIMED", "2026-12-06T18:00:00Z", 6, 7),
    ],
  });

  it("le dernier match joué (le plus récent) et le prochain (le plus proche)", () => {
    const { dernier, prochain } = matchsDeLEquipe(matchs, OM);
    expect(dernier?.id).toBe(2);
    expect(prochain?.id).toBe(4);
  });

  it("un match de Ligue des champions compte, et un match en cours passe devant", () => {
    const sansChampionnat = matchs.filter((m) => m.id !== 4);
    expect(matchsDeLEquipe(sansChampionnat, OM).prochain?.championnat).toBe("CL");
    const enCours = lireMatchs({
      matches: [avecEquipes(9, "IN_PLAY", "2026-12-05T19:00:00Z", 8, OM, "FL1", [0, 0])],
    });
    expect(matchsDeLEquipe([...matchs, ...enCours], OM).prochain?.id).toBe(9);
  });

  it("une équipe sans match : rien, sans erreur", () => {
    expect(matchsDeLEquipe(matchs, 999)).toEqual({ dernier: null, prochain: null });
  });

  it("l'issue se lit du côté de l'équipe, à domicile comme à l'extérieur", () => {
    const [aDomicile] = lireMatchs({ matches: [avecEquipes(10, "FINISHED", "2026-11-01T20:00:00Z", OM, 2, "FL1", [0, 1])] });
    const dehors = matchs.find((m) => m.id === 2);
    expect(aDomicile && issuePour(aDomicile, OM)).toBe("defaite");
    expect(dehors && issuePour(dehors, OM)).toBe("victoire");
    expect(dehors && issuePour(dehors, 3)).toBe("defaite");
    expect(dehors && issuePour(dehors, 999)).toBeNull();
  });

  it("le cookie ne garde qu'un identifiant entier positif", () => {
    expect(identifiantEquipe("516")).toBe(516);
    for (const piege of ["", "0", "-5", "5.2", "516abc", "<script>", "99999999999", undefined, 516]) {
      expect(identifiantEquipe(piege)).toBeNull();
    }
  });

  it("le menu liste les équipes des 5 championnats ; une équipe inconnue est ignorée", () => {
    const classements = [
      { code: "FL1" as const, lignes: [{ place: 1, equipe: "OM", equipeId: OM, joues: 13, points: 30 }] },
      { code: "PL" as const, lignes: null },
      { code: "CL" as const, lignes: [{ place: 1, equipe: "Arsenal", equipeId: 57, joues: 6, points: 18 }] },
    ];
    const equipes = equipesConnues(classements);
    expect(equipes).toEqual([{ id: OM, nom: "OM", championnat: "FL1" }]);
    expect(equipeRetenue(OM, equipes)?.nom).toBe("OM");
    expect(equipeRetenue(57, equipes)).toBeNull();
    expect(equipeRetenue(null, equipes)).toBeNull();
  });

  it("la carte : deux moitiés, le score dans un hexagone, l'équipe en vert, aucun logo", () => {
    const html = renderToStaticMarkup(
      createElement(MonEquipe, {
        equipe: { id: OM, nom: "OM", championnat: "FL1" },
        equipes: [{ id: OM, nom: "OM", championnat: "FL1" }],
        matchs,
      })
    );
    expect(html).toContain('data-test="dernier-match"');
    expect(html).toContain('data-test="prochain-match"');
    expect(html).toContain("1 – 2");
    expect(html).toContain(textes.football.issues.victoire);
    expect(html).toContain("hexagone-plein");
    expect(html).not.toContain("<img");
  });

  it("une moitié sans match dit « pas de match dans les 10 jours »", () => {
    const equipe = { id: OM, nom: "OM", championnat: "FL1" as const };
    const html = renderToStaticMarkup(
      createElement(MonEquipe, {
        equipe,
        equipes: [equipe],
        matchs: matchs.filter((m) => m.etat === "joue"),
      })
    );
    expect(html.split(textes.football.pasDeMatchEquipe)).toHaveLength(2);
    expect(html).toContain('data-test="prochain-match"');
  });

  it("équipe choisie mais classement manquant : « indisponible », jamais « choisis ton équipe »", () => {
    const html = renderToStaticMarkup(
      createElement(MonEquipe, {
        equipe: null,
        equipes: [],
        matchs,
        choix: OM,
        classementsComplets: false,
      })
    );
    expect(html).toContain('data-test="mon-equipe-indisponible"');
    expect(html).not.toContain('data-test="menu-equipe"');
    expect(
      classementsComplets([
        { code: "FL1", lignes: [] },
        { code: "PL", lignes: null },
      ])
    ).toBe(false);
  });

  it("sans équipe : le menu pour choisir ; service coupé : « indisponible »", () => {
    const equipes = [{ id: OM, nom: "OM", championnat: "FL1" as const }];
    const vide = renderToStaticMarkup(createElement(MonEquipe, { equipe: null, equipes, matchs }));
    expect(vide).toContain('data-test="menu-equipe"');
    const coupe = renderToStaticMarkup(
      createElement(MonEquipe, { equipe: equipes[0] ?? null, equipes, matchs: null })
    );
    expect(coupe).toContain('data-test="mon-equipe-indisponible"');
  });
});

describe("Actu football : les heures, à Paris", () => {
  it("heure d'hiver (UTC+1) et heure d'été (UTC+2)", () => {
    expect(formaterCoupDEnvoi("2026-12-06T20:00:00Z")).toBe("dim. 6 déc. · 21:00");
    expect(formaterCoupDEnvoi("2027-05-15T19:00:00Z")).toBe("sam. 15 mai · 21:00");
  });

  it("le jour de Paris, même tard le soir en UTC", () => {
    expect(jourDeParis(new Date("2026-12-04T23:30:00Z"), 0)).toBe("2026-12-05");
    expect(jourDeParis(new Date("2026-12-04T23:30:00Z"), -10)).toBe("2026-11-25");
  });
});

describe("Actu football : sans clé, ou service en panne", () => {
  const avant = process.env.FOOTBALL_DATA_API_KEY;
  afterEach(() => {
    vi.unstubAllGlobals();
    oublierLaPause();
    if (avant === undefined) delete process.env.FOOTBALL_DATA_API_KEY;
    else process.env.FOOTBALL_DATA_API_KEY = avant;
  });

  it("sans clé : tout est indisponible, et aucun appel ne part", async () => {
    delete process.env.FOOTBALL_DATA_API_KEY;
    const appel = vi.fn();
    vi.stubGlobal("fetch", appel);
    expect((await lireClassements()).every((c) => c.lignes === null)).toBe(true);
    expect(await lireJournees(new Date("2026-12-05T12:00:00Z"))).toBeNull();
    expect(appel).not.toHaveBeenCalled();
  });

  it("limite atteinte (429) : indisponible, pas de nouvel essai ; la clé part dans l'en-tête", async () => {
    process.env.FOOTBALL_DATA_API_KEY = "cle-de-test";
    const appel = vi.fn(async () => new Response("{}", { status: 429 }));
    vi.stubGlobal("fetch", appel);
    const classements = await lireClassements();
    expect(classements.map((c) => c.code)).toEqual(["FL1", "PL", "PD", "SA", "BL1", "CL"]);
    expect(classements.every((c) => c.lignes === null)).toBe(true);
    expect(appel).toHaveBeenCalledTimes(6);
    const options = appel.mock.calls[0] as unknown as [string, RequestInit];
    expect(options[0].startsWith("https://api.football-data.org/v4/")).toBe(true);
    expect(options[1].headers).toEqual({ "X-Auth-Token": "cle-de-test" });
  });

  it("après une erreur, plus aucun appel pendant une minute (Next ne garde pas les erreurs)", async () => {
    process.env.FOOTBALL_DATA_API_KEY = "cle-de-test";
    const appel = vi.fn(async () => new Response("{}", { status: 429 }));
    vi.stubGlobal("fetch", appel);
    await lireClassements();
    const avant = appel.mock.calls.length;
    expect((await lireClassements()).every((c) => c.lignes === null)).toBe(true);
    expect(await lireJournees(new Date("2026-12-05T12:00:00Z"))).toBeNull();
    expect(appel.mock.calls.length).toBe(avant);
  });

  it("une moitié des matchs manque : indisponible, jamais « pas de match »", async () => {
    process.env.FOOTBALL_DATA_API_KEY = "cle-de-test";
    let rang = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        rang++ === 0
          ? new Response(JSON.stringify({ matches: [] }), { status: 200 })
          : Promise.reject(new Error("délai dépassé"))
      )
    );
    expect(await lireJournees(new Date("2026-12-05T12:00:00Z"))).toBeNull();
  });

  it("le flux de L'Équipe ne répond pas, ou répond une page d'erreur : indisponible", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("réseau"))));
    expect(await lireActusLequipe()).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Access Denied", { status: 403 })));
    expect(await lireActusLequipe()).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>Access Denied</html>")));
    expect(await lireActusLequipe()).toBeNull();
  });

  it("chaque partie dit « indisponible » à l'écran, et seulement elle", () => {
    const aLaUne = renderToStaticMarkup(createElement(ALaUne, { articles: null }));
    const journees = renderToStaticMarkup(createElement(JourneesChampionnats, { journees: null }));
    const classements = renderToStaticMarkup(
      createElement(Classements, {
        classements: [
          { code: "FL1", lignes: null },
          {
            code: "PL",
            lignes: [{ place: 1, equipe: "Arsenal", equipeId: 57, joues: 13, points: 30 }],
          },
        ],
      })
    );
    const indispo = textes.football.indisponible.replace("'", "&#x27;");
    expect(aLaUne).toContain(indispo);
    expect(journees).toContain(indispo);
    expect(classements.split(indispo)).toHaveLength(2);
    expect(classements).toContain("Arsenal");
    expect(classements).not.toContain("<img");
  });

  it("la clé reste côté serveur : lue dans donnees.ts seul, jamais NEXT_PUBLIC_, jamais côté client", () => {
    const racine = join(__dirname, "..", "..", "src");
    const fichiers = lister(racine);
    const lecteurs = fichiers.filter((f) => lire(f).includes("FOOTBALL_DATA_API_KEY"));
    expect(lecteurs.map((f) => f.slice(racine.length))).toEqual(["/lib/football/donnees.ts"]);
    expect(fichiers.some((f) => /NEXT_PUBLIC_FOOTBALL/u.test(lire(f)))).toBe(false);
    const clients = fichiers.filter((f) => /^\s*["']use client["']/u.test(lire(f)));
    expect(clients.length).toBeGreaterThan(0);
    for (const client of clients) {
      expect(lire(client), client).not.toMatch(/@\/lib\/football\/donnees/u);
    }
  });
});

function lire(chemin: string): string {
  return readFileSync(chemin, "utf8");
}

function lister(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return lister(chemin);
    return /\.(ts|tsx)$/u.test(nom) ? [chemin] : [];
  });
}
