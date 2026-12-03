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
 * Permissions de la migration 0015 (D83, D84) : l'onglet Santé de XI Quête. Repas,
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
  let mineur: Compte;
  let resp2: Compte;
  let club: string;
  let club2: string;
  let seniors: string;

  /** Une fiche joueur reliée au compte : l'âge s'y lit (D84, 15 ans au moins). */
  async function fiche(compte: Compte, dateNaissance: string): Promise<void> {
    const { data, error } = await resp.client.rpc("creer_joueur", {
      p_club: club,
      p_prenom: "Essai",
      p_nom: compte.identifiant.slice(0, 8),
      p_date_naissance: dateNaissance,
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: null,
      p_equipe: seniors,
    });
    if (error !== null || typeof data !== "string") throw new Error(`fiche : ${error?.message}`);
    const lien = await resp.client.rpc("rattacher_compte_au_joueur", { p_joueur: data, p_compte: compte.identifiant });
    if (lien.error !== null) throw new Error(lien.error.message);
  }

  beforeAll(async () => {
    resp = await creerCompte("p15-resp");
    entr = await creerCompte("p15-entr");
    joueur = await creerCompte("p15-joueur");
    joueur2 = await creerCompte("p15-joueur2");
    partant = await creerCompte("p15-partant");
    mineur = await creerCompte("p15-mineur");
    resp2 = await creerCompte("p15-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB SANTE`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB SANTE BIS`);
    seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
    await rejoindre(joueur2, await inviter(resp, club, "joueur", seniors));
    await rejoindre(partant, await inviter(resp, club, "joueur", seniors));
    await rejoindre(mineur, await inviter(resp, club, "joueur", seniors));
    for (const compte of [joueur, joueur2, partant]) await fiche(compte, "1999-05-05");
    // 15 ans dans deux jours : l'onglet lui est encore fermé (deux jours, pour éviter un 29 février).
    const dansDeuxJours = ajouterJours(AUJOURDHUI, 2);
    await fiche(mineur, `${Number(dansDeuxJours.slice(0, 4)) - 15}${dansDeuxJours.slice(4)}`);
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

  it("moins de 15 ans : le suivi ne s'active pas (D84)", async () => {
    const { data } = await mineur.client.rpc("sante_age_autorise", { p_club: club });
    expect(data).toBe(false);
    expect((await mineur.client.from("sante_profils").insert({ club_id: club })).error).not.toBeNull();
  });

  it("estimation par photo : accord daté par la base, 8 par jour, compteur invisible (D84)", async () => {
    const reserver = (compte: Compte) => compte.client.rpc("sante_reserver_estimation", { p_club: club });
    expect((await reserver(joueur)).data).toBe(false); // pas encore d'accord photo
    const accord = await joueur.client
      .from("sante_profils")
      .update({ photo_ia_le: "2001-01-01T00:00:00Z" })
      .eq("club_id", club)
      .select("photo_ia_le")
      .single<{ photo_ia_le: string }>();
    expect(accord.error).toBeNull();
    expect(accord.data?.photo_ia_le.slice(0, 4)).not.toBe("2001");
    const reponses: unknown[] = [];
    for (let i = 0; i < 9; i += 1) reponses.push((await reserver(joueur)).data);
    expect(reponses).toEqual([true, true, true, true, true, true, true, true, false]);
    expect((await joueur.client.from("sante_estimations").select("*")).error).not.toBeNull();
    for (const compte of [entr, resp, joueur2, resp2]) expect((await reserver(compte)).data).toBe(false);
  });

  it("effacer son suivi puis le réactiver ne remet pas le plafond à zéro (D84)", async () => {
    const reserver = () => joueur.client.rpc("sante_reserver_estimation", { p_club: club });
    expect((await reserver()).data).toBe(false);
    const sauvegarde = await joueur.client.from("sante_repas").select("id, jour, libelle, kcal, source");
    expect((await joueur.client.from("sante_profils").delete().eq("club_id", club).select("club_id")).data).toHaveLength(1);
    expect((await joueur.client.from("sante_profils").insert({ club_id: club, taille_cm: 180 })).error).toBeNull();
    await joueur.client.from("sante_profils").update({ photo_ia_le: new Date().toISOString() }).eq("club_id", club);
    expect((await reserver()).data).toBe(false);
    // On remet ses repas pour les tests suivants.
    for (const ligne of (sauvegarde.data ?? []) as Record<string, unknown>[]) {
      await joueur.client.from("sante_repas").insert({ ...ligne, club_id: club });
    }
  });

  it("parti du club, TOUT son suivi est effacé aussitôt, et il n'écrit plus (D84)", async () => {
    expect((await partant.client.from("sante_profils").insert({ club_id: club })).error).toBeNull();
    expect((await partant.client.from("sante_repas").insert(repas(club))).error).toBeNull();
    expect(await compter(partant, "sante_repas")).toBe(1);

    const { data: adhesions } = await partant.client
      .from("adhesions")
      .select("id")
      .eq("club_id", club)
      .eq("user_id", partant.identifiant)
      .returns<{ id: string }[]>();
    const depart = await resp.client.from("adhesions").delete().eq("id", adhesions?.[0]?.id ?? "").select("id");
    expect(depart.data ?? []).toHaveLength(1);

    for (const table of TABLES) expect(await compter(partant, table)).toBe(0);
    expect((await partant.client.from("sante_profils").insert({ club_id: club })).error).not.toBeNull();
  });
});
