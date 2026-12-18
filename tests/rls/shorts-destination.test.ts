import { afterAll, beforeAll, describe, expect, it, type TestContext } from "vitest";

import {
  avertirEnAttente,
  clientNeuf,
  CONFIGURE,
  creerClub,
  creerCompte,
  equipeDeCategorie,
  fonctionExiste,
  inviter,
  PREFIXE_ESSAI,
  publicationPossible,
  rejoindre,
  validerClub,
  type Compte,
} from "./aide";

/**
 * Permissions de la migration 0023 (D99) : un Short va dans l'onglet « Club »
 * OU dans l'onglet « Shorts », jamais les deux.
 *   · « Club » (`shorts_de_mon_club`) : les membres du club ; ses supporters,
 *     s'il est publié et seulement ceux qui le SUIVENT. Jamais dans le fil de tous ;
 *   · « Shorts » (`shorts_de_tous`) : club publié, et supporter, staff d'un club
 *     ou joueur de 15 ans et plus (D92). Jamais dans l'onglet « Club », pas même
 *     pour les membres du club ;
 *   · la vidéo (adresse signée) et le « j'aime » suivent l'onglet du Short ;
 *   · publier dans un onglet, et en changer, restent au responsable seul,
 *     journalisés.
 *   · un seul chemin de mise en ligne : `publier_short` (le droit sur
 *     `mettre_en_ligne_short` est retiré) ; déplacer ne vaut que pour un Short en ligne ;
 *   · retirer son propre « j'aime » reste toujours permis.
 * Remplace, une fois la 0023 jouée, les tests de la 0021 (`shorts-pour-tous`) :
 * sans compte, membre parti, ne plus suivre, retirer au responsable seul, et
 * l'âge (D92) sont repris ici onglet par onglet.
 *
 * D138 (migration 0035) : UN SEUL FIL. Une sonde, à la mise en place, dit si
 * la 0035 est jouée : avant, les cas « avant 0035 » (deux onglets) ; après,
 * les cas « 0035 » : les membres du club voient TOUTES ses vidéos (de tout âge,
 * club publié ou non) ; une vidéo « tous » sort vers les autres clubs publiés
 * (15 ans et plus, D92) ; une vidéo encore « club » (d'avant) reste au club.
 */

const PRET =
  CONFIGURE &&
  (await fonctionExiste("publier_short", {
    p_id: "00000000-0000-0000-0000-000000000000",
    p_destination: "club",
  })) &&
  (await publicationPossible());

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0023_shorts_destination.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

const COMPARTIMENT = "shorts-club";
const VIDEO = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]);

type Ligne = { id: string; jaime: number | string; moi: boolean; club_id: string };
type Destination = "club" | "tous";

describe.skipIf(!PRET)("Shorts : onglet Club ou onglet Shorts (RLS, 0023)", () => {
  let respA: Compte;
  let entrA: Compte;
  let joueurA: Compte;
  let respB: Compte;
  let entrB: Compte;
  let seizeB: Compte;
  let quatorzeB: Compte;
  let fan: Compte;
  let fanAilleurs: Compte;
  let seul: Compte;
  let clubA: string;
  let clubB: string;
  const duClub = crypto.randomUUID();
  const deTous = crypto.randomUUID();
  /** Déposé, jamais publié : ni déplaçable, ni mis en ligne par l'ancien chemin. */
  const pasEnLigne = crypto.randomUUID();
  /** La sonde : publiée « tous » puis retirée ; dit si la 0035 est jouée. */
  const sonde = crypto.randomUUID();
  /** La 0035 est-elle jouée (un seul fil, D138) ? */
  let unSeulFil = false;
  /** Un cas des deux onglets (0023) : sauté une fois la 0035 jouée. */
  const avant = (nom: string, cas: () => Promise<void>) =>
    it(`${nom} (avant 0035)`, async (ctx: TestContext) => {
      if (unSeulFil) ctx.skip();
      await cas();
    });
  /** Un cas du fil unique (0035, D138) : sauté tant que la 0035 n'est pas jouée. */
  const apres = (nom: string, cas: () => Promise<void>) =>
    it(`${nom} (0035, D138)`, async (ctx: TestContext) => {
      if (!unSeulFil) ctx.skip();
      await cas();
    });
  const chemins = new Map<string, string>();

  async function monClub(compte: Compte): Promise<string[]> {
    const { data } = await compte.client.rpc("shorts_de_mon_club", { p_club: clubA });
    return ((data ?? []) as Ligne[]).map((ligne) => ligne.id).filter((id) => chemins.has(id));
  }

  async function tous(compte: Compte): Promise<string[]> {
    const { data } = await compte.client.rpc("shorts_de_tous");
    return ((data ?? []) as Ligne[]).map((ligne) => ligne.id).filter((id) => chemins.has(id));
  }

  async function lit(compte: Compte, short: string): Promise<boolean> {
    const { data } = await compte.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(chemins.get(short)!, 60);
    return typeof data?.signedUrl === "string";
  }

  async function aime(compte: Compte, short: string, oui = true): Promise<boolean> {
    const { error } = await compte.client.rpc("aimer_short", { p_short: short, p_aime: oui });
    return error === null;
  }

  function publierEspace(publie: boolean) {
    return respA.client.rpc("publier_espace_supporter", { p_club: clubA, p_publie: publie });
  }

  async function deposer(id: string): Promise<void> {
    const prepare = await respA.client.rpc("preparer_short", {
      p_club: clubA,
      p_id: id,
      p_type: "video/webm",
      p_poids: VIDEO.length,
      p_duree: 8,
      p_accord: true,
    });
    if (prepare.error !== null) throw new Error(prepare.error.message);
    const chemin = String(prepare.data);
    chemins.set(id, chemin);
    const depot = await respA.client.storage
      .from(COMPARTIMENT)
      .upload(chemin, VIDEO, { contentType: "video/webm", upsert: false });
    if (depot.error !== null) throw new Error(depot.error.message);
  }

  function publier(compte: Compte, id: string, destination: Destination | string | null) {
    return compte.client.rpc("publier_short", { p_id: id, p_destination: destination });
  }

  function deplacer(compte: Compte, id: string, destination: Destination | string | null) {
    return compte.client.rpc("deplacer_short", { p_id: id, p_destination: destination });
  }

  const ilYa = (ans: number) => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - ans);
    return date.toISOString().slice(0, 10);
  };

  async function relierFiche(resp: Compte, club: string, equipe: string, compte: Compte, ans: number) {
    const fiche = await resp.client.rpc("creer_joueur", {
      p_club: club,
      p_prenom: "Essai",
      p_nom: compte.identifiant.slice(0, 8),
      p_date_naissance: ilYa(ans),
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: null,
      p_equipe: equipe,
    });
    if (fiche.error !== null || typeof fiche.data !== "string") {
      throw new Error(`fiche : ${fiche.error?.message}`);
    }
    const lien = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: fiche.data,
      p_compte: compte.identifiant,
    });
    if (lien.error !== null) throw new Error(lien.error.message);
  }

  beforeAll(async () => {
    respA = await creerCompte("p23-respA");
    entrA = await creerCompte("p23-entrA");
    joueurA = await creerCompte("p23-joueurA");
    respB = await creerCompte("p23-respB");
    entrB = await creerCompte("p23-entrB");
    seizeB = await creerCompte("p23-seizeB");
    quatorzeB = await creerCompte("p23-quatorzeB");
    fan = await creerCompte("p23-fan");
    fanAilleurs = await creerCompte("p23-fanAilleurs");
    seul = await creerCompte("p23-seul");
    clubA = await creerClub(respA, `${PREFIXE_ESSAI} CLUB DESTINATION A`);
    clubB = await creerClub(respB, `${PREFIXE_ESSAI} CLUB DESTINATION B`);
    const seniorsA = await equipeDeCategorie(respA, clubA, "seniors_r3");
    const seniorsB = await equipeDeCategorie(respB, clubB, "seniors_r3");
    await rejoindre(entrA, await inviter(respA, clubA, "entraineur", seniorsA));
    await rejoindre(joueurA, await inviter(respA, clubA, "joueur", seniorsA));
    await rejoindre(entrB, await inviter(respB, clubB, "entraineur", seniorsB));
    // Les joueurs avec leur fiche reliée : l'âge s'y lit (D92). joueurA a 14 ans :
    // l'onglet « Club » de son club lui reste ouvert, le fil de tous non.
    await relierFiche(respA, clubA, seniorsA, joueurA, 14);
    for (const [compte, ans] of [
      [seizeB, 16],
      [quatorzeB, 14],
    ] as const) {
      await rejoindre(compte, await inviter(respB, clubB, "joueur", seniorsB));
      await relierFiche(respB, clubB, seniorsB, compte, ans);
    }
    for (const compte of [fan, fanAilleurs]) {
      const devenu = await compte.client.rpc("devenir_supporter", { p_quinze_ans: true });
      if (devenu.error !== null) throw new Error(devenu.error.message);
    }
    const fiche = await respA.client
      .from("clubs")
      .update({ numero_affiliation: "776655" })
      .eq("id", clubA)
      .select("id");
    if (fiche.error !== null) throw new Error(fiche.error.message);
    await validerClub(clubA, respA);
    await deposer(duClub);
    await deposer(deTous);
    await deposer(pasEnLigne);
    // La sonde : une vidéo « tous » d'un club pas publié. Avec la 0035, son
    // responsable la voit dans le fil de son club ; sans, non.
    await deposer(sonde);
    const sondee = await publier(respA, sonde, "tous");
    if (sondee.error !== null) throw new Error(sondee.error.message);
    const { data: fil } = await respA.client.rpc("shorts_de_mon_club", { p_club: clubA });
    unSeulFil = ((fil ?? []) as Ligne[]).some((ligne) => ligne.id === sonde);
    await respA.client.storage.from(COMPARTIMENT).remove([chemins.get(sonde)!]);
    await respA.client.rpc("retirer_short", { p_id: sonde });
    chemins.delete(sonde);
  }, 240_000);

  afterAll(async () => {
    for (const [id, chemin] of chemins) {
      await respA.client.storage.from(COMPARTIMENT).remove([chemin]);
      await respA.client.rpc("retirer_short", { p_id: id });
    }
    await publierEspace(false);
  });

  avant("publier exige un onglet valide, et reste au responsable", async () => {
    for (const mauvaise of [null, "", "les-deux", "CLUB"]) {
      const { error } = await publier(respA, duClub, mauvaise);
      expect(error?.message).toContain("shorts_destination");
    }
    for (const compte of [entrA, joueurA, respB, entrB, fan, seul]) {
      expect((await publier(compte, duClub, "club")).error).not.toBeNull();
      expect((await deplacer(compte, duClub, "tous")).error).not.toBeNull();
    }
    const anonyme = clientNeuf();
    expect((await anonyme.rpc("publier_short", { p_id: duClub, p_destination: "club" })).error).not.toBeNull();
    expect((await anonyme.rpc("deplacer_short", { p_id: duClub, p_destination: "club" })).error).not.toBeNull();
    // `peut_voir_short` ne sert qu'aux fonctions de la base : ni anon ni un compte ne l'appellent.
    for (const client of [anonyme, respA.client, fan.client]) {
      expect((await client.rpc("peut_voir_short", { p_club: clubA, p_destination: "club" })).error).not.toBeNull();
    }
    // L'ancien chemin de mise en ligne est fermé, même au responsable : il faut choisir l'onglet.
    expect((await respA.client.rpc("mettre_en_ligne_short", { p_id: pasEnLigne })).error).not.toBeNull();
    // Déplacer un Short pas encore en ligne : refusé (on le publie en choisissant).
    expect((await deplacer(respA, pasEnLigne, "tous")).error?.message).toContain("shorts_pas_en_ligne");

    expect((await publier(respA, duClub, "club")).error).toBeNull();
    expect((await publier(respA, deTous, "tous")).error).toBeNull();
    // Rejouer le même choix ne change rien ; un autre onglet est refusé, pas ignoré.
    expect((await publier(respA, duClub, "club")).error).toBeNull();
    expect((await publier(respA, duClub, "tous")).error?.message).toContain("shorts_deja_en_ligne");
    const { data } = await respA.client.rpc("shorts_du_club", { p_club: clubA });
    const lignes = (data ?? []) as { id: string; destination: string; en_ligne_le: string | null }[];
    expect(lignes.find((ligne) => ligne.id === duClub)).toMatchObject({ destination: "club" });
    expect(lignes.find((ligne) => ligne.id === deTous)).toMatchObject({ destination: "tous" });
    expect(lignes.find((ligne) => ligne.id === duClub)?.en_ligne_le).not.toBeNull();
    expect(lignes.find((ligne) => ligne.id === deTous)?.en_ligne_le).not.toBeNull();
    expect(lignes.find((ligne) => ligne.id === pasEnLigne)?.en_ligne_le ?? null).toBeNull();
    // La table reste fermée à qui n'est pas responsable : la destination ne s'écrit pas en direct.
    const direct = await entrA.client.from("shorts").update({ destination: "tous" }).eq("id", duClub).select("id");
    expect(direct.data ?? []).toHaveLength(0);
  });

  it("sans compte : aucun des deux fils, ni la vidéo, ni le « j'aime »", async () => {
    const anonyme = clientNeuf();
    expect((await anonyme.rpc("shorts_de_tous")).error).not.toBeNull();
    expect((await anonyme.rpc("shorts_de_mon_club", { p_club: clubA })).error).not.toBeNull();
    expect((await anonyme.rpc("peut_voir_les_shorts")).error).not.toBeNull();
    for (const short of [duClub, deTous]) {
      expect((await anonyme.rpc("aimer_short", { p_short: short, p_aime: true })).error).not.toBeNull();
      expect((await anonyme.rpc("aimer_short", { p_short: short, p_aime: false })).error).not.toBeNull();
      expect(
        (await anonyme.storage.from(COMPARTIMENT).createSignedUrl(chemins.get(short)!, 60)).data?.signedUrl ?? null
      ).toBeNull();
    }
  });

  avant("club pas publié : « Club » pour tout le club ; « Shorts » pour personne d'autre que le responsable", async () => {
    for (const membre of [respA, entrA, joueurA]) {
      expect(await monClub(membre)).toEqual([duClub]);
      expect(await lit(membre, duClub)).toBe(true);
      expect(await tous(membre)).toEqual([]);
    }
    expect(await aime(joueurA, duClub)).toBe(true);
    // Le Short « Shorts » d'un club pas publié : seul le responsable lit son fichier.
    expect(await lit(respA, deTous)).toBe(true);
    for (const compte of [entrA, joueurA, respB, entrB, seizeB, fan, seul]) {
      expect(await lit(compte, deTous)).toBe(false);
      expect(await aime(compte, deTous)).toBe(false);
      expect(await tous(compte)).toEqual([]);
    }
    for (const compte of [respB, entrB, seizeB, fan, fanAilleurs, seul]) {
      expect(await monClub(compte)).toEqual([]);
      expect(await lit(compte, duClub)).toBe(false);
      expect(await aime(compte, duClub)).toBe(false);
    }
  });

  avant("club publié : chaque Short dans son seul onglet", async () => {
    expect((await publierEspace(true)).error).toBeNull();
    expect((await fan.client.rpc("suivre_club", { p_club: clubA })).error).toBeNull();

    // « Club » : les membres et le supporter qui suit le club ; jamais le fil de tous.
    for (const compte of [respA, entrA, joueurA, fan]) {
      expect(await monClub(compte)).toEqual([duClub]);
      expect(await lit(compte, duClub)).toBe(true);
    }
    expect(await aime(fan, duClub)).toBe(true);
    // Un supporter qui ne suit pas A, le staff de B, un joueur de B : pas le Short « Club » de A.
    for (const compte of [fanAilleurs, respB, entrB, seizeB, seul]) {
      expect(await monClub(compte)).toEqual([]);
      expect(await lit(compte, duClub)).toBe(false);
      expect(await aime(compte, duClub)).toBe(false);
    }

    // « Shorts » : supporters, staff des clubs, joueurs de 15 ans et plus ; jamais l'onglet « Club ».
    for (const compte of [respA, entrA, respB, entrB, seizeB, fan, fanAilleurs]) {
      expect(await tous(compte)).toEqual([deTous]);
      expect(await lit(compte, deTous)).toBe(true);
    }
    expect(await aime(entrB, deTous)).toBe(true);
    for (const compte of [quatorzeB, seul, joueurA]) {
      // joueurA a 14 ans : le fil de tous lui reste fermé (D92), même pour son club,
      // alors que l'onglet « Club » de son club lui est ouvert (vu plus haut).
      expect(await tous(compte)).toEqual([]);
      expect(await lit(compte, deTous)).toBe(false);
      expect(await aime(compte, deTous)).toBe(false);
    }
  });

  avant("ne plus suivre le club : l'onglet « Club » se ferme, l'onglet « Shorts » reste", async () => {
    expect((await fan.client.rpc("suivre_club", { p_club: null })).error).toBeNull();
    expect(await monClub(fan)).toEqual([]);
    expect(await lit(fan, duClub)).toBe(false);
    expect(await aime(fan, duClub)).toBe(false);
    expect(await tous(fan)).toEqual([deTous]);
    expect((await fan.client.rpc("suivre_club", { p_club: clubA })).error).toBeNull();
    expect(await monClub(fan)).toEqual([duClub]);
  });

  avant("changer d'onglet : le Short quitte l'un pour l'autre, et c'est journalisé", async () => {
    const jaimes = async () => {
      const { data } = await respA.client.rpc("shorts_du_club", { p_club: clubA });
      const ligne = ((data ?? []) as { id: string; jaime: number | string }[]).find((l) => l.id === duClub);
      return Number(ligne?.jaime);
    };
    expect((await deplacer(respA, duClub, "tous")).error).toBeNull();
    expect(await monClub(fan)).toEqual([]);
    expect(await monClub(joueurA)).toEqual([]);
    expect((await tous(fanAilleurs)).sort()).toEqual([duClub, deTous].sort());
    expect(await lit(fanAilleurs, duClub)).toBe(true);
    // Les « j'aime » suivent le Short (le nombre, jamais qui).
    expect(await jaimes()).toBe(2);
    expect(await aime(fanAilleurs, duClub)).toBe(true);
    expect(await jaimes()).toBe(3);

    expect((await deplacer(respA, duClub, "club")).error).toBeNull();
    expect(await monClub(fan)).toEqual([duClub]);
    expect(await tous(fanAilleurs)).toEqual([deTous]);
    expect(await lit(fanAilleurs, duClub)).toBe(false);
    // Il ne voit plus le Short : il ne peut plus l'aimer, mais garde la main sur son « j'aime ».
    expect(await aime(fanAilleurs, duClub, true)).toBe(false);
    expect(await aime(fanAilleurs, duClub, false)).toBe(true);
    expect(await jaimes()).toBe(2);
    expect((await deplacer(respA, duClub, "partout")).error?.message).toContain("shorts_destination");

    // Par club d'abord (index du journal) : sans ce filtre, la base de dev, dont le
    // journal grossit à chaque série d'essais, dépasse son délai de réponse.
    const { data: journal } = await respA.client
      .from("audit_log")
      .select("action, details")
      .eq("club_id", clubA)
      .eq("table_cible", "shorts")
      .eq("ligne_id", duClub);
    const destinations = ((journal ?? []) as { details: { destination?: string } | null }[])
      .map((entree) => entree.details?.destination)
      .filter((valeur) => valeur !== undefined);
    expect(destinations).toEqual(expect.arrayContaining(["club", "tous"]));
    expect(destinations.length).toBeGreaterThanOrEqual(3);
  });

  avant("l'ancienne fonction des supporters suit les mêmes règles", async () => {
    const ids = async (compte: Compte) =>
      (((await compte.client.rpc("supporter_shorts", { p_club: clubA })).data ?? []) as Ligne[])
        .map((ligne) => ligne.id)
        .sort();
    expect(await ids(fan)).toEqual([duClub, deTous].sort());
    expect(await ids(fanAilleurs)).toEqual([deTous]);
    expect(await ids(entrB)).toEqual([]);
  });

  avant("publier, déplacer et retirer restent au responsable seul", async () => {
    for (const compte of [entrA, joueurA, respB, fan, seul]) {
      expect((await compte.client.rpc("retirer_short", { p_id: duClub })).error).not.toBeNull();
      expect((await deplacer(compte, deTous, "club")).error).not.toBeNull();
      expect((await publier(compte, pasEnLigne, "tous")).error).not.toBeNull();
    }
    const { data } = await respA.client.rpc("shorts_du_club", { p_club: clubA });
    const ids = ((data ?? []) as { id: string }[]).map((ligne) => ligne.id);
    expect(ids).toEqual(expect.arrayContaining([duClub, deTous, pasEnLigne]));
  });

  avant("un membre parti (adhésion retirée par son responsable) ne voit plus rien", async () => {
    // Dans A : l'entraîneur perd l'onglet « Club » de A.
    expect(await monClub(entrA)).toEqual([duClub]);
    const retraitA = await respA.client
      .from("adhesions")
      .delete()
      .eq("club_id", clubA)
      .eq("user_id", entrA.identifiant)
      .select("id");
    expect(retraitA.data ?? []).toHaveLength(1);
    expect(await monClub(entrA)).toEqual([]);
    expect(await lit(entrA, duClub)).toBe(false);
    expect(await aime(entrA, duClub)).toBe(false);
    // Dans B : l'entraîneur perd le fil de tous (il n'est plus le staff d'aucun club).
    expect(await tous(entrB)).toEqual([deTous]);
    const retraitB = await respB.client
      .from("adhesions")
      .delete()
      .eq("club_id", clubB)
      .eq("user_id", entrB.identifiant)
      .select("id");
    expect(retraitB.data ?? []).toHaveLength(1);
    expect((await entrB.client.rpc("peut_voir_les_shorts")).data).toBe(false);
    expect(await tous(entrB)).toEqual([]);
    expect(await lit(entrB, deTous)).toBe(false);
    expect(await aime(entrB, deTous)).toBe(false);
  });

  avant("le club se retire : plus rien hors du club, le club garde l'onglet « Club »", async () => {
    expect((await publierEspace(false)).error).toBeNull();
    for (const compte of [fan, fanAilleurs, entrB]) {
      expect(await tous(compte)).toEqual([]);
      expect(await monClub(compte)).toEqual([]);
      expect(await lit(compte, deTous)).toBe(false);
      expect(await lit(compte, duClub)).toBe(false);
    }
    expect(await monClub(joueurA)).toEqual([duClub]);
    expect(await lit(joueurA, duClub)).toBe(true);
  });

  apres("publier reste au responsable ; une vidéo publiée sans précision va à tous", async () => {
    for (const compte of [entrA, joueurA, respB, entrB, fan, seul]) {
      expect((await publier(compte, deTous, "tous")).error).not.toBeNull();
      expect((await deplacer(compte, duClub, "tous")).error).not.toBeNull();
    }
    const anonyme = clientNeuf();
    expect((await anonyme.rpc("publier_short", { p_id: deTous, p_destination: "tous" })).error).not.toBeNull();
    for (const client of [anonyme, respA.client, fan.client]) {
      expect((await client.rpc("peut_voir_short", { p_club: clubA, p_destination: "tous" })).error).not.toBeNull();
    }
    expect((await publier(respA, deTous, "tous")).error).toBeNull();
    // Une vidéo d'avant, encore réservée au club : elle se publie toujours par la base.
    expect((await publier(respA, duClub, "club")).error).toBeNull();
    const { data } = await respA.client.rpc("shorts_du_club", { p_club: clubA });
    const lignes = (data ?? []) as { id: string; destination: string }[];
    expect(lignes.find((ligne) => ligne.id === deTous)).toMatchObject({ destination: "tous" });
  });

  apres("club pas publié : tout le club voit toutes ses vidéos, même à 14 ans ; personne d'autre", async () => {
    await publierEspace(false);
    for (const membre of [respA, entrA, joueurA]) {
      expect((await monClub(membre)).sort()).toEqual([duClub, deTous].sort());
      expect(await lit(membre, deTous)).toBe(true);
      expect(await lit(membre, duClub)).toBe(true);
    }
    // joueurA a 14 ans : ses vidéos de club, oui ; le fil des autres clubs, non.
    expect(await tous(joueurA)).toEqual([]);
    expect(await aime(joueurA, deTous)).toBe(true);
    for (const compte of [respB, entrB, seizeB, quatorzeB, fan, fanAilleurs, seul]) {
      expect(await monClub(compte)).toEqual([]);
      expect(await tous(compte)).toEqual([]);
      expect(await lit(compte, deTous)).toBe(false);
      expect(await lit(compte, duClub)).toBe(false);
      expect(await aime(compte, deTous)).toBe(false);
    }
  });

  apres("club publié : la vidéo « tous » va aux autres clubs (15 ans et plus) ; celle d'avant reste au club", async () => {
    expect((await publierEspace(true)).error).toBeNull();
    for (const compte of [respA, entrA, joueurA]) {
      expect((await monClub(compte)).sort()).toEqual([duClub, deTous].sort());
    }
    for (const compte of [respB, entrB, seizeB, fanAilleurs]) {
      expect(await tous(compte)).toEqual([deTous]);
      expect(await lit(compte, deTous)).toBe(true);
      expect(await lit(compte, duClub)).toBe(false);
      expect(await aime(compte, duClub)).toBe(false);
    }
    expect(await aime(seizeB, deTous)).toBe(true);
    // Moins de 15 ans d'un autre club, ou sans club : rien.
    for (const compte of [quatorzeB, seul]) {
      expect(await tous(compte)).toEqual([]);
      expect(await lit(compte, deTous)).toBe(false);
    }
    // Un supporter du club suit tout son fil ; il ne suit pas encore : il a le fil de tous.
    expect(await tous(fan)).toEqual([deTous]);
    expect((await fan.client.rpc("suivre_club", { p_club: clubA })).error).toBeNull();
    expect((await monClub(fan)).sort()).toEqual([duClub, deTous].sort());
    expect(await lit(fan, duClub)).toBe(true);
  });

  apres("sans compte, rien ; un membre parti ne voit plus les vidéos de son ancien club", async () => {
    const anonyme = clientNeuf();
    expect((await anonyme.rpc("shorts_de_mon_club", { p_club: clubA })).error).not.toBeNull();
    expect(
      (await anonyme.storage.from(COMPARTIMENT).createSignedUrl(chemins.get(deTous)!, 60)).data?.signedUrl ?? null
    ).toBeNull();
    await publierEspace(false);
    expect((await monClub(entrA)).sort()).toEqual([duClub, deTous].sort());
    const retrait = await respA.client
      .from("adhesions")
      .delete()
      .eq("club_id", clubA)
      .eq("user_id", entrA.identifiant)
      .select("id");
    expect(retrait.data ?? []).toHaveLength(1);
    expect(await monClub(entrA)).toEqual([]);
    expect(await lit(entrA, deTous)).toBe(false);
  });
});
