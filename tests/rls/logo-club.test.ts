import { beforeAll, describe, expect, it } from "vitest";

import {
  avertirEnAttente,
  clientNeuf,
  colonneExiste,
  CONFIGURE,
  creerClub,
  creerCompte,
  equipeDeCategorie,
  inviter,
  PREFIXE_ESSAI,
  rejoindre,
  type Compte,
} from "./aide";

/**
 * Permissions de la migration 0026 (D110) : le logo du club.
 *
 * Ce qui doit tenir :
 *   · les membres du club lisent le logo ; aucun autre club ne le lit ;
 *   · seul le responsable du club le dépose, le remplace, le retire
 *     (ni un entraîneur, ni un joueur, ni le responsable d'un autre club) ;
 *   · un nom de fichier qui n'a pas la forme `{club}/logo.webp` est refusé ;
 *   · seul le responsable date le dépôt (`clubs.logo_le`) ;
 *   · rien sans connexion, et rien pour un compte sans adhésion (un supporter
 *     n'est jamais membre du club, D86).
 */

const PRET = CONFIGURE ? await colonneExiste("clubs", "logo_le") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0026_logo_du_club.sql n'a pas encore été jouée " +
      "(voir docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

const COMPARTIMENT = "logos-clubs";
const IMAGE = new Blob([new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80])], {
  type: "image/webp",
});

describe.skipIf(!PRET)("logo du club (RLS, 0026)", () => {
  let resp: Compte;
  let resp2: Compte;
  let joueur: Compte;
  let entraineur: Compte;
  let sansAdhesion: Compte;
  let club: string;

  beforeAll(async () => {
    resp = await creerCompte("p26-resp");
    resp2 = await creerCompte("p26-resp2");
    joueur = await creerCompte("p26-joueur");
    entraineur = await creerCompte("p26-entr");
    sansAdhesion = await creerCompte("p26-supporter");

    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB LOGO`);
    // resp2 est responsable, mais d'un AUTRE club.
    await creerClub(resp2, `${PREFIXE_ESSAI} CLUB LOGO 2`);

    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
    await rejoindre(entraineur, await inviter(resp, club, "entraineur", seniors));

    const { error } = await resp.client.storage
      .from(COMPARTIMENT)
      .upload(`${club}/logo.webp`, IMAGE, { contentType: "image/webp", upsert: true });
    if (error !== null) throw new Error(`dépôt initial impossible : ${error.message}`);
  }, 120_000);

  it("le responsable dépose, remplace et date le logo de son club", async () => {
    const remplacement = await resp.client.storage
      .from(COMPARTIMENT)
      .upload(`${club}/logo.webp`, IMAGE, { contentType: "image/webp", upsert: true });
    expect(remplacement.error).toBeNull();

    const { data, error } = await resp.client
      .from("clubs")
      .update({ logo_le: new Date().toISOString() })
      .eq("id", club)
      .select("id");
    expect(error).toBeNull();
    expect(data ?? []).toHaveLength(1);
  });

  it("les membres du club (joueur, entraîneur) lisent le logo", async () => {
    for (const compte of [resp, joueur, entraineur]) {
      const { data } = await compte.client.storage
        .from(COMPARTIMENT)
        .createSignedUrl(`${club}/logo.webp`, 60);
      expect(data?.signedUrl).toBeTruthy();
    }
  });

  it("aucun logo d'un autre club, ni en lecture ni en écriture", async () => {
    const lecture = await resp2.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/logo.webp`, 60);
    expect(lecture.data?.signedUrl ?? null).toBeNull();

    const ecriture = await resp2.client.storage
      .from(COMPARTIMENT)
      .upload(`${club}/logo.webp`, IMAGE, { contentType: "image/webp", upsert: true });
    expect(ecriture.error).not.toBeNull();

    const retrait = await resp2.client.storage.from(COMPARTIMENT).remove([`${club}/logo.webp`]);
    expect(retrait.data ?? []).toHaveLength(0);

    const date = await resp2.client
      .from("clubs")
      .update({ logo_le: new Date().toISOString() })
      .eq("id", club)
      .select("id");
    expect(date.data ?? []).toHaveLength(0);
  });

  it("ni un entraîneur ni un joueur ne déposent, ne retirent ou ne datent le logo", async () => {
    for (const compte of [joueur, entraineur]) {
      const depot = await compte.client.storage
        .from(COMPARTIMENT)
        .upload(`${club}/logo.webp`, IMAGE, { contentType: "image/webp", upsert: true });
      expect(depot.error).not.toBeNull();

      const retrait = await compte.client.storage.from(COMPARTIMENT).remove([`${club}/logo.webp`]);
      expect(retrait.data ?? []).toHaveLength(0);

      const date = await compte.client
        .from("clubs")
        .update({ logo_le: null })
        .eq("id", club)
        .select("id");
      expect(date.data ?? []).toHaveLength(0);
    }
  });

  it("un autre nom de fichier ou un SVG est refusé, même au responsable", async () => {
    for (const nom of [`${club}/autre.webp`, `${club}/logo.png`, `${club}/x/logo.webp`, "logo.webp"]) {
      const { error } = await resp.client.storage
        .from(COMPARTIMENT)
        .upload(nom, IMAGE, { contentType: "image/webp", upsert: true });
      expect(error, nom).not.toBeNull();
    }
    const svg = await resp.client.storage
      .from(COMPARTIMENT)
      .upload(`${club}/logo.webp`, new Blob(["<svg/>"], { type: "image/svg+xml" }), {
        contentType: "image/svg+xml",
        upsert: true,
      });
    expect(svg.error).not.toBeNull();
  });

  it("sans connexion, ou sans adhésion (supporter) : ni le logo, ni sa date", async () => {
    const anonyme = clientNeuf();
    const lectureAnonyme = await anonyme.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/logo.webp`, 60);
    expect(lectureAnonyme.data?.signedUrl ?? null).toBeNull();
    const depotAnonyme = await anonyme.storage
      .from(COMPARTIMENT)
      .upload(`${club}/logo.webp`, IMAGE, { contentType: "image/webp", upsert: true });
    expect(depotAnonyme.error).not.toBeNull();

    const lecture = await sansAdhesion.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/logo.webp`, 60);
    expect(lecture.data?.signedUrl ?? null).toBeNull();
    const { data } = await sansAdhesion.client.from("clubs").select("logo_le").eq("id", club);
    expect(data ?? []).toHaveLength(0);
  });

  it("le responsable retire le logo", async () => {
    const { data } = await resp.client.storage.from(COMPARTIMENT).remove([`${club}/logo.webp`]);
    expect(data ?? []).toHaveLength(1);
  });
});
