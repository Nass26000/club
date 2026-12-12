import { beforeAll, describe, expect, it } from "vitest";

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
  tableExiste,
  validerClub,
  type Compte,
} from "./aide";

/**
 * Permissions de la migration 0020 (D89) : les Shorts du club.
 *   · seul le responsable prépare, dépose, met en ligne et retire, case
 *     « accord des personnes filmées » obligatoire, 60 s et 50 Mo au plus ;
 *   · un supporter lit les Shorts en ligne d'un club publié, et aime ou n'aime
 *     plus ; personne ne lit QUI a aimé, seulement combien ;
 *   · entraîneur, joueur, autre club, visiteur sans compte : rien.
 * En attente tant que la 0020 n'est pas jouée.
 */

const PRET = CONFIGURE && (await tableExiste("shorts")) && (await publicationPossible());
/**
 * La 0021 (D92) ouvre la lecture et le « j'aime » aux membres du club, et aux
 * membres d'autres clubs une fois le club publié : ce que ce fichier refusait
 * avant elle. Ces cas-là sont vérifiés dans `shorts-pour-tous.test.ts`.
 */
const AVEC_0021 = PRET && (await fonctionExiste("shorts_de_tous"));
// Avec la 0023 (D99), le Short d'essai est mis dans l'onglet « Shorts » : le
// supporter qui ne suit pas le club le lit, comme avant (sa règle à elle est
// vérifiée dans `shorts-destination.test.ts`).
const AVEC_0023 =
  PRET &&
  (await fonctionExiste("publier_short", {
    p_id: "00000000-0000-0000-0000-000000000000",
    p_destination: "club",
  }));

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0020_shorts_du_club.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

const COMPARTIMENT = "shorts-club";
const VIDEO = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]);

describe.skipIf(!PRET)("Shorts du club (RLS, 0020)", () => {
  let resp: Compte;
  let entr: Compte;
  let joueur: Compte;
  let fan: Compte;
  let fan2: Compte;
  let resp2: Compte;
  let club: string;
  let club2: string;
  const enLigne = crypto.randomUUID();
  const inacheve = crypto.randomUUID();
  let chemin = "";
  let cheminInacheve = "";

  function preparer(compte: Compte, id: string, autres: Record<string, unknown> = {}) {
    return compte.client.rpc("preparer_short", {
      p_club: club,
      p_id: id,
      p_type: "video/webm",
      p_poids: VIDEO.length,
      p_duree: 12.5,
      p_accord: true,
      ...autres,
    });
  }

  function deposer(compte: Compte, nom: string) {
    return compte.client.storage
      .from(COMPARTIMENT)
      .upload(nom, VIDEO, { contentType: "video/webm", upsert: false });
  }

  async function jaimeDe(compte: Compte): Promise<{ jaime: number; moi: boolean } | undefined> {
    const { data } = await compte.client.rpc("supporter_shorts", { p_club: club });
    const ligne = ((data ?? []) as { id: string; jaime: number; moi: boolean }[]).find(
      (short) => short.id === enLigne
    );
    return ligne === undefined ? undefined : { jaime: Number(ligne.jaime), moi: ligne.moi };
  }

  beforeAll(async () => {
    resp = await creerCompte("p20-resp");
    entr = await creerCompte("p20-entr");
    joueur = await creerCompte("p20-joueur");
    fan = await creerCompte("p20-fan");
    fan2 = await creerCompte("p20-fan2");
    resp2 = await creerCompte("p20-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB SHORTS`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB SHORTS 2`);
    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
    for (const compte of [fan, fan2]) {
      const devenu = await compte.client.rpc("devenir_supporter", { p_quinze_ans: true });
      if (devenu.error !== null) throw new Error(devenu.error.message);
    }
    const fiche = await resp.client
      .from("clubs")
      .update({ numero_affiliation: "654321" })
      .eq("id", club)
      .select("id");
    if (fiche.error !== null) throw new Error(fiche.error.message);
    await validerClub(club, resp);
    const publie = await resp.client.rpc("publier_espace_supporter", {
      p_club: club,
      p_publie: true,
    });
    if (publie.error !== null) throw new Error(publie.error.message);
  }, 180_000);

  it("sans compte : ni les Shorts, ni la table, ni le stockage", async () => {
    const anonyme = clientNeuf();
    expect((await anonyme.rpc("supporter_shorts", { p_club: club })).error).not.toBeNull();
    expect((await anonyme.from("shorts").select("id")).error).not.toBeNull();
    expect((await anonyme.from("shorts_jaime").select("short_id")).error).not.toBeNull();
    expect(
      (await anonyme.rpc("preparer_short", { p_club: club, p_id: enLigne, p_type: "video/webm", p_poids: 8, p_duree: 5, p_accord: true })).error
    ).not.toBeNull();
  });

  it("le responsable prépare, dépose et met en ligne ; la base vérifie l'accord et les limites", async () => {
    expect((await preparer(resp, enLigne, { p_accord: false })).error?.message).toContain(
      "shorts_accord_image"
    );
    expect((await preparer(resp, enLigne, { p_duree: 61 })).error?.message).toContain(
      "shorts_trop_long"
    );
    expect((await preparer(resp, enLigne, { p_poids: 60 * 1024 * 1024 })).error?.message).toContain(
      "shorts_trop_lourd"
    );
    expect((await preparer(resp, enLigne, { p_type: "video/x-msvideo" })).error?.message).toContain(
      "shorts_format"
    );

    const prepare = await preparer(resp, enLigne);
    expect(prepare.error).toBeNull();
    chemin = String(prepare.data);
    expect(chemin).toBe(`${club}/${enLigne}.webm`);
    // Sans fichier, pas de mise en ligne.
    const mettreEnLigne = () =>
      AVEC_0023
        ? resp.client.rpc("publier_short", { p_id: enLigne, p_destination: "tous" })
        : resp.client.rpc("mettre_en_ligne_short", { p_id: enLigne });
    expect((await mettreEnLigne()).error?.message).toContain("shorts_fichier_absent");
    expect((await deposer(resp, chemin)).error).toBeNull();
    expect((await mettreEnLigne()).error).toBeNull();

    // Un Short préparé mais jamais envoyé reste invisible.
    const second = await preparer(resp, inacheve);
    expect(second.error).toBeNull();
    cheminInacheve = String(second.data);
    // Son fichier est déposé, mais il n'est pas mis en ligne.
    expect((await deposer(resp, cheminInacheve)).error).toBeNull();
    // On ne dépose pas sous un nom qui n'a pas été préparé, ni sur un Short en ligne.
    expect((await deposer(resp, `${club}/${crypto.randomUUID()}.webm`)).error).not.toBeNull();
    expect(
      (await resp.client.storage.from(COMPARTIMENT).upload(chemin, VIDEO, { contentType: "video/webm", upsert: true })).error
    ).not.toBeNull();
  });

  it("entraîneur, joueur, supporter et autre club : ni préparer, ni déposer, ni lire", async () => {
    for (const compte of [entr, joueur, fan, resp2]) {
      expect((await preparer(compte, crypto.randomUUID())).error).not.toBeNull();
      expect((await deposer(compte, `${club}/${crypto.randomUUID()}.webm`)).error).not.toBeNull();
      expect(
        (await compte.client.rpc("mettre_en_ligne_short", { p_id: inacheve })).error
      ).not.toBeNull();
      // Effacer le fichier : sans effet (le stockage ne dit rien, le fichier reste).
      await compte.client.storage.from(COMPARTIMENT).remove([chemin, cheminInacheve]);
      expect((await compte.client.rpc("retirer_short", { p_id: enLigne })).error).not.toBeNull();
      expect((await compte.client.rpc("shorts_du_club", { p_club: club })).data ?? []).toHaveLength(0);
      expect((await compte.client.from("shorts").select("id")).data ?? []).toHaveLength(0);
    }
    // Avant la 0021, ni le staff, ni les joueurs, ni un autre club ne lisent la vidéo.
    for (const compte of AVEC_0021 ? [] : [entr, joueur, resp2]) {
      const adresse = await compte.client.storage.from(COMPARTIMENT).createSignedUrl(chemin, 60);
      expect(adresse.data?.signedUrl ?? null).toBeNull();
    }
    // Avec ou sans la 0021 : le fichier d'un Short pas en ligne reste au responsable.
    for (const compte of [entr, joueur, resp2]) {
      const adresse = await compte.client.storage
        .from(COMPARTIMENT)
        .createSignedUrl(cheminInacheve, 60);
      expect(adresse.data?.signedUrl ?? null).toBeNull();
    }
    if (AVEC_0021) {
      for (const compte of [entr, joueur]) {
        const { data } = await compte.client.rpc("shorts_de_mon_club", { p_club: club });
        const ids = ((data ?? []) as { id: string }[]).map((ligne) => ligne.id);
        expect(ids).not.toContain(inacheve);
      }
      expect(
        (await joueur.client.rpc("aimer_short", { p_short: inacheve, p_aime: true })).error
      ).not.toBeNull();
    }
    // Les deux fichiers sont toujours là, et le Short inachevé toujours hors ligne.
    for (const nom of [chemin, cheminInacheve]) {
      expect(
        (await resp.client.storage.from(COMPARTIMENT).createSignedUrl(nom, 60)).data?.signedUrl
      ).toBeTruthy();
    }
    // Chez lui, le responsable de l'autre club prépare : le rôle se juge club par club.
    expect(
      (await resp2.client.rpc("preparer_short", { p_club: club2, p_id: crypto.randomUUID(), p_type: "video/webm", p_poids: 8, p_duree: 5, p_accord: true })).error
    ).toBeNull();
  });

  it("un supporter lit le Short en ligne, aime, n'aime plus ; jamais qui a aimé", async () => {
    const { data } = await fan.client.rpc("supporter_shorts", { p_club: club });
    const ids = ((data ?? []) as { id: string }[]).map((short) => short.id);
    expect(ids).toContain(enLigne);
    expect(ids).not.toContain(inacheve);
    expect(
      (await fan.client.storage.from(COMPARTIMENT).createSignedUrl(chemin, 60)).data?.signedUrl
    ).toBeTruthy();
    // Le fichier d'un Short pas encore en ligne reste illisible, même déposé.
    expect(
      (await fan.client.storage.from(COMPARTIMENT).createSignedUrl(cheminInacheve, 60)).data
        ?.signedUrl ?? null
    ).toBeNull();
    // Sans compte, le stockage ne donne rien non plus.
    const anonyme = clientNeuf();
    expect(
      (await anonyme.storage.from(COMPARTIMENT).createSignedUrl(chemin, 60)).data?.signedUrl ??
        null
    ).toBeNull();
    expect((await anonyme.storage.from(COMPARTIMENT).download(chemin)).data).toBeNull();

    expect((await fan.client.rpc("aimer_short", { p_short: enLigne, p_aime: true })).error).toBeNull();
    expect((await fan.client.rpc("aimer_short", { p_short: enLigne, p_aime: true })).error).toBeNull();
    expect(await jaimeDe(fan)).toEqual({ jaime: 1, moi: true });
    expect((await fan2.client.rpc("aimer_short", { p_short: enLigne, p_aime: true })).error).toBeNull();
    expect(await jaimeDe(fan2)).toEqual({ jaime: 2, moi: true });
    expect((await fan2.client.rpc("aimer_short", { p_short: enLigne, p_aime: false })).error).toBeNull();
    expect(await jaimeDe(fan)).toEqual({ jaime: 1, moi: true });

    expect((await fan.client.from("shorts_jaime").select("user_id")).error).not.toBeNull();
    expect((await resp.client.from("shorts_jaime").select("user_id")).error).not.toBeNull();
    // Ni écrire ni effacer un « j'aime » en direct : seulement par `aimer_short`.
    expect(
      (await fan2.client.from("shorts_jaime").insert({ short_id: enLigne, user_id: fan2.identifiant, club_id: club })).error
    ).not.toBeNull();
    expect((await fan.client.from("shorts_jaime").delete().eq("short_id", enLigne)).error).not.toBeNull();
    // Un Short pas encore en ligne ne s'aime pas ; avant la 0021, un joueur non plus.
    expect((await fan.client.rpc("aimer_short", { p_short: inacheve, p_aime: true })).error).not.toBeNull();
    if (!AVEC_0021) {
      expect((await joueur.client.rpc("aimer_short", { p_short: enLigne, p_aime: true })).error).not.toBeNull();
    }
    expect((await joueur.client.rpc("supporter_shorts", { p_club: club })).data ?? []).toHaveLength(0);
  });

  it("le club se retire : plus de Short, plus d'adresse, plus de « j'aime »", async () => {
    expect(
      (await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: false })).error
    ).toBeNull();
    expect((await fan.client.rpc("supporter_shorts", { p_club: club })).data ?? []).toHaveLength(0);
    expect(
      (await fan.client.storage.from(COMPARTIMENT).createSignedUrl(chemin, 60)).data?.signedUrl ?? null
    ).toBeNull();
    // Ajouter un « j'aime » : refusé. Le retirer : refusé avant la 0023 ; depuis
    // la 0023, toujours permis (sa propre donnée), sans rien révéler.
    expect((await fan.client.rpc("aimer_short", { p_short: enLigne, p_aime: true })).error).not.toBeNull();
    const retrait = await fan.client.rpc("aimer_short", { p_short: enLigne, p_aime: false });
    if (AVEC_0023) expect(retrait.error).toBeNull();
    else expect(retrait.error).not.toBeNull();
    expect(
      (await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: true })).error
    ).toBeNull();
    // Le club revenu, le supporter remet son « j'aime » (la suite le compte).
    if (AVEC_0023) {
      expect((await fan.client.rpc("aimer_short", { p_short: enLigne, p_aime: true })).error).toBeNull();
    }
  });

  it("supprimer son compte supporter efface ses « j'aime »", async () => {
    expect((await fan2.client.rpc("aimer_short", { p_short: enLigne, p_aime: true })).error).toBeNull();
    expect((await jaimeDe(fan))?.jaime).toBe(2);
    expect((await fan2.client.rpc("supprimer_mon_compte_supporter")).error).toBeNull();
    expect(await jaimeDe(fan)).toEqual({ jaime: 1, moi: true });
  });

  it("le responsable voit le nombre, et retire : le fichier d'abord, puis le Short", async () => {
    const { data } = await resp.client.rpc("shorts_du_club", { p_club: club });
    const lignes = (data ?? []) as { id: string; jaime: number; en_ligne_le: string | null }[];
    expect(Number(lignes.find((ligne) => ligne.id === enLigne)?.jaime)).toBe(1);
    expect(lignes.find((ligne) => ligne.id === inacheve)?.en_ligne_le).toBeNull();

    expect((await resp.client.rpc("retirer_short", { p_id: enLigne })).error?.message).toContain(
      "shorts_fichier_present"
    );
    // Un entraîneur n'efface pas le fichier.
    await entr.client.storage.from(COMPARTIMENT).remove([chemin]);
    expect(
      (await resp.client.storage.from(COMPARTIMENT).createSignedUrl(chemin, 60)).data?.signedUrl
    ).toBeTruthy();
    expect((await resp.client.storage.from(COMPARTIMENT).remove([chemin])).error).toBeNull();
    // Le fichier d'un Short en ligne ne se redépose pas (la vidéo vue reste celle de l'accord).
    expect((await deposer(resp, chemin)).error).not.toBeNull();
    expect((await resp.client.rpc("retirer_short", { p_id: enLigne })).error).toBeNull();
    expect((await resp.client.storage.from(COMPARTIMENT).remove([cheminInacheve])).error).toBeNull();
    expect((await resp.client.rpc("retirer_short", { p_id: inacheve })).error).toBeNull();
    expect((await resp.client.rpc("shorts_du_club", { p_club: club })).data ?? []).toHaveLength(0);
    expect((await fan.client.rpc("supporter_shorts", { p_club: club })).data ?? []).toHaveLength(0);
    expect(
      (await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: false })).error
    ).toBeNull();
  });
});
