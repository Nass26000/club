import { randomUUID } from "node:crypto";

import { beforeAll, describe, expect, it } from "vitest";

import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { etatQuete } from "@/lib/quete/calculs";
import type { JourneeQuete } from "@/lib/quete/types";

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
 * Permissions de la migration 0014 (D80) : le classement de XI Quête.
 * - un coéquipier voit le nom de qui a accepté, et rien d'autre que les points
 *   de qui a refusé (ni nom, ni photo, ni identifiant) ;
 * - le classement d'une équipe est réservé à ses joueurs et à son encadrement ;
 *   celui du club, à tout membre du club ;
 * - un autre club et un visiteur anonyme ne voient rien ;
 * - chacun ne règle que sa propre apparition.
 * En attente tant que la 0014 n'est pas jouée.
 */

const PRET = CONFIGURE ? await colonneExiste("quete_profils", "visible_classement") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0014_quete_classement.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

const COMPARTIMENT = "photos-joueurs";
const IMAGE = new Blob([new Uint8Array([82, 73, 70, 70, 36, 0, 0, 0, 87, 69, 66, 80])], { type: "image/webp" });

type Ligne = {
  est_moi: boolean;
  visible: boolean;
  joueur_id: string | null;
  prenom: string | null;
  nom: string | null;
  photo_le: string | null;
  points: number;
  points_semaine: number;
  serie: number;
  validees: number;
  palier: number;
};

/** Les seules colonnes que la base rend : des totaux, jamais une journée. */
const COLONNES = [
  "est_moi",
  "joueur_id",
  "nom",
  "palier",
  "photo_le",
  "points",
  "points_semaine",
  "prenom",
  "serie",
  "validees",
  "visible",
];

describe.skipIf(!PRET)("classement de XI Quête (RLS, 0014)", () => {
  let resp: Compte;
  let entrSeniors: Compte;
  let visible: Compte;
  let masque: Compte;
  let reserviste: Compte;
  let resp2: Compte;
  let club: string;
  let seniors: string;
  let reserve: string;
  let ficheVisible: string;
  let ficheMasque: string;

  async function fiche(nom: string, equipe: string, compte: Compte): Promise<string> {
    const { data, error } = await resp.client.rpc("creer_joueur", {
      p_club: club,
      p_prenom: "Essai",
      p_nom: nom,
      p_date_naissance: "1999-05-05",
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: null,
      p_equipe: equipe,
    });
    if (error !== null || typeof data !== "string") throw new Error(`fiche : ${error?.message}`);
    const lien = await resp.client.rpc("rattacher_compte_au_joueur", { p_joueur: data, p_compte: compte.identifiant });
    if (lien.error !== null) throw new Error(lien.error.message);
    return data;
  }

  async function commencerEtValider(compte: Compte, exercices: number[]): Promise<void> {
    const profil = await compte.client.from("quete_profils").insert({ club_id: club, palier_depart: 2 });
    if (profil.error !== null) throw new Error(profil.error.message);
    const jour = await compte.client.from("quete_journees").insert({
      id: randomUUID(),
      club_id: club,
      jour: aujourdhuiAParis(),
      statut: "validee",
      exercices,
    });
    if (jour.error !== null) throw new Error(jour.error.message);
  }

  async function classement(compte: Compte, equipe: string | null): Promise<Ligne[]> {
    const { data, error } = await compte.client.rpc("classement_quete", { p_club: club, p_equipe: equipe });
    expect(error).toBeNull();
    return (data ?? []) as Ligne[];
  }

  beforeAll(async () => {
    resp = await creerCompte("p14-resp");
    entrSeniors = await creerCompte("p14-entr");
    visible = await creerCompte("p14-visible");
    masque = await creerCompte("p14-masque");
    reserviste = await creerCompte("p14-reserve");
    resp2 = await creerCompte("p14-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB CLASSEMENT`);
    await creerClub(resp2, `${PREFIXE_ESSAI} CLUB CLASSEMENT BIS`);
    seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    reserve = await equipeDeCategorie(resp, club, "reserve");
    await rejoindre(entrSeniors, await inviter(resp, club, "entraineur", seniors));
    for (const [compte, equipe] of [
      [visible, seniors],
      [masque, seniors],
      [reserviste, reserve],
    ] as const) {
      await rejoindre(compte, await inviter(resp, club, "joueur", equipe));
    }
    ficheVisible = await fiche("Visible", seniors, visible);
    ficheMasque = await fiche("Masque", seniors, masque);
    await fiche("Reserviste", reserve, reserviste);
    await commencerEtValider(visible, [1, 22]);
    await commencerEtValider(masque, [83, 90, 66, 1, 36, 22, 30]);
    await commencerEtValider(reserviste, [31]);
    const choix = await visible.client
      .from("quete_profils")
      .update({ visible_classement: true })
      .eq("club_id", club)
      .select("club_id");
    if ((choix.data ?? []).length !== 1) throw new Error("le joueur n'a pas pu se rendre visible");
    // Une photo pour chacun des deux seniors (dépôt par le responsable).
    for (const ficheId of [ficheVisible, ficheMasque]) {
      const { error } = await resp.client.storage
        .from(COMPARTIMENT)
        .upload(`${club}/${ficheId}.webp`, IMAGE, { contentType: "image/webp", upsert: true });
      if (error !== null) throw new Error(`photo : ${error.message}`);
    }
  }, 240_000);

  it("un coéquipier voit le nom de qui a accepté, et seulement les points de qui a refusé", async () => {
    const lignes = await classement(visible, seniors);
    expect(lignes).toHaveLength(2);
    const autre = lignes.find((ligne) => !ligne.est_moi);
    expect(autre?.visible).toBe(false);
    expect([autre?.joueur_id, autre?.prenom, autre?.nom, autre?.photo_le]).toEqual([null, null, null, null]);
    // Ses points, calculés par la base : 7 exercices de l'exemple du PDF (114) × 1,2 au palier 2.
    expect(autre?.points).toBe(137);
    expect(autre?.validees).toBe(1);
    expect(Object.keys(autre ?? {}).sort()).toEqual(COLONNES);

    const vusParLeMasque = await classement(masque, seniors);
    const leVisible = vusParLeMasque.find((ligne) => !ligne.est_moi);
    expect(leVisible?.nom).toBe("Visible");
    expect(leVisible?.joueur_id).toBe(ficheVisible);
    const moi = vusParLeMasque.find((ligne) => ligne.est_moi);
    expect(moi?.nom).toBe("Masque");
    expect(moi?.visible).toBe(false);
  });

  it("le classement d'une équipe est fermé aux autres équipes ; celui du club est ouvert au club", async () => {
    expect(await classement(reserviste, seniors)).toHaveLength(0);
    const club3 = await classement(reserviste, null);
    expect(club3).toHaveLength(3);
    expect(club3.filter((ligne) => ligne.nom !== null).map((ligne) => ligne.nom).sort()).toEqual([
      "Reserviste",
      "Visible",
    ]);
  });

  it("calcule dans la base les mêmes points que l'application", async () => {
    const [{ data: profils }, { data: journees }] = await Promise.all([
      masque.client.from("quete_profils").select("palier_depart, commence_le").eq("club_id", club),
      masque.client.from("quete_journees").select("id, jour, statut, exercices, defis").eq("club_id", club),
    ]);
    const profil = (profils ?? [])[0] as { palier_depart: number; commence_le: string };
    const etat = etatQuete(
      {
        profil: { palierDepart: profil.palier_depart, commenceLe: profil.commence_le },
        journees: (journees ?? []) as JourneeQuete[],
        tests: [],
      },
      aujourdhuiAParis()
    );
    const moi = (await classement(masque, seniors)).find((ligne) => ligne.est_moi);
    expect([moi?.points, moi?.serie, moi?.validees, moi?.palier]).toEqual([
      etat.xpTotal,
      etat.serie,
      etat.validees,
      etat.palier,
    ]);
  });

  it("rend les lignes dans un ordre tiré au hasard, jamais calé sur les fiches", async () => {
    const ordres = new Set<string>();
    for (let essai = 0; essai < 15; essai += 1) {
      const lignes = await classement(resp, null);
      ordres.add(lignes.map((ligne) => `${ligne.points}-${ligne.visible}`).join("|"));
    }
    expect(ordres.size).toBeGreaterThan(1);
  });

  it("le staff voit le classement, jamais les journées brutes", async () => {
    const vues = await classement(entrSeniors, seniors);
    expect(vues).toHaveLength(2);
    for (const ligne of vues) expect(Object.keys(ligne).sort()).toEqual(COLONNES);
    expect(await classement(entrSeniors, reserve)).toHaveLength(0);
    expect(await classement(entrSeniors, null)).toHaveLength(3);
    expect(await classement(resp, reserve)).toHaveLength(1);
    const { data } = await entrSeniors.client.from("quete_journees").select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("un autre club et un visiteur anonyme ne voient rien", async () => {
    expect(await classement(resp2, null)).toHaveLength(0);
    expect(await classement(resp2, seniors)).toHaveLength(0);
    const anonyme = await clientNeuf().rpc("classement_quete", { p_club: club, p_equipe: null });
    expect(anonyme.error).not.toBeNull();
  });

  it("chacun ne règle que sa propre apparition, et rien d'autre de son profil", async () => {
    const autrui = await visible.client
      .from("quete_profils")
      .update({ visible_classement: true })
      .eq("user_id", masque.identifiant)
      .select("club_id");
    expect(autrui.data ?? []).toHaveLength(0);
    const parLeCoach = await entrSeniors.client
      .from("quete_profils")
      .update({ visible_classement: false })
      .eq("club_id", club)
      .select("club_id");
    expect(parLeCoach.data ?? []).toHaveLength(0);
    const palier = await masque.client.from("quete_profils").update({ palier_depart: 10 }).eq("club_id", club);
    expect(palier.error).not.toBeNull();
  });

  it("la photo de qui a accepté est lisible par le club ; celle d'un masqué ne l'est pas", async () => {
    const accepte = await reserviste.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheVisible}.webp`, 60);
    expect(accepte.error).toBeNull();
    const refuse = await reserviste.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheMasque}.webp`, 60);
    expect(refuse.error).not.toBeNull();
    const ailleurs = await resp2.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheVisible}.webp`, 60);
    expect(ailleurs.error).not.toBeNull();
  });

  it("parti du club : il quitte le classement, sa photo se ferme, il peut encore redevenir anonyme", async () => {
    const { data: adhesions } = await visible.client
      .from("adhesions")
      .select("id")
      .eq("club_id", club)
      .eq("user_id", visible.identifiant)
      .returns<{ id: string }[]>();
    const depart = await resp.client.from("adhesions").delete().eq("id", adhesions?.[0]?.id ?? "").select("id");
    expect(depart.data ?? []).toHaveLength(1);

    const club2 = await classement(reserviste, null);
    expect(club2.some((ligne) => ligne.nom === "Visible")).toBe(false);
    const photo = await reserviste.client.storage
      .from(COMPARTIMENT)
      .createSignedUrl(`${club}/${ficheVisible}.webp`, 60);
    expect(photo.error).not.toBeNull();

    const retrait = await visible.client
      .from("quete_profils")
      .update({ visible_classement: false })
      .eq("club_id", club)
      .select("club_id");
    expect(retrait.error).toBeNull();
    expect(retrait.data ?? []).toHaveLength(1);
    const retour = await visible.client
      .from("quete_profils")
      .update({ visible_classement: true })
      .eq("club_id", club)
      .select("club_id");
    expect(retour.error !== null || (retour.data ?? []).length === 0).toBe(true);
  });
});
