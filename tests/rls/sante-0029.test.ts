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
  fonctionExiste,
  inviter,
  PREFIXE_ESSAI,
  rejoindre,
  type Compte,
} from "./aide";

/**
 * Permissions de la migration 0029 (D122, D123) : le suivi Santé vit dans le
 * téléphone, la base ne garde que le COMPTEUR des estimations par photo et la
 * DATE de l'accord photo. Positif ET négatif : rien sans accord noté ; 8 par
 * jour au joueur de 15 ans et plus de ce club, après son accord ; rien au
 * staff, à un mineur, à un joueur sans fiche, à un autre club, à anon ; le
 * retrait coupe tout ; personne ne lit ni le compteur ni les accords, pas même
 * le responsable. En attente tant que la 0029 n'est pas jouée.
 */

const FONCTION = "sante_reserver_estimation_telephone";
const PRET = CONFIGURE ? await fonctionExiste(FONCTION, { p_club: "00000000-0000-0000-0000-000000000000" }) : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente("la migration 0029_sante_estimations_telephone.sql n'a pas encore été jouée");
}

const AUJOURDHUI = aujourdhuiAParis();

describe.skipIf(!PRET)("Santé dans le téléphone : le compteur des estimations (RLS, 0029)", () => {
  let resp: Compte;
  let entr: Compte;
  let joueur: Compte;
  let joueur2: Compte;
  let sansFiche: Compte;
  let mineur: Compte;
  let resp2: Compte;
  let club: string;
  let club2: string;
  let seniors: string;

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

  const reserver = (compte: Compte, pourClub = club) => compte.client.rpc(FONCTION, { p_club: pourClub });
  const TEXTE = "a".repeat(64);
  const noter = (compte: Compte, accord: boolean, pourClub = club, texte = TEXTE) =>
    compte.client.rpc("sante_noter_accord_photo", { p_club: pourClub, p_accord: accord, p_texte: texte });

  beforeAll(async () => {
    resp = await creerCompte("p29-resp");
    entr = await creerCompte("p29-entr");
    joueur = await creerCompte("p29-joueur");
    joueur2 = await creerCompte("p29-joueur2");
    sansFiche = await creerCompte("p29-sansfiche");
    mineur = await creerCompte("p29-mineur");
    resp2 = await creerCompte("p29-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB SANTE 29`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB SANTE 29 BIS`);
    seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    for (const compte of [joueur, joueur2, sansFiche, mineur]) await rejoindre(compte, await inviter(resp, club, "joueur", seniors));
    await fiche(joueur, "1999-05-05");
    await fiche(joueur2, "2000-06-06");
    // 15 ans dans deux jours : encore fermé (deux jours, pour éviter un 29 février).
    const dansDeuxJours = ajouterJours(AUJOURDHUI, 2);
    await fiche(mineur, `${Number(dansDeuxJours.slice(0, 4)) - 15}${dansDeuxJours.slice(4)}`);
  }, 180_000);

  it("sans accord noté, aucune estimation ; l'accord rend la date de la base, la même s'il est redonné", async () => {
    expect((await reserver(joueur)).data).toBe("sans-accord");
    const premier = await noter(joueur, true);
    expect(premier.error).toBeNull();
    expect(Number.isNaN(Date.parse(String(premier.data)))).toBe(false);
    const encore = await noter(joueur, true);
    expect(encore.data).toBe(premier.data);
    // Un texte qui n'est pas une empreinte est refusé.
    expect((await noter(joueur, true, club, "pas une empreinte")).data).toBeNull();
  });

  it("le joueur de 15 ans et plus a 8 estimations par jour, la 9e est refusée", async () => {
    const reponses: unknown[] = [];
    for (let i = 0; i < 9; i += 1) {
      const { data, error } = await reserver(joueur);
      expect(error).toBeNull();
      reponses.push(data);
    }
    expect(reponses).toEqual(["ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "plafond"]);
  });

  it("donner l'accord est refusé au staff, à un mineur, sans fiche, et pour un autre club", async () => {
    for (const compte of [resp, entr, mineur, sansFiche]) {
      const { data, error } = await noter(compte, true);
      expect(error).toBeNull();
      expect(data).toBeNull();
    }
    expect((await noter(resp2, true, club)).data).toBeNull();
    expect((await noter(joueur, true, club2)).data).toBeNull();
  });

  it("l'estimation est refusée au staff, à un mineur, sans fiche, et pour un autre club", async () => {
    for (const compte of [resp, entr, mineur, sansFiche]) {
      const { data, error } = await reserver(compte);
      expect(error).toBeNull();
      expect(data).toBe("ferme");
    }
    expect((await reserver(resp2, club)).data).toBe("ferme");
    expect((await reserver(joueur, club2)).data).toBe("ferme");
  });

  it("personne ne lit le compteur ni les accords, pas même le responsable ; rien dans son journal", async () => {
    for (const compte of [joueur, resp, entr]) {
      for (const table of ["sante_estimations", "sante_accords_photo"]) {
        const { data, error } = await compte.client.from(table).select("*");
        expect(error !== null || (data ?? []).length === 0).toBe(true);
      }
      const ecrit = await compte.client
        .from("sante_accords_photo")
        .insert({ user_id: compte.identifiant, club_id: club, texte: TEXTE });
      expect(ecrit.error).not.toBeNull();
    }
    const journal = await resp.client.from("audit_log").select("table_cible").eq("club_id", club);
    expect((journal.data ?? []).filter((l) => String(l.table_cible).startsWith("sante"))).toEqual([]);
    const anonyme = clientNeuf();
    expect((await anonyme.rpc(FONCTION, { p_club: club })).error).not.toBeNull();
    expect((await anonyme.rpc("sante_noter_accord_photo", { p_club: club, p_accord: true, p_texte: TEXTE })).error).not.toBeNull();
    expect((await anonyme.from("sante_estimations").select("*")).data ?? []).toEqual([]);
    expect((await anonyme.from("sante_accords_photo").select("*")).data ?? []).toEqual([]);
  });

  it("un nouveau texte accepté ouvre un nouvel accord ; le retrait d'un coéquipier ne touche pas le mien", async () => {
    const avant = await noter(joueur, true);
    const autreTexte = await noter(joueur, true, club, "b".repeat(64));
    expect(autreTexte.data).not.toBeNull();
    expect(Date.parse(String(autreTexte.data))).toBeGreaterThanOrEqual(Date.parse(String(avant.data)));
    expect((await noter(joueur2, true)).data).not.toBeNull();
    expect((await noter(joueur2, false)).error).toBeNull();
    expect((await reserver(joueur2)).data).toBe("sans-accord");
    // Le mien tient toujours (le plafond du jour est atteint : « plafond », pas « sans-accord »).
    expect((await reserver(joueur)).data).toBe("plafond");
  });

  it("le retrait coupe l'estimation, et un retrait sans accord ne casse rien", async () => {
    const retrait = await noter(joueur, false);
    expect(retrait.error).toBeNull();
    expect(retrait.data).not.toBeNull();
    expect((await reserver(joueur)).data).toBe("sans-accord");
    expect((await noter(entr, false)).error).toBeNull();
  });
});
