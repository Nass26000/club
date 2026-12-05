import { afterAll, beforeAll, describe, expect, it } from "vitest";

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
  rejoindre,
  type Compte,
} from "./aide";

/**
 * Permissions de la migration 0021 (D92) : la page Shorts.
 *   · onglet « Club » (`shorts_de_mon_club`) : les membres du club, même s'il
 *     n'est pas publié ; ses supporters, s'il l'est ; personne d'autre ;
 *   · onglet « Shorts » (`shorts_de_tous`) : les Shorts des clubs PUBLIÉS,
 *     pour les supporters, le staff d'un club et les joueurs de 15 ans et plus
 *     (âge lu sur la fiche reliée au compte : sans fiche, fermé) ; ni un compte
 *     sans club, ni personne sans compte ;
 *   · la vidéo (adresse signée) et le « j'aime » suivent les mêmes règles ;
 *   · publier reste au responsable seul.
 * En attente tant que la 0021 n'est pas jouée.
 */

// Après la 0023 (D99), un Short n'est plus dans les deux onglets à la fois :
// ces cas sont repris onglet par onglet dans `shorts-destination.test.ts`.
const AVEC_0023 =
  CONFIGURE &&
  (await fonctionExiste("publier_short", {
    p_id: "00000000-0000-0000-0000-000000000000",
    p_destination: "club",
  }));
const PRET = CONFIGURE && !AVEC_0023 && (await fonctionExiste("shorts_de_tous"));

if (AVEC_0023) {
  avertirEnAttente(
    "0023 jouée : les règles de la 0021 sont vérifiées par shorts-destination.test.ts (D99)"
  );
} else if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0021_shorts_pour_tous.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

const COMPARTIMENT = "shorts-club";
const VIDEO = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]);

type Ligne = { id: string; jaime: number | string; moi: boolean; club_id: string; club_nom: string };

describe.skipIf(!PRET)("Shorts pour tous (RLS, 0021)", () => {
  let respA: Compte;
  let joueurA: Compte;
  let entrA: Compte;
  let respB: Compte;
  let entrB: Compte;
  let joueurB: Compte;
  let seizeB: Compte;
  let quatorzeB: Compte;
  let fan: Compte;
  let seul: Compte;
  let clubA: string;
  let clubB: string;
  const nomA = `${PREFIXE_ESSAI} CLUB SHORTS A`;
  const short = crypto.randomUUID();
  let chemin = "";

  async function monClub(compte: Compte, club: string): Promise<Ligne[]> {
    const { data } = await compte.client.rpc("shorts_de_mon_club", { p_club: club });
    return (data ?? []) as Ligne[];
  }

  async function tous(compte: Compte): Promise<Ligne[]> {
    const { data } = await compte.client.rpc("shorts_de_tous");
    return ((data ?? []) as Ligne[]).filter((ligne) => ligne.id === short);
  }

  async function adresse(compte: Compte): Promise<string | null> {
    const { data } = await compte.client.storage.from(COMPARTIMENT).createSignedUrl(chemin, 60);
    return data?.signedUrl ?? null;
  }

  function aimer(compte: Compte, aime: boolean) {
    return compte.client.rpc("aimer_short", { p_short: short, p_aime: aime });
  }

  function publier(publie: boolean) {
    return respA.client.rpc("publier_espace_supporter", { p_club: clubA, p_publie: publie });
  }

  beforeAll(async () => {
    respA = await creerCompte("p21-respA");
    joueurA = await creerCompte("p21-joueurA");
    entrA = await creerCompte("p21-entrA");
    respB = await creerCompte("p21-respB");
    entrB = await creerCompte("p21-entrB");
    joueurB = await creerCompte("p21-joueurB");
    seizeB = await creerCompte("p21-seizeB");
    quatorzeB = await creerCompte("p21-quatorzeB");
    fan = await creerCompte("p21-fan");
    seul = await creerCompte("p21-seul");
    clubA = await creerClub(respA, nomA);
    clubB = await creerClub(respB, `${PREFIXE_ESSAI} CLUB SHORTS B`);
    const seniorsA = await equipeDeCategorie(respA, clubA, "seniors_r3");
    const seniorsB = await equipeDeCategorie(respB, clubB, "seniors_r3");
    await rejoindre(joueurA, await inviter(respA, clubA, "joueur", seniorsA));
    await rejoindre(entrA, await inviter(respA, clubA, "entraineur", seniorsA));
    await rejoindre(entrB, await inviter(respB, clubB, "entraineur", seniorsB));
    await rejoindre(joueurB, await inviter(respB, clubB, "joueur", seniorsB));
    // Deux joueurs de B avec leur fiche reliée : l'âge s'y lit (comme l'onglet Santé).
    const ilYa = (ans: number) => {
      const date = new Date();
      date.setFullYear(date.getFullYear() - ans);
      return date.toISOString().slice(0, 10);
    };
    for (const [compte, ans] of [
      [seizeB, 16],
      [quatorzeB, 14],
    ] as const) {
      await rejoindre(compte, await inviter(respB, clubB, "joueur", seniorsB));
      const fiche = await respB.client.rpc("creer_joueur", {
        p_club: clubB,
        p_prenom: "Essai",
        p_nom: compte.identifiant.slice(0, 8),
        p_date_naissance: ilYa(ans),
        p_postes: ["milieu"],
        p_pied_fort: "droit",
        p_numero: null,
        p_equipe: seniorsB,
      });
      if (fiche.error !== null || typeof fiche.data !== "string") {
        throw new Error(`fiche : ${fiche.error?.message}`);
      }
      const lien = await respB.client.rpc("rattacher_compte_au_joueur", {
        p_joueur: fiche.data,
        p_compte: compte.identifiant,
      });
      if (lien.error !== null) throw new Error(lien.error.message);
    }
    const devenu = await fan.client.rpc("devenir_supporter", { p_quinze_ans: true });
    if (devenu.error !== null) throw new Error(devenu.error.message);
    const fiche = await respA.client
      .from("clubs")
      .update({ numero_affiliation: "765432" })
      .eq("id", clubA)
      .select("id");
    if (fiche.error !== null) throw new Error(fiche.error.message);

    // Un Short en ligne au club A, qui n'est PAS encore publié.
    const prepare = await respA.client.rpc("preparer_short", {
      p_club: clubA,
      p_id: short,
      p_type: "video/webm",
      p_poids: VIDEO.length,
      p_duree: 8,
      p_accord: true,
    });
    if (prepare.error !== null) throw new Error(prepare.error.message);
    chemin = String(prepare.data);
    const depot = await respA.client.storage
      .from(COMPARTIMENT)
      .upload(chemin, VIDEO, { contentType: "video/webm", upsert: false });
    if (depot.error !== null) throw new Error(depot.error.message);
    const enLigne = await respA.client.rpc("mettre_en_ligne_short", { p_id: short });
    if (enLigne.error !== null) throw new Error(enLigne.error.message);
  }, 180_000);

  afterAll(async () => {
    if (chemin === "") return;
    await respA.client.storage.from(COMPARTIMENT).remove([chemin]);
    await respA.client.rpc("retirer_short", { p_id: short });
    await publier(false);
  });

  it("sans compte : aucun des deux fils, ni la vidéo, ni le « j'aime »", async () => {
    const anonyme = clientNeuf();
    expect((await anonyme.rpc("shorts_de_tous")).error).not.toBeNull();
    expect((await anonyme.rpc("shorts_de_mon_club", { p_club: clubA })).error).not.toBeNull();
    expect((await anonyme.rpc("peut_voir_les_shorts")).error).not.toBeNull();
    expect(
      (await anonyme.rpc("aimer_short", { p_short: short, p_aime: true })).error
    ).not.toBeNull();
    expect(
      (await anonyme.storage.from(COMPARTIMENT).createSignedUrl(chemin, 60)).data?.signedUrl ??
        null
    ).toBeNull();
  });

  it("club pas publié : tout le club voit et aime, personne d'autre", async () => {
    for (const membre of [respA, entrA, joueurA]) {
      const lignes = await monClub(membre, clubA);
      expect(lignes.map((ligne) => ligne.id)).toEqual([short]);
      expect(lignes[0]?.club_nom).toBe(nomA);
      expect(lignes[0]?.club_id).toBe(clubA);
      expect(await adresse(membre)).toBeTruthy();
    }
    expect((await aimer(joueurA, true)).error).toBeNull();
    expect((await aimer(joueurA, false)).error).toBeNull();
    expect(Number((await monClub(joueurA, clubA))[0]?.jaime)).toBe(0);
    expect((await aimer(joueurA, true)).error).toBeNull();
    expect((await aimer(joueurA, true)).error).toBeNull();
    expect(await monClub(joueurA, clubA)).toMatchObject([{ id: short, moi: true }]);
    expect(Number((await monClub(entrA, clubA))[0]?.jaime)).toBe(1);
    expect((await monClub(entrA, clubA))[0]?.moi).toBe(false);

    // Pas publié : ni dans le fil de tous, ni pour un autre club, un supporter, un compte seul.
    for (const compte of [respA, joueurA, respB, entrB, joueurB, fan, seul]) {
      expect(await tous(compte)).toHaveLength(0);
    }
    for (const compte of [respB, entrB, joueurB, fan, seul]) {
      expect(await monClub(compte, clubA)).toHaveLength(0);
      expect(await adresse(compte)).toBeNull();
      expect((await aimer(compte, true)).error).not.toBeNull();
    }
  });

  it("club publié : le fil de tous le montre au staff des clubs et aux supporters", async () => {
    expect((await publier(true)).error).toBeNull();
    for (const compte of [respA, respB, entrB, fan]) {
      const lignes = await tous(compte);
      expect(lignes).toHaveLength(1);
      expect(lignes[0]?.club_nom).toBe(nomA);
      expect(await adresse(compte)).toBeTruthy();
    }
    // Un joueur sans fiche de 15 ans ou plus reliée à son compte : le fil des
    // autres clubs reste fermé (D92, comme l'espace supporter et l'onglet Santé).
    expect((await joueurB.client.rpc("peut_voir_les_shorts")).data).toBe(false);
    expect(await tous(joueurB)).toHaveLength(0);
    expect(await adresse(joueurB)).toBeNull();
    expect((await aimer(joueurB, true)).error).not.toBeNull();
    // Un joueur de 16 ans (fiche reliée) voit les autres clubs ; un de 14 ans, non.
    expect((await seizeB.client.rpc("peut_voir_les_shorts")).data).toBe(true);
    expect(await tous(seizeB)).toHaveLength(1);
    expect(await adresse(seizeB)).toBeTruthy();
    expect((await quatorzeB.client.rpc("peut_voir_les_shorts")).data).toBe(false);
    expect(await tous(quatorzeB)).toHaveLength(0);
    expect(await adresse(quatorzeB)).toBeNull();
    expect((await aimer(quatorzeB, true)).error).not.toBeNull();
    // Chez lui, le même joueur garde l'onglet « Club » : A pour joueurA.
    expect(await tous(joueurA)).toHaveLength(0);
    expect(await monClub(joueurA, clubA)).toHaveLength(1);
    // Un compte sans club et qui n'est pas supporter : rien.
    expect((await seul.client.rpc("peut_voir_les_shorts")).data).toBe(false);
    expect(await tous(seul)).toHaveLength(0);
    expect(await adresse(seul)).toBeNull();
    expect((await aimer(seul, true)).error).not.toBeNull();

    // Un entraîneur d'un autre club aime : le nombre monte, on ne sait jamais qui.
    expect((await aimer(entrB, true)).error).toBeNull();
    expect(await tous(entrB)).toMatchObject([{ moi: true }]);
    expect(Number((await tous(fan))[0]?.jaime)).toBe(2);
    expect((await tous(fan))[0]?.moi).toBe(false);
    expect((await entrB.client.from("shorts_jaime").select("user_id")).error).not.toBeNull();

    // L'onglet « Club » de A reste à A et à ses supporters.
    expect(await monClub(entrB, clubA)).toHaveLength(0);
    expect(await monClub(fan, clubA)).toHaveLength(0);
    expect((await fan.client.rpc("suivre_club", { p_club: clubA })).error).toBeNull();
    expect((await monClub(fan, clubA)).map((ligne) => ligne.id)).toEqual([short]);
    expect((await aimer(fan, true)).error).toBeNull();
    expect(Number((await monClub(joueurA, clubA))[0]?.jaime)).toBe(3);
    // Ne plus suivre de club : l'onglet « Club » se vide, l'onglet « Shorts » reste.
    expect((await fan.client.rpc("suivre_club", { p_club: null })).error).toBeNull();
    expect(await monClub(fan, clubA)).toHaveLength(0);
    expect(await tous(fan)).toHaveLength(1);
    expect((await fan.client.rpc("suivre_club", { p_club: clubA })).error).toBeNull();
    // Les tables restent fermées à qui n'est pas responsable.
    expect((await entrB.client.from("shorts").select("id")).data ?? []).toHaveLength(0);
    expect((await joueurA.client.from("shorts").select("id")).data ?? []).toHaveLength(0);
  });

  it("un membre parti (adhésion retirée par son responsable) ne voit plus rien", async () => {
    // La base ne laisse au responsable que retirer une adhésion (ou la finir à une
    // date à venir) : la date de début ne se change pas. Le cas « pas encore
    // commencée » suit la même règle (`est_membre`, 0002), vérifiée en local.
    expect(await tous(entrB)).toHaveLength(1);
    const retrait = await respB.client
      .from("adhesions")
      .delete()
      .eq("club_id", clubB)
      .eq("user_id", entrB.identifiant)
      .select("id");
    expect(retrait.error).toBeNull();
    expect(retrait.data ?? []).toHaveLength(1);
    expect((await entrB.client.rpc("peut_voir_les_shorts")).data).toBe(false);
    expect(await tous(entrB)).toHaveLength(0);
    expect(await adresse(entrB)).toBeNull();
    expect((await aimer(entrB, true)).error).not.toBeNull();
  });

  it("publier et retirer restent au responsable seul", async () => {
    for (const compte of [joueurA, entrA, respB, entrB, joueurB, fan]) {
      expect(
        (
          await compte.client.rpc("preparer_short", {
            p_club: clubA,
            p_id: crypto.randomUUID(),
            p_type: "video/webm",
            p_poids: 8,
            p_duree: 5,
            p_accord: true,
          })
        ).error
      ).not.toBeNull();
      expect(
        (
          await compte.client.storage
            .from(COMPARTIMENT)
            .upload(`${clubA}/${crypto.randomUUID()}.webm`, VIDEO, { contentType: "video/webm" })
        ).error
      ).not.toBeNull();
      await compte.client.storage.from(COMPARTIMENT).remove([chemin]);
      expect((await compte.client.rpc("retirer_short", { p_id: short })).error).not.toBeNull();
    }
    expect(await adresse(respA)).toBeTruthy();
  });

  it("le club se retire : plus rien hors du club, le club voit toujours", async () => {
    expect((await publier(false)).error).toBeNull();
    for (const compte of [respB, entrB, fan]) {
      expect(await tous(compte)).toHaveLength(0);
      expect(await adresse(compte)).toBeNull();
    }
    expect(await monClub(fan, clubA)).toHaveLength(0);
    expect((await aimer(entrB, false)).error).not.toBeNull();
    expect(await monClub(joueurA, clubA)).toHaveLength(1);
    expect(await adresse(joueurA)).toBeTruthy();
  });
});
