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
 * Permissions de la migration 0013 (D79) : XI Quête. Les trois tables sont
 * PRIVÉES AU JOUEUR (réponse de Nassim, 2 décembre 2026) : ni un autre joueur,
 * ni l'entraîneur, ni le responsable, ni un autre club n'en voient une ligne.
 * Positif ET négatif. En attente tant que la 0013 n'est pas jouée.
 */

const PRET = CONFIGURE ? await tableExiste("quete_journees") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0013_quete.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

const AUJOURDHUI = aujourdhuiAParis();

function journee(club: string, jour: string, autres: Record<string, unknown> = {}) {
  return { id: randomUUID(), club_id: club, jour, statut: "validee", exercices: [1, 22, 30], ...autres };
}

async function compter(compte: Compte, table: string): Promise<number> {
  const { data, error } = await compte.client.from(table).select("*");
  expect(error).toBeNull();
  return (data ?? []).length;
}

describe.skipIf(!PRET)("XI Quête (RLS, 0013)", () => {
  let resp: Compte;
  let entr: Compte;
  let joueur: Compte;
  let joueur2: Compte;
  let partant: Compte;
  let resp2: Compte;
  let club: string;
  let club2: string;
  let journeeDuJour: string;

  beforeAll(async () => {
    resp = await creerCompte("p13-resp");
    entr = await creerCompte("p13-entr");
    joueur = await creerCompte("p13-joueur");
    joueur2 = await creerCompte("p13-joueur2");
    partant = await creerCompte("p13-partant");
    resp2 = await creerCompte("p13-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB QUETE`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB QUETE BIS`);
    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
    await rejoindre(joueur2, await inviter(resp, club, "joueur", seniors));
    await rejoindre(partant, await inviter(resp, club, "joueur", seniors));
  }, 180_000);

  it("le joueur écrit son profil, son test et sa journée, puis les relit", async () => {
    const profil = await joueur.client
      .from("quete_profils")
      .insert({ club_id: club, palier_depart: 4 })
      .select("user_id, commence_le")
      .single<{ user_id: string; commence_le: string }>();
    expect(profil.error).toBeNull();
    expect(profil.data?.user_id).toBe(joueur.identifiant);

    const test = await joueur.client.from("quete_tests").insert({
      id: randomUUID(),
      club_id: club,
      pompes: 24,
      squats: 41,
      gainage: 72,
      saut: 198,
      navette: 12,
      course: 2480,
    });
    expect(test.error).toBeNull();

    const ligne = journee(club, AUJOURDHUI);
    journeeDuJour = ligne.id;
    const ecrite = await joueur.client.from("quete_journees").insert(ligne);
    expect(ecrite.error).toBeNull();

    expect(await compter(joueur, "quete_profils")).toBe(1);
    expect(await compter(joueur, "quete_tests")).toBe(1);
    expect(await compter(joueur, "quete_journees")).toBe(1);
  });

  it("une deuxième validation du même jour est refusée par la clé unique", async () => {
    const { error } = await joueur.client.from("quete_journees").insert(journee(club, AUJOURDHUI));
    expect(error?.code).toBe("23505");
  });

  it("le joueur corrige les exercices du jour, jamais le jour lui-même", async () => {
    const corrige = await joueur.client
      .from("quete_journees")
      .update({ exercices: [1, 22, 30, 62] })
      .eq("id", journeeDuJour)
      .select("id");
    expect(corrige.error).toBeNull();
    expect(corrige.data).toHaveLength(1);
    const deplace = await joueur.client
      .from("quete_journees")
      .update({ jour: ajouterJours(AUJOURDHUI, -5) })
      .eq("id", journeeDuJour);
    expect(deplace.error).not.toBeNull();
  });

  it("fenêtre de dates : repos dans 7 jours accepté ; validée il y a 3 jours et repos dans 10 jours refusés", async () => {
    const repos = await joueur.client
      .from("quete_journees")
      .insert(journee(club, ajouterJours(AUJOURDHUI, 7), { statut: "repos", exercices: [] }));
    expect(repos.error).toBeNull();
    const ancienne = await joueur.client
      .from("quete_journees")
      .insert(journee(club, ajouterJours(AUJOURDHUI, -3)));
    expect(ancienne.error).not.toBeNull();
    const lointain = await joueur.client
      .from("quete_journees")
      .insert(journee(club, ajouterJours(AUJOURDHUI, 10), { statut: "repos", exercices: [] }));
    expect(lointain.error).not.toBeNull();
  });

  it("refuse un exercice hors catalogue, un défi inconnu et un repos qui porte des exercices", async () => {
    const hier = ajouterJours(AUJOURDHUI, -1);
    for (const autres of [
      { exercices: [121] }, // hors catalogue : la base accepte 1 à 120 depuis la 0032 (D130)
      { defis: ["triche"] },
      { statut: "repos", exercices: [1] },
    ]) {
      const { error } = await joueur.client.from("quete_journees").insert(journee(club, hier, autres));
      expect(error, JSON.stringify(autres)).not.toBeNull();
    }
  });

  it("personne n'écrit pour un autre, ni dans un autre club", async () => {
    const pourUnAutre = await joueur.client
      .from("quete_journees")
      .insert({ ...journee(club, AUJOURDHUI), user_id: joueur2.identifiant });
    expect(pourUnAutre.error).not.toBeNull();
    const ailleurs = await joueur.client.from("quete_journees").insert(journee(club2, AUJOURDHUI));
    expect(ailleurs.error).not.toBeNull();
  });

  it("un autre joueur, l'entraîneur, le responsable et un autre club ne voient RIEN", async () => {
    for (const compte of [joueur2, entr, resp, resp2]) {
      for (const table of ["quete_profils", "quete_tests", "quete_journees"]) {
        expect(await compter(compte, table), `${compte.nom} · ${table}`).toBe(0);
      }
    }
  });

  it("le staff ne peut ni modifier, ni supprimer, ni écrire une ligne de quête", async () => {
    const modifie = await entr.client
      .from("quete_journees")
      .update({ exercices: [] })
      .eq("id", journeeDuJour)
      .select("id");
    expect(modifie.data ?? []).toHaveLength(0);
    const supprime = await resp.client.from("quete_journees").delete().eq("id", journeeDuJour).select("id");
    expect(supprime.data ?? []).toHaveLength(0);
    const ecrit = await entr.client.from("quete_profils").insert({ club_id: club, palier_depart: 1 });
    expect(ecrit.error).not.toBeNull();
    expect(await compter(joueur, "quete_journees")).toBe(2);
  });

  it("un visiteur anonyme ne lit rien et n'écrit rien : la table lui est fermée", async () => {
    const lecture = await clientNeuf().from("quete_journees").select("*");
    expect(lecture.error?.code).toBe("42501");
    const ecriture = await clientNeuf().from("quete_journees").insert(journee(club, AUJOURDHUI));
    expect(ecriture.error).not.toBeNull();
  });

  it("un autre joueur du club et un autre club ne modifient ni n'effacent rien", async () => {
    for (const compte of [joueur2, resp2]) {
      const modifie = await compte.client
        .from("quete_journees")
        .update({ exercices: [] })
        .eq("id", journeeDuJour)
        .select("id");
      expect(modifie.data ?? [], compte.nom).toHaveLength(0);
      const efface = await compte.client.from("quete_journees").delete().eq("id", journeeDuJour).select("id");
      expect(efface.data ?? [], compte.nom).toHaveLength(0);
    }
    expect(await compter(joueur, "quete_journees")).toBe(2);
  });

  it("profil et tests : rien au nom d'un autre, rien dans un autre club, pas de date choisie, pas de modification", async () => {
    const pourUnAutre = await joueur2.client
      .from("quete_profils")
      .insert({ club_id: club, palier_depart: 1, user_id: joueur.identifiant });
    expect(pourUnAutre.error).not.toBeNull();
    const ailleurs = await joueur2.client.from("quete_profils").insert({ club_id: club2, palier_depart: 1 });
    expect(ailleurs.error).not.toBeNull();
    const resultats = { pompes: 10, squats: 10, gainage: 10, saut: 100, navette: 5, course: 1000 };
    const testAutre = await joueur2.client
      .from("quete_tests")
      .insert({ id: randomUUID(), club_id: club, user_id: joueur.identifiant, ...resultats });
    expect(testAutre.error).not.toBeNull();
    const testAilleurs = await joueur2.client
      .from("quete_tests")
      .insert({ id: randomUUID(), club_id: club2, ...resultats });
    expect(testAilleurs.error).not.toBeNull();
    const antidate = await joueur2.client
      .from("quete_tests")
      .insert({ id: randomUUID(), club_id: club, fait_le: "2020-01-01", ...resultats });
    expect(antidate.error).not.toBeNull();
    const profilModifie = await joueur.client
      .from("quete_profils")
      .update({ palier_depart: 10 })
      .eq("club_id", club);
    expect(profilModifie.error).not.toBeNull();
    const testModifie = await joueur.client.from("quete_tests").update({ pompes: 200 }).eq("club_id", club);
    expect(testModifie.error).not.toBeNull();
  });

  it("une journée ne change ni de propriétaire, ni de club, ni de fenêtre", async () => {
    const proprietaire = await joueur.client
      .from("quete_journees")
      .update({ user_id: joueur2.identifiant })
      .eq("id", journeeDuJour);
    expect(proprietaire.error).not.toBeNull();
    const deClub = await joueur.client
      .from("quete_journees")
      .update({ club_id: club2 })
      .eq("id", journeeDuJour);
    expect(deClub.error).not.toBeNull();
    // Le repos posé à J+7 ne devient pas une quête validée dans le futur.
    const repos = await joueur.client
      .from("quete_journees")
      .update({ statut: "validee", exercices: [1] })
      .eq("club_id", club)
      .eq("jour", ajouterJours(AUJOURDHUI, 7))
      .select("id");
    expect(repos.error !== null || (repos.data ?? []).length === 0).toBe(true);
  });

  it("refuse un exercice ou un défi en double", async () => {
    const hier = ajouterJours(AUJOURDHUI, -1);
    for (const autres of [{ exercices: [5, 5] }, { defis: ["mur", "mur"] }]) {
      const { error } = await joueur.client.from("quete_journees").insert(journee(club, hier, autres));
      expect(error, JSON.stringify(autres)).not.toBeNull();
    }
  });

  it("un responsable qui est aussi joueur ne voit que SES lignes", async () => {
    const ajout = await resp.client
      .from("adhesions")
      .insert({ club_id: club, user_id: resp.identifiant, role: "joueur", perimetre: "club" });
    expect(ajout.error).toBeNull();
    const ecrite = await resp.client.from("quete_journees").insert(journee(club, AUJOURDHUI));
    expect(ecrite.error).toBeNull();
    expect(await compter(resp, "quete_journees")).toBe(1);
    expect(await compter(resp, "quete_profils")).toBe(0);
    expect(await compter(resp, "quete_tests")).toBe(0);
  });

  it("parti du club, le joueur garde l'accès à SES lignes et les efface, sans pouvoir en créer (RGPD)", async () => {
    const profil = await partant.client.from("quete_profils").insert({ club_id: club, palier_depart: 2 });
    expect(profil.error).toBeNull();
    const aEcrire = journee(club, AUJOURDHUI);
    const ligneId = aEcrire.id;
    const ligne = await partant.client.from("quete_journees").insert(aEcrire);
    expect(ligne.error).toBeNull();

    const { data: adhesions } = await partant.client
      .from("adhesions")
      .select("id")
      .eq("club_id", club)
      .eq("user_id", partant.identifiant)
      .returns<{ id: string }[]>();
    expect(adhesions ?? []).toHaveLength(1);
    const depart = await resp.client.from("adhesions").delete().eq("id", adhesions?.[0]?.id ?? "").select("id");
    expect(depart.data ?? []).toHaveLength(1);

    expect(await compter(partant, "quete_journees")).toBe(1);
    expect(await compter(partant, "quete_profils")).toBe(1);
    const nouvelle = await partant.client
      .from("quete_journees")
      .insert(journee(club, ajouterJours(AUJOURDHUI, 1), { statut: "repos", exercices: [] }));
    expect(nouvelle.error).not.toBeNull();
    for (const compte of [resp, entr, joueur]) {
      const { data } = await compte.client
        .from("quete_journees")
        .select("id")
        .eq("id", ligneId);
      expect(data ?? [], compte.nom).toHaveLength(0);
    }
    const effacees = await partant.client.from("quete_journees").delete().eq("club_id", club).select("id");
    expect(effacees.error).toBeNull();
    const profilEfface = await partant.client.from("quete_profils").delete().eq("club_id", club).select("club_id");
    expect(profilEfface.error).toBeNull();
    expect((effacees.data ?? []).length).toBe(1);
    expect((profilEfface.data ?? []).length).toBe(1);
    expect(await compter(partant, "quete_journees")).toBe(0);
  });

  it("le joueur supprime sa journée du jour (annuler)", async () => {
    const { data, error } = await joueur.client
      .from("quete_journees")
      .delete()
      .eq("id", journeeDuJour)
      .select("id");
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });
});
