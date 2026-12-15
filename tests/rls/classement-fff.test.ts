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
  validerClub,
  type Compte,
} from "./aide";

/**
 * Permissions de la migration 0030 (D125) : l'adresse FFF du classement et
 * la réservation d'un essai du bouton « Actualiser ». Le responsable d'un club
 * validé seul ; une seule forme d'adresse (epreuves.fff.fr) ; un essai par
 * club toutes les 10 minutes, que rien ne remet à zéro ; rien d'un club à
 * l'autre, rien pour un supporter ni un visiteur. Positif ET négatif. En
 * attente tant que la 0030 n'est pas jouée (et sans validateur d'essai).
 */

const PRET = CONFIGURE
  ? (await fonctionExiste("reserver_actualisation_classement", {
      p_equipe: "00000000-0000-0000-0000-000000000000",
    })) && (await publicationPossible())
  : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0030_classement_source_fff.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

const ADRESSE = "https://epreuves.fff.fr/competition/engagement/457862-seniors-regional-3/phase/1/7/classement";

const DEUX_LIGNES = [
  { equipe: "Nous", estNous: true, points: 3, joues: 1, gagnes: 1, nuls: 0, perdus: 0, butsPour: 2, butsContre: 0 },
  { equipe: "Eux", points: 0, joues: 1, gagnes: 0, nuls: 0, perdus: 1, butsPour: 0, butsContre: 2 },
];

describe.skipIf(!PRET)("bouton « Actualiser depuis la FFF » (RLS, 0030)", () => {
  let resp: Compte;
  let entr: Compte;
  let joueur: Compte;
  let resp2: Compte;
  let fan: Compte;
  let club: string;
  let club2: string;
  let seniors: string;
  let reserve: string;

  beforeAll(async () => {
    resp = await creerCompte("p30-resp");
    entr = await creerCompte("p30-entr");
    joueur = await creerCompte("p30-joueur");
    resp2 = await creerCompte("p30-resp2");
    fan = await creerCompte("p30-fan");
    await fan.client.rpc("devenir_supporter", { p_quinze_ans: true });
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB FFF`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB FFF BIS`);
    seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    reserve = await equipeDeCategorie(resp, club, "reserve");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
    for (const equipe of [seniors, reserve]) {
      const { error } = await resp.client.rpc("enregistrer_classement", {
        p_equipe: equipe,
        p_competition: "Régional 3 · Poule d'essai",
        p_journee: 1,
        p_arrete_le: "2026-12-15",
        p_lignes: DEUX_LIGNES,
      });
      expect(error).toBeNull();
    }
  }, 180_000);

  it("club pas encore validé : « non-valide », et rien n'est réservé", async () => {
    const { data, error } = await resp.client.rpc("reserver_actualisation_classement", { p_equipe: seniors });
    expect(error).toBeNull();
    expect(data).toBe("non-valide");
    const fiche = await resp.client.from("clubs").update({ numero_affiliation: "999000030" }).eq("id", club);
    expect(fiche.error).toBeNull();
    await validerClub(club, resp);
  });

  it("sans adresse : « sans-source », et rien n'est réservé", async () => {
    const { data, error } = await resp.client.rpc("reserver_actualisation_classement", { p_equipe: seniors });
    expect(error).toBeNull();
    expect(data).toBe("sans-source");
  });

  it("le responsable donne une adresse de classement FFF ; toute autre adresse est refusée", async () => {
    for (const mauvaise of [
      "https://exemple.com/classement",
      ADRESSE.replace("https", "http"),
      `${ADRESSE}?x=1`,
      ADRESSE.replace("epreuves.fff.fr", "epreuves.fff.fr.exemple.com"),
    ]) {
      const { error } = await resp.client.from("classements").update({ source_fff: mauvaise }).eq("equipe_id", seniors);
      expect(error?.message ?? "").toContain("classement_source_fff");
    }
    const { data, error } = await resp.client
      .from("classements")
      .update({ source_fff: ADRESSE, releve_auto: false })
      .eq("equipe_id", seniors)
      .select("source_fff");
    expect(error).toBeNull();
    expect(data).toEqual([{ source_fff: ADRESSE }]);
  });

  it("un essai réservé, puis « trop-tot » pendant 10 minutes", async () => {
    const premier = await resp.client.rpc("reserver_actualisation_classement", { p_equipe: seniors });
    expect(premier.error).toBeNull();
    expect(premier.data).toBe("ok");
    const second = await resp.client.rpc("reserver_actualisation_classement", { p_equipe: seniors });
    expect(second.data).toBe("trop-tot");
  });

  it("l'entraîneur et le joueur lisent le classement, sans pouvoir changer l'adresse ni lancer un essai", async () => {
    for (const compte of [entr, joueur]) {
      const { data: lu } = await compte.client.from("classements").select("source_fff").eq("equipe_id", seniors);
      expect(lu).toEqual([{ source_fff: ADRESSE }]);
      const modifie = await compte.client
        .from("classements")
        .update({ source_fff: null })
        .eq("equipe_id", seniors)
        .select("id");
      expect(modifie.data ?? []).toHaveLength(0);
      const essai = await compte.client.rpc("reserver_actualisation_classement", { p_equipe: seniors });
      expect(essai.data).toBe("refuse");
      const essais = await compte.client.from("classement_essais_fff").select("id");
      expect(essais.error).not.toBeNull();
    }
  });

  it("le responsable d'un autre club ne lit, ne change ni ne réserve rien", async () => {
    const { data } = await resp2.client.from("classements").select("source_fff").eq("equipe_id", seniors);
    expect(data ?? []).toHaveLength(0);
    const modifie = await resp2.client
      .from("classements")
      .update({ source_fff: null })
      .eq("equipe_id", seniors)
      .select("id");
    expect(modifie.data ?? []).toHaveLength(0);
    const essai = await resp2.client.rpc("reserver_actualisation_classement", { p_equipe: seniors });
    expect(essai.data).toBe("refuse");
    // Son propre club, pas validé, ne peut pas lancer d'essai non plus.
    const sienne = await equipeDeCategorie(resp2, club2, "seniors_r3");
    const propre = await resp2.client.rpc("reserver_actualisation_classement", { p_equipe: sienne });
    expect(propre.data).toBe("non-valide");
  });

  it("personne, pas même le responsable, ne touche aux essais ni ne remet le délai à zéro", async () => {
    // Aucun droit sur la table des essais.
    const lu = await resp.client.from("classement_essais_fff").select("id");
    expect(lu.error).not.toBeNull();
    const efface = await resp.client.from("classement_essais_fff").delete().eq("club_id", club).select("id");
    expect(efface.error).not.toBeNull();
    // Effacer puis ressaisir tout le classement de l'équipe ne change rien au délai.
    const supprime = await resp.client.from("classements").delete().eq("equipe_id", seniors).select("id");
    expect(supprime.data ?? []).toHaveLength(1);
    const recree = await resp.client.rpc("enregistrer_classement", {
      p_equipe: seniors,
      p_competition: "Régional 3 · Poule d'essai",
      p_journee: 1,
      p_arrete_le: "2026-12-15",
      p_lignes: DEUX_LIGNES,
    });
    expect(recree.error).toBeNull();
    await resp.client.from("classements").update({ source_fff: ADRESSE }).eq("equipe_id", seniors);
    const encore = await resp.client.rpc("reserver_actualisation_classement", { p_equipe: seniors });
    expect(encore.data).toBe("trop-tot");
    // Ni par l'autre équipe du club : le délai compte par club.
    await resp.client.from("classements").update({ source_fff: ADRESSE }).eq("equipe_id", reserve);
    const autreEquipe = await resp.client.rpc("reserver_actualisation_classement", { p_equipe: reserve });
    expect(autreEquipe.data).toBe("trop-tot");
  });

  it("un supporter ne lit ni l'adresse ni les essais, et ne lance rien", async () => {
    const { data } = await fan.client.from("classements").select("source_fff, releve_auto").eq("club_id", club);
    expect(data ?? []).toHaveLength(0);
    const essais = await fan.client.from("classement_essais_fff").select("id");
    expect(essais.error).not.toBeNull();
    const essai = await fan.client.rpc("reserver_actualisation_classement", { p_equipe: seniors });
    expect(essai.data).toBe("refuse");
  });

  it("un visiteur sans compte ne lit rien et ne lance rien", async () => {
    const anonyme = clientNeuf();
    const { data, error } = await anonyme.rpc("reserver_actualisation_classement", { p_equipe: seniors });
    expect(data === "ok").toBe(false);
    expect(error).not.toBeNull();
    const lu = await anonyme.from("classements").select("source_fff").eq("club_id", club);
    expect(lu.data ?? []).toHaveLength(0);
    const essais = await anonyme.from("classement_essais_fff").select("id");
    expect(essais.data ?? []).toHaveLength(0);
  });
});
