import { beforeAll, describe, expect, it } from "vitest";

import {
  avertirEnAttente,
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
 * Permissions de la migration 0009 (D65) : photo et nationalité du joueur.
 *
 * Ce qui doit tenir :
 *   · aucune photo ne passe d'un club à l'autre, ni en lecture ni en écriture ;
 *   · un joueur voit SA photo, pas celle d'un coéquipier (même règle que T03) ;
 *   · un joueur ne dépose pas de photo (seul le staff modifie la fiche) ;
 *   · un nom de fichier qui n'a pas la forme `{club}/{joueur}.webp` est refusé ;
 *   · la nationalité n'accepte qu'un code pays à deux lettres.
 */

const PRET = CONFIGURE ? await colonneExiste("joueurs", "photo_le") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0009_photo_nationalite.sql n'a pas encore été jouée " +
      "(voir docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

const COMPARTIMENT = "photos-joueurs";
// Un vrai en-tête WebP n'est pas exigé par le stockage : le type déclaré suffit.
const IMAGE = new Blob([new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80])], {
  type: "image/webp",
});

async function creerFiche(compte: Compte, clubId: string, nom: string): Promise<string> {
  const { data, error } = await compte.client
    .from("joueurs")
    .insert({
      club_id: clubId,
      prenom: "Essai",
      nom,
      date_naissance: "1998-03-12",
      postes: ["milieu"],
      pied_fort: "droit",
    })
    .select("id");
  if (error !== null) throw new Error(`création de fiche impossible : ${error.message}`);
  return (data ?? [])[0]?.id as string;
}

describe.skipIf(!PRET)("photos et nationalité des joueurs (RLS, 0009)", () => {
  let resp: Compte;
  let resp2: Compte;
  let joueurA: Compte;
  let entraineur: Compte;
  let club: string;
  let club2: string;
  let ficheA: string;
  let ficheB: string;
  let ficheAutreClub: string;

  beforeAll(async () => {
    resp = await creerCompte("p9-resp");
    resp2 = await creerCompte("p9-resp2");
    joueurA = await creerCompte("p9-joueur-a");
    entraineur = await creerCompte("p9-entr");

    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB PHOTOS`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB PHOTOS 2`);

    ficheA = await creerFiche(resp, club, "Alpha");
    ficheB = await creerFiche(resp, club, "Bravo");
    ficheAutreClub = await creerFiche(resp2, club2, "Charlie");

    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    const reserve = await equipeDeCategorie(resp, club, "reserve");
    await rejoindre(joueurA, await inviter(resp, club, "joueur", seniors));
    await rejoindre(entraineur, await inviter(resp, club, "entraineur", seniors));
    for (const [fiche, equipe] of [
      [ficheA, seniors],
      [ficheB, reserve],
    ] as const) {
      const { error: erreurLien } = await resp.client
        .from("joueurs_equipes")
        .insert({ club_id: club, joueur_id: fiche, equipe_id: equipe });
      if (erreurLien !== null) throw new Error(`rattachement impossible : ${erreurLien.message}`);
    }
    const { error } = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: ficheA,
      p_compte: joueurA.identifiant,
    });
    if (error !== null) throw new Error(`liaison impossible : ${error.message}`);

    for (const [compte, clubId, fiche] of [
      [resp, club, ficheA],
      [resp, club, ficheB],
      [resp2, club2, ficheAutreClub],
    ] as const) {
      const { error: erreur } = await compte.client.storage
        .from(COMPARTIMENT)
        .upload(`${clubId}/${fiche}.webp`, IMAGE, { contentType: "image/webp", upsert: true });
      if (erreur !== null) throw new Error(`dépôt initial impossible : ${erreur.message}`);
    }
  }, 120_000);

  it("le responsable lit les photos de son club", async () => {
    const { data } = await resp.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheA}.webp`, 60);
    expect(data?.signedUrl).toBeTruthy();
  });

  it("aucune photo d'un autre club, ni en lecture ni en écriture", async () => {
    const lecture = await resp2.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheA}.webp`, 60);
    expect(lecture.data?.signedUrl ?? null).toBeNull();

    const ecriture = await resp2.client.storage
      .from(COMPARTIMENT)
      .upload(`${club}/${ficheA}.webp`, IMAGE, { contentType: "image/webp", upsert: true });
    expect(ecriture.error).not.toBeNull();

    // Sa propre fiche, rangée dans le dossier de l'autre club : refusé aussi.
    const deguise = await resp2.client.storage
      .from(COMPARTIMENT)
      .upload(`${club}/${ficheAutreClub}.webp`, IMAGE, { contentType: "image/webp" });
    expect(deguise.error).not.toBeNull();

    const retrait = await resp2.client.storage
      .from(COMPARTIMENT)
      .remove([`${club}/${ficheB}.webp`]);
    expect(retrait.data ?? []).toHaveLength(0);
  });

  it("un joueur voit sa photo, pas celle d'un coéquipier", async () => {
    const sienne = await joueurA.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheA}.webp`, 60);
    expect(sienne.data?.signedUrl).toBeTruthy();

    const autre = await joueurA.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheB}.webp`, 60);
    expect(autre.data?.signedUrl ?? null).toBeNull();
  });

  it("un joueur ne dépose pas de photo, même la sienne", async () => {
    const { error } = await joueurA.client.storage
      .from(COMPARTIMENT)
      .upload(`${club}/${ficheA}.webp`, IMAGE, { contentType: "image/webp", upsert: true });
    expect(error).not.toBeNull();
  });

  it("un nom de fichier hors de la forme attendue est refusé", async () => {
    for (const nom of [`${club}/${ficheA}.png`, `${ficheA}.webp`, `${club}/autre/${ficheA}.webp`]) {
      const { error } = await resp.client.storage
        .from(COMPARTIMENT)
        .upload(nom, IMAGE, { contentType: "image/webp", upsert: true });
      expect(error, nom).not.toBeNull();
    }
  });

  it("la nationalité n'accepte qu'un code pays à deux lettres", async () => {
    const bon = await resp.client
      .from("joueurs")
      .update({ nationalite: "DZ" })
      .eq("id", ficheA)
      .select("nationalite");
    expect(bon.error).toBeNull();
    expect(bon.data?.[0]?.nationalite).toBe("DZ");

    const mauvais = await resp.client
      .from("joueurs")
      .update({ nationalite: "Algérie" })
      .eq("id", ficheA)
      .select("id");
    expect(mauvais.error).not.toBeNull();
  });

  it("un autre club ne change pas la nationalité ni la date de photo", async () => {
    const { data } = await resp2.client
      .from("joueurs")
      .update({ nationalite: "FR", photo_le: new Date().toISOString() })
      .eq("id", ficheA)
      .select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("l'entraîneur lit et dépose la photo d'un joueur de son équipe, pas d'une autre", async () => {
    const lecture = await entraineur.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheA}.webp`, 60);
    expect(lecture.data?.signedUrl).toBeTruthy();
    const depot = await entraineur.client.storage
      .from(COMPARTIMENT)
      .upload(`${club}/${ficheA}.webp`, IMAGE, { contentType: "image/webp", upsert: true });
    expect(depot.error).toBeNull();

    const autreLecture = await entraineur.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheB}.webp`, 60);
    expect(autreLecture.data?.signedUrl ?? null).toBeNull();
    const autreDepot = await entraineur.client.storage
      .from(COMPARTIMENT)
      .upload(`${club}/${ficheB}.webp`, IMAGE, { contentType: "image/webp", upsert: true });
    expect(autreDepot.error).not.toBeNull();
  });

  it("un joueur ne retire pas sa propre photo", async () => {
    const { data } = await joueurA.client.storage
      .from(COMPARTIMENT)
      .remove([`${club}/${ficheA}.webp`]);
    expect(data ?? []).toHaveLength(0);
    const toujours = await resp.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheA}.webp`, 60);
    expect(toujours.data?.signedUrl).toBeTruthy();
  });

  it("un nom mal formé rend « personne », sans faire planter la base", async () => {
    for (const nom of ["pas-un-uuid/x.webp", ".emptyFolderPlaceholder", `${club}/${ficheA}.png`]) {
      const { data, error } = await resp.client.rpc("joueur_de_la_photo", { p_nom: nom });
      expect(error, nom).toBeNull();
      expect(data, nom).toBeNull();
    }
    const { data } = await resp.client.rpc("joueur_de_la_photo", {
      p_nom: `${club}/${ficheA}.webp`,
    });
    expect(data).toBe(ficheA);
  });
});
