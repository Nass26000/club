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
 * Permissions de la migration 0012 (D75) : les exercices créés par le coach.
 * La table est privée à son auteur, tant qu'il est staff actif du club.
 * Positif ET négatif. En attente tant que la 0012 n'est pas jouée.
 */

const PRET = CONFIGURE ? await tableExiste("exercices") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0012_exercices.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

function exercice(club: string, titre: string, autres: Record<string, unknown> = {}) {
  return {
    club_id: club,
    titre,
    categorie: "tactique",
    duree_min: 15,
    joueurs_min: 8,
    joueurs_max: 16,
    intensite: "haute",
    deroulement: "Étape 1\nÉtape 2",
    ...autres,
  };
}

describe.skipIf(!PRET)("exercices du coach (RLS, 0012)", () => {
  let resp: Compte;
  let entr: Compte;
  let entr2: Compte;
  let joueur: Compte;
  let resp2: Compte;
  let club: string;
  let club2: string;
  let mien: string;

  beforeAll(async () => {
    resp = await creerCompte("p12-resp");
    entr = await creerCompte("p12-entr");
    entr2 = await creerCompte("p12-entr2");
    joueur = await creerCompte("p12-joueur");
    resp2 = await creerCompte("p12-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB EXERCICES`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB EXERCICES BIS`);
    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(entr2, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
  }, 180_000);

  it("l'entraîneur crée son exercice et le relit ; l'auteur est rempli par la base", async () => {
    const { data, error } = await entr.client
      .from("exercices")
      .insert(exercice(club, "Rondo maison"))
      .select("id, cree_par, titre")
      .single<{ id: string; cree_par: string; titre: string }>();
    expect(error).toBeNull();
    expect(data?.cree_par).toBe(entr.identifiant);
    mien = data!.id;
    const { data: lus } = await entr.client
      .from("exercices")
      .select("titre")
      .eq("club_id", club);
    expect(lus).toEqual([{ titre: "Rondo maison" }]);
  });

  it("le responsable crée aussi les siens", async () => {
    const { error } = await resp.client
      .from("exercices")
      .insert(exercice(club, "Exercice du responsable"));
    expect(error).toBeNull();
  });

  it("personne d'autre ne le voit : autre entraîneur, responsable, joueur, autre club, visiteur", async () => {
    for (const compte of [entr2, resp, joueur, resp2]) {
      const { data } = await compte.client.from("exercices").select("id").eq("id", mien);
      expect(data ?? [], compte.email).toHaveLength(0);
    }
    const anonyme = await clientNeuf().from("exercices").select("id");
    expect(anonyme.data ?? []).toHaveLength(0);
  });

  it("un joueur ne crée rien ; personne n'écrit dans un club dont il n'est pas staff", async () => {
    const parJoueur = await joueur.client.from("exercices").insert(exercice(club, "Du joueur"));
    expect(parJoueur.error).not.toBeNull();
    const ailleurs = await entr.client
      .from("exercices")
      .insert(exercice(club2, "Dans l'autre club"));
    expect(ailleurs.error).not.toBeNull();
    const anonyme = await clientNeuf().from("exercices").insert(exercice(club, "Anonyme"));
    expect(anonyme.error).not.toBeNull();
  });

  it("l'auteur ne se fait pas passer pour un autre, et ne choisit ni id ni date", async () => {
    const usurpe = await entr.client
      .from("exercices")
      .insert({ ...exercice(club, "Usurpé"), cree_par: entr2.identifiant });
    expect(usurpe.error).not.toBeNull();
    const idImpose = await entr.client
      .from("exercices")
      .insert({ ...exercice(club, "Id imposé"), id: "00000000-0000-4000-8000-000000000001" });
    expect(idImpose.error).not.toBeNull();
    const dateImposee = await entr.client
      .from("exercices")
      .insert({ ...exercice(club, "Date imposée"), cree_le: "2000-01-01T00:00:00Z" });
    expect(dateImposee.error).not.toBeNull();
  });

  it("refuse les valeurs hors bornes", async () => {
    const mauvais = [
      { duree_min: 0 },
      { duree_min: 121 },
      { joueurs_min: 18, joueurs_max: 9 },
      { joueurs_max: 41 },
      { categorie: "magie" },
      { intensite: "extreme" },
      { titre: "   " },
      { titre: "x".repeat(61) },
      { deroulement: "" },
      { objectif: "a\u0007b" },
      { consignes: "x".repeat(601) },
      // La longueur brute compte, pas seulement le texte sans espaces.
      { titre: "a" + " ".repeat(80) },
      { deroulement: "a" + " ".repeat(1600) },
      // Pas de retour à la ligne dans un titre.
      { titre: "Deux\nlignes" },
    ];
    for (const champ of mauvais) {
      const { error } = await entr.client
        .from("exercices")
        .insert(exercice(club, "Mauvais", champ));
      // 23514 = contrainte CHECK : c'est bien la borne qui refuse, pas un droit.
      // (une catégorie inconnue tombe aussi sous un CHECK.)
      expect(error?.code, JSON.stringify(champ)).toBe("23514");
    }
  });

  it("accepte les retours à la ligne dans les textes longs", async () => {
    const { error } = await entr.client.from("exercices").insert(
      exercice(club, "Sur plusieurs lignes", {
        objectif: "Ligne 1\nLigne 2",
        consignes: "Point 1\nPoint 2",
        materiel: "Plots\nBallons",
      })
    );
    expect(error).toBeNull();
  });

  it("personne ne le modifie ; seul l'auteur le supprime", async () => {
    const modif = await entr.client
      .from("exercices")
      .update({ titre: "Pirate" })
      .eq("id", mien)
      .select("id");
    expect(modif.error ?? (modif.data ?? []).length === 0).toBeTruthy();
    const { data: titre } = await entr.client.from("exercices").select("titre").eq("id", mien);
    expect(titre).toEqual([{ titre: "Rondo maison" }]);

    const anonyme = await clientNeuf().from("exercices").delete().eq("id", mien).select("id");
    expect(anonyme.data ?? []).toHaveLength(0);
    for (const compte of [entr2, resp, resp2, joueur]) {
      const { data } = await compte.client
        .from("exercices")
        .delete()
        .eq("id", mien)
        .select("id");
      expect(data ?? [], compte.email).toHaveLength(0);
    }
    const { data: encore } = await entr.client.from("exercices").select("id").eq("id", mien);
    expect(encore).toHaveLength(1);

    const { data: supprime, error } = await entr.client
      .from("exercices")
      .delete()
      .eq("id", mien)
      .select("id");
    expect(error).toBeNull();
    expect(supprime).toHaveLength(1);
  });

  it("un staff qui quitte le club perd l'accès à ses exercices ; celui qui reste le garde", async () => {
    const partant = await creerCompte("p12-partant");
    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(partant, await inviter(resp, club, "entraineur", seniors));
    const { data: cree, error } = await partant.client
      .from("exercices")
      .insert(exercice(club, "Avant le départ"))
      .select("id")
      .single<{ id: string }>();
    expect(error).toBeNull();

    // Le responsable retire son adhésion : il n'est plus staff du club.
    const { data: adhesions } = await resp.client
      .from("adhesions")
      .select("id")
      .eq("club_id", club)
      .eq("user_id", partant.identifiant);
    const retrait = await resp.client
      .from("adhesions")
      .delete()
      .eq("id", (adhesions?.[0] as { id: string } | undefined)?.id ?? "");
    expect(retrait.error).toBeNull();

    const lecture = await partant.client.from("exercices").select("id").eq("id", cree!.id);
    expect(lecture.data ?? []).toHaveLength(0);
    const creation = await partant.client
      .from("exercices")
      .insert(exercice(club, "Après le départ"));
    expect(creation.error).not.toBeNull();
    const suppression = await partant.client
      .from("exercices")
      .delete()
      .eq("id", cree!.id)
      .select("id");
    expect(suppression.data ?? []).toHaveLength(0);

    // Cas positif : l'entraîneur resté au club relit toujours les siens.
    const { data: siens } = await entr.client
      .from("exercices")
      .select("titre")
      .eq("club_id", club);
    expect((siens ?? []).length).toBeGreaterThan(0);
  });
});
