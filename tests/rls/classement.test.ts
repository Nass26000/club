import { beforeAll, describe, expect, it } from "vitest";

import {
  avertirEnAttente,
  clientNeuf,
  CONFIGURE,
  creerClub,
  creerCompte,
  equipeDeCategorie,
  inviter,
  PREFIXE_ESSAI,
  rejoindre,
  tableExiste,
  type Compte,
} from "./aide";

/**
 * Permissions de la migration 0016 (D85) : fiche du club, stades, bureau et
 * classement. Lecture : tout membre du club. Écriture : le responsable seul.
 * Rien d'un club à l'autre, rien pour un visiteur anonyme. Positif ET négatif.
 * En attente tant que la 0016 n'est pas jouée.
 */

const PRET = CONFIGURE ? await tableExiste("classement_lignes") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0016_club_fff.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

function ligne(equipe: string, autres: Record<string, unknown> = {}) {
  return { equipe, points: 0, joues: 0, gagnes: 0, nuls: 0, perdus: 0, butsPour: 0, butsContre: 0, ...autres };
}

const DEUX_LIGNES = [
  ligne("Nous", { estNous: true, points: 18, joues: 8, gagnes: 6, perdus: 2, butsPour: 24, butsContre: 9 }),
  ligne("Eux", { points: 20, joues: 8, gagnes: 6, nuls: 2, butsPour: 20, butsContre: 7 }),
];

describe.skipIf(!PRET)("fiche du club et classement (RLS, 0016)", () => {
  let resp: Compte;
  let entr: Compte;
  let joueur: Compte;
  let resp2: Compte;
  let club: string;
  let club2: string;
  let seniors: string;
  let reserve: string;

  beforeAll(async () => {
    resp = await creerCompte("p16-resp");
    entr = await creerCompte("p16-entr");
    joueur = await creerCompte("p16-joueur");
    resp2 = await creerCompte("p16-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB CLASSEMENT`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB CLASSEMENT BIS`);
    seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    reserve = await equipeDeCategorie(resp, club, "reserve");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    // Le joueur est rattaché à la RÉSERVE : il lit quand même le classement des seniors (« tout le club »).
    await rejoindre(joueur, await inviter(resp, club, "joueur", reserve));
  }, 180_000);

  it("le responsable remplit la fiche, un stade, un dirigeant et un classement", async () => {
    const { data: fiche, error } = await resp.client
      .from("clubs")
      .update({ numero_affiliation: "123456", email_officiel: "club@exemple.fr", nombre_equipes: 3 })
      .eq("id", club)
      .select("id");
    expect(error).toBeNull();
    expect(fiche).toHaveLength(1);

    const stade = await resp.client.from("club_stades").insert({ club_id: club, nom: "Stade d'essai" }).select("id");
    expect(stade.error).toBeNull();
    const bureau = await resp.client
      .from("club_bureau")
      .insert({ club_id: club, nom: "Nom d'essai", role: "Président" })
      .select("id");
    expect(bureau.error).toBeNull();

    const { data, error: erreurClassement } = await resp.client.rpc("enregistrer_classement", {
      p_equipe: seniors,
      p_competition: "Régional 3 · Poule d'essai",
      p_journee: 8,
      p_arrete_le: "2026-12-03",
      p_lignes: DEUX_LIGNES,
    });
    expect(erreurClassement).toBeNull();
    expect(typeof data).toBe("string");
  });

  it("le joueur (d'une autre équipe) et l'entraîneur lisent tout, sans rien pouvoir écrire", async () => {
    for (const compte of [joueur, entr]) {
      const { data: lignes } = await compte.client.from("classement_lignes").select("equipe").eq("club_id", club);
      expect(lignes).toHaveLength(2);
      const { data: stades } = await compte.client.from("club_stades").select("nom").eq("club_id", club);
      expect(stades).toHaveLength(1);
      const { data: bureau } = await compte.client.from("club_bureau").select("nom, role").eq("club_id", club);
      expect(bureau).toHaveLength(1);

      const ecrit = await compte.client.from("club_stades").insert({ club_id: club, nom: "X" });
      expect(ecrit.error).not.toBeNull();
      const efface = await compte.client.from("classement_lignes").delete().eq("club_id", club).select("id");
      expect(efface.data ?? []).toHaveLength(0);
      const fiche = await compte.client.from("clubs").update({ couleurs: "Rouge" }).eq("id", club).select("id");
      expect(fiche.data ?? []).toHaveLength(0);
      const rpc = await compte.client.rpc("enregistrer_classement", {
        p_equipe: seniors,
        p_competition: "X",
        p_journee: 9,
        p_arrete_le: "2026-12-10",
        p_lignes: DEUX_LIGNES,
      });
      expect(rpc.error).not.toBeNull();
    }
  });

  it("le responsable d'un autre club ne voit rien et n'écrit rien", async () => {
    const { data } = await resp2.client.from("classement_lignes").select("equipe").eq("club_id", club);
    expect(data ?? []).toHaveLength(0);
    const { data: bureau } = await resp2.client.from("club_bureau").select("nom").eq("club_id", club);
    expect(bureau ?? []).toHaveLength(0);
    const rpc = await resp2.client.rpc("enregistrer_classement", {
      p_equipe: seniors,
      p_competition: "X",
      p_journee: 9,
      p_arrete_le: "2026-12-10",
      p_lignes: DEUX_LIGNES,
    });
    expect(rpc.error).not.toBeNull();
    const stade = await resp2.client.from("club_stades").insert({ club_id: club, nom: "X" });
    expect(stade.error).not.toBeNull();
    // Ni modifier ni effacer ce qui est au club 1, ni y rattacher ses propres lignes.
    for (const table of ["club_stades", "club_bureau"]) {
      const modifie = await resp2.client.from(table).update({ nom: "X" }).eq("club_id", club).select("id");
      expect(modifie.data ?? []).toHaveLength(0);
      const efface = await resp2.client.from(table).delete().eq("club_id", club).select("id");
      expect(efface.data ?? []).toHaveLength(0);
    }
    const fiche = await resp2.client.from("clubs").update({ couleurs: "X" }).eq("id", club).select("id");
    expect(fiche.data ?? []).toHaveLength(0);
    // Un classement de SON club sur une équipe du club 1 : refusé par la clé composée.
    const croise = await resp2.client
      .from("classements")
      .insert({ club_id: club2, equipe_id: seniors, competition: "X", journee: 1, arrete_le: "2026-12-10" });
    expect(croise.error).not.toBeNull();
    // Un upsert sur l'équipe du club 1 : refusé, l'en-tête du club 1 reste.
    const ecrase = await resp2.client
      .from("classements")
      .upsert({ club_id: club, equipe_id: seniors, competition: "X", journee: 1, arrete_le: "2026-12-10" }, {
        onConflict: "equipe_id",
      });
    expect(ecrase.error).not.toBeNull();
    // Son propre club, lui, reste à lui.
    const sien = await resp2.client.from("club_stades").insert({ club_id: club2, nom: "Le sien" }).select("id");
    expect(sien.error).toBeNull();
  });

  it("un visiteur anonyme ne lit rien", async () => {
    const anonyme = clientNeuf();
    for (const table of ["classements", "classement_lignes", "club_stades", "club_bureau"]) {
      const { data } = await anonyme.from(table).select("id");
      expect(data ?? []).toHaveLength(0);
    }
  });

  it("la base refuse un classement incohérent, et garde l'ancien", async () => {
    const refus = await resp.client.rpc("enregistrer_classement", {
      p_equipe: seniors,
      p_competition: "X",
      p_journee: 9,
      p_arrete_le: "2026-12-10",
      p_lignes: [ligne("A", { joues: 1, gagnes: 1, nuls: 1 }), ligne("B")],
    });
    expect(refus.error).not.toBeNull();
    const deuxNous = await resp.client.rpc("enregistrer_classement", {
      p_equipe: seniors,
      p_competition: "X",
      p_journee: 9,
      p_arrete_le: "2026-12-10",
      p_lignes: [ligne("A", { estNous: true }), ligne("B", { estNous: true })],
    });
    expect(deuxNous.error).not.toBeNull();
    const { data } = await resp.client.from("classements").select("journee").eq("equipe_id", seniors).single<{ journee: number }>();
    expect(data?.journee).toBe(8);
  });

  it("refuse un téléphone ou une adresse dans le nom ou le rôle d'un dirigeant", async () => {
    const tel = await resp.client.from("club_bureau").insert({ club_id: club, nom: "Nom 06 12 34 56 78", role: "Président" });
    expect(tel.error).not.toBeNull();
    const mail = await resp.client.from("club_bureau").insert({ club_id: club, nom: "Nom", role: "a@b.fr" });
    expect(mail.error).not.toBeNull();
  });

  it("refuse un e-mail officiel mal formé et une compétition sur un entraînement", async () => {
    const email = await resp.client.from("clubs").update({ email_officiel: "pas une adresse" }).eq("id", club);
    expect(email.error).not.toBeNull();
    const seance = await resp.client
      .from("evenements")
      .insert({ club_id: club, equipe_id: seniors, type: "seance", date: "2026-12-10", competition: "X" });
    expect(seance.error).not.toBeNull();
  });
});
