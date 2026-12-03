import { randomUUID } from "node:crypto";

import { beforeAll, describe, expect, it } from "vitest";

import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { ajouterJours } from "@/lib/quete/calculs";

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
 * Permissions de la migration 0015 (D83) : l'onglet Santé de XI Quête. Repas,
 * poids et pas sont des DONNÉES DE SANTÉ, PRIVÉES AU JOUEUR : ni un coéquipier,
 * ni l'entraîneur, ni le responsable, ni un autre club n'en voient une ligne
 * (consigne de Nassim : jamais le suivi calorique au staff). Positif ET
 * négatif. En attente tant que la 0015 n'est pas jouée.
 */

const PRET = CONFIGURE ? await tableExiste("sante_repas") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente("la migration 0015_sante.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)");
}

const AUJOURDHUI = aujourdhuiAParis();
const TABLES = ["sante_profils", "sante_repas", "sante_poids", "sante_pas"] as const;

function repas(club: string, autres: Record<string, unknown> = {}) {
  return { id: randomUUID(), club_id: club, libelle: "Riz, poulet", kcal: 650, source: "photo", ...autres };
}

async function compter(compte: Compte, table: string): Promise<number> {
  const { data, error } = await compte.client.from(table).select("*");
  expect(error).toBeNull();
  return (data ?? []).length;
}

describe.skipIf(!PRET)("XI Quête, onglet Santé (RLS, 0015)", () => {
  let resp: Compte;
  let entr: Compte;
  let joueur: Compte;
  let joueur2: Compte;
  let partant: Compte;
  let resp2: Compte;
  let club: string;
  let club2: string;

  beforeAll(async () => {
    resp = await creerCompte("p15-resp");
    entr = await creerCompte("p15-entr");
    joueur = await creerCompte("p15-joueur");
    joueur2 = await creerCompte("p15-joueur2");
    partant = await creerCompte("p15-partant");
    resp2 = await creerCompte("p15-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB SANTE`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB SANTE BIS`);
    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
    await rejoindre(joueur2, await inviter(resp, club, "joueur", seniors));
    await rejoindre(partant, await inviter(resp, club, "joueur", seniors));
  }, 180_000);

  it("rien ne s'enregistre avant l'activation du suivi (son accord)", async () => {
    const { error } = await joueur.client.from("sante_repas").insert(repas(club));
    expect(error).not.toBeNull();
  });

  it("le joueur active son suivi, puis écrit repas, poids et pas, et les relit", async () => {
    const profil = await joueur.client
      .from("sante_profils")
      .insert({ club_id: club, taille_cm: 181 })
      .select("user_id, active_le")
      .single<{ user_id: string; active_le: string }>();
    expect(profil.error).toBeNull();
    expect(profil.data?.user_id).toBe(joueur.identifiant);

    expect((await joueur.client.from("sante_repas").insert(repas(club))).error).toBeNull();
    const hier = repas(club, { jour: ajouterJours(AUJOURDHUI, -1), source: "saisie", kcal: 400 });
    expect((await joueur.client.from("sante_repas").insert(hier)).error).toBeNull();
    const poids = { id: randomUUID(), club_id: club, poids_kg: 75.2 };
    expect((await joueur.client.from("sante_poids").insert(poids)).error).toBeNull();
    const pas = { id: randomUUID(), club_id: club, pas: 8432 };
    expect((await joueur.client.from("sante_pas").insert(pas)).error).toBeNull();

    expect(await compter(joueur, "sante_profils")).toBe(1);
    expect(await compter(joueur, "sante_repas")).toBe(2);
    expect(await compter(joueur, "sante_poids")).toBe(1);
    expect(await compter(joueur, "sante_pas")).toBe(1);
  });

  it("fenêtres et bornes : repas d'avant-hier, poids de demain, 6 000 kcal, source inconnue refusés", async () => {
    const refus = [
      await joueur.client.from("sante_repas").insert(repas(club, { jour: ajouterJours(AUJOURDHUI, -2) })),
      await joueur.client.from("sante_repas").insert(repas(club, { kcal: 6000 })),
      await joueur.client.from("sante_repas").insert(repas(club, { source: "ia" })),
      await joueur.client
        .from("sante_poids")
        .insert({ id: randomUUID(), club_id: club, jour: ajouterJours(AUJOURDHUI, 1), poids_kg: 75 }),
      await joueur.client
        .from("sante_pas")
        .insert({ id: randomUUID(), club_id: club, jour: ajouterJours(AUJOURDHUI, -8), pas: 100 }),
    ];
    for (const reponse of refus) expect(reponse.error).not.toBeNull();
  });

  it("un seul poids par jour ; le joueur le corrige, jamais sa date", async () => {
    const second = await joueur.client.from("sante_poids").insert({ id: randomUUID(), club_id: club, poids_kg: 75 });
    expect(second.error?.code).toBe("23505");
    const corrige = await joueur.client.from("sante_poids").update({ poids_kg: 74.9 }).eq("club_id", club).select("id");
    expect(corrige.error).toBeNull();
    expect(corrige.data).toHaveLength(1);
    const deplace = await joueur.client
      .from("sante_poids")
      .update({ jour: ajouterJours(AUJOURDHUI, -3) })
      .eq("club_id", club);
    expect(deplace.error).not.toBeNull();
  });

  it("personne d'autre ne lit rien : coéquipier, entraîneur, responsable, autre club, visiteur", async () => {
    for (const compte of [joueur2, entr, resp, resp2]) {
      for (const table of TABLES) expect(await compter(compte, table)).toBe(0);
    }
    // Le visiteur non connecté n'a aucun droit sur la table : la requête échoue.
    const anonyme = await clientNeuf().from("sante_repas").select("id");
    expect(anonyme.error).not.toBeNull();
    expect(anonyme.data ?? []).toEqual([]);
  });

  it("le staff ne modifie ni n'efface rien, et ne peut pas activer de suivi", async () => {
    for (const compte of [entr, resp]) {
      const efface = await compte.client.from("sante_repas").delete().eq("club_id", club).select("id");
      expect(efface.data ?? []).toEqual([]);
      const modifie = await compte.client
        .from("sante_poids")
        .update({ poids_kg: 100 })
        .eq("club_id", club)
        .select("id");
      expect(modifie.data ?? []).toEqual([]);
      const active = await compte.client.from("sante_profils").insert({ club_id: club });
      expect(active.error).not.toBeNull();
    }
    expect(await compter(joueur, "sante_repas")).toBe(2);
  });

  it("la taille et les pas se corrigent par le joueur seul ; un coéquipier ne touche à rien", async () => {
    const taille = await joueur.client.from("sante_profils").update({ taille_cm: 180 }).eq("club_id", club).select("club_id");
    expect(taille.data).toHaveLength(1);
    const pas = await joueur.client.from("sante_pas").update({ pas: 9000 }).eq("club_id", club).select("id");
    expect(pas.data).toHaveLength(1);
    for (const compte of [joueur2, entr, resp]) {
      const autreTaille = await compte.client
        .from("sante_profils")
        .update({ taille_cm: 150 })
        .eq("club_id", club)
        .select("club_id");
      expect(autreTaille.data ?? []).toEqual([]);
    }
    const coequipier = await joueur2.client.from("sante_repas").delete().eq("club_id", club).select("id");
    expect(coequipier.data ?? []).toEqual([]);
    const coequipierPas = await joueur2.client.from("sante_pas").update({ pas: 1 }).eq("club_id", club).select("id");
    expect(coequipierPas.data ?? []).toEqual([]);
    expect(await compter(joueur, "sante_repas")).toBe(2);
  });

  it("le joueur efface lui-même un repas", async () => {
    const aEffacer = repas(club, { kcal: 100 });
    expect((await joueur.client.from("sante_repas").insert(aEffacer)).error).toBeNull();
    const efface = await joueur.client.from("sante_repas").delete().eq("id", aEffacer.id).select("id");
    expect(efface.data).toHaveLength(1);
    expect(await compter(joueur, "sante_repas")).toBe(2);
  });

  it("personne n'écrit pour un autre, ni dans un club dont il n'est pas joueur", async () => {
    const pourUnAutre = await joueur2.client
      .from("sante_repas")
      .insert({ ...repas(club), user_id: joueur.identifiant });
    // Refusé par le droit sur la colonne `user_id`, avant toute clé étrangère.
    expect(pourUnAutre.error?.code).toBe("42501");
    const ailleurs = await joueur.client.from("sante_profils").insert({ club_id: club2 });
    expect(ailleurs.error).not.toBeNull();
  });

  it("parti du club, le joueur n'écrit plus, mais relit et efface tout (RGPD)", async () => {
    expect((await partant.client.from("sante_profils").insert({ club_id: club })).error).toBeNull();
    expect((await partant.client.from("sante_repas").insert(repas(club))).error).toBeNull();

    const { data: adhesions } = await partant.client
      .from("adhesions")
      .select("id")
      .eq("club_id", club)
      .eq("user_id", partant.identifiant)
      .returns<{ id: string }[]>();
    const depart = await resp.client.from("adhesions").delete().eq("id", adhesions?.[0]?.id ?? "").select("id");
    expect(depart.data ?? []).toHaveLength(1);

    expect((await partant.client.from("sante_repas").insert(repas(club))).error).not.toBeNull();
    const corrige = await partant.client.from("sante_profils").update({ taille_cm: 170 }).eq("club_id", club).select("club_id");
    expect(corrige.data ?? []).toEqual([]);
    expect(await compter(partant, "sante_repas")).toBe(1);
    const efface = await partant.client.from("sante_profils").delete().eq("club_id", club).select("club_id");
    expect(efface.data ?? []).toHaveLength(1);
    // Effacer le profil efface le reste (clé étrangère en cascade).
    for (const table of TABLES) expect(await compter(partant, table)).toBe(0);
  });
});
