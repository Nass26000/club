import { beforeAll, describe, expect, it } from "vitest";

import {
  avertirEnAttente,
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
 * Permissions de la migration 0011 (D72) : les tactiques d'une équipe, en
 * positif ET en négatif. En attente tant que la 0011 n'est pas jouée.
 */

const PRET = CONFIGURE ? await tableExiste("tactiques") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente("la migration 0011_tactiques.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)");
}

const ROLES = { "0": { role: "gardien", objectif: "equilibre" }, "5": { role: "mezzala", objectif: "attaquer" } };

function tactique(equipe: string, nom: string, autres: Record<string, unknown> = {}) {
  return {
    p_id: null,
    p_equipe: equipe,
    p_nom: nom,
    p_preselection: "pressing_haut",
    p_dispositif: "4-3-3",
    p_style: "equilibre",
    p_approche: "haute",
    p_consignes: ["pressing_apres_perte"],
    p_roles: ROLES,
    p_activer: true,
    ...autres,
  };
}

describe.skipIf(!PRET)("tactiques (RLS, 0011)", () => {
  let resp: Compte;
  let entrSeniors: Compte;
  let entrReserve: Compte;
  let joueur: Compte;
  let resp2: Compte;
  let club: string;
  let seniors: string;
  let premiere: string;

  beforeAll(async () => {
    resp = await creerCompte("p11-resp");
    entrSeniors = await creerCompte("p11-entr-s");
    entrReserve = await creerCompte("p11-entr-r");
    joueur = await creerCompte("p11-joueur");
    resp2 = await creerCompte("p11-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB TACTIQUES`);
    await creerClub(resp2, `${PREFIXE_ESSAI} CLUB TACTIQUES BIS`);
    seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    const reserve = await equipeDeCategorie(resp, club, "reserve");
    await rejoindre(entrSeniors, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(entrReserve, await inviter(resp, club, "entraineur", reserve));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
  }, 180_000);

  it("l'entraîneur de l'équipe crée une tactique active, et la relit", async () => {
    const { data, error } = await entrSeniors.client.rpc("enregistrer_tactique", tactique(seniors, "Pressing"));
    expect(error).toBeNull();
    premiere = data as string;
    const { data: lues } = await entrSeniors.client.from("tactiques").select("nom, active, roles").eq("equipe_id", seniors);
    expect(lues).toEqual([{ nom: "Pressing", active: true, roles: ROLES }]);
  });

  it("activer une deuxième tactique désactive la première", async () => {
    const { error } = await entrSeniors.client.rpc("enregistrer_tactique", tactique(seniors, "Bloc bas", { p_approche: "basse" }));
    expect(error).toBeNull();
    const { data } = await entrSeniors.client.from("tactiques").select("nom, active").eq("equipe_id", seniors).order("nom");
    expect(data).toEqual([
      { nom: "Bloc bas", active: true },
      { nom: "Pressing", active: false },
    ]);
  });

  it("refuse un autre entraîneur, un autre club, un joueur", async () => {
    for (const compte of [entrReserve, resp2, joueur]) {
      const { error } = await compte.client.rpc("enregistrer_tactique", tactique(seniors, `Intrus ${compte.email}`));
      expect(error?.message, compte.email).toContain("ACCES_REFUSE");
      const lecture = await compte.client.from("tactiques").select("id").eq("equipe_id", seniors);
      expect(lecture.data ?? [], compte.email).toHaveLength(0);
    }
  });

  it("refuse les valeurs hors des listes et les noms en double", async () => {
    const mauvais = [
      { p_dispositif: "2-2-6" },
      { p_style: "tiki-taka" },
      { p_approche: "extreme" },
      { p_preselection: "inconnue" },
      { p_consignes: ["inconnue"] },
      { p_roles: { "11": { role: "gardien", objectif: "equilibre" } } },
      { p_roles: { "0": { role: "libero", objectif: "equilibre" } } },
      { p_roles: { "0": { role: "gardien", objectif: "tout" } } },
      { p_nom: "   " },
      { p_nom: "x".repeat(41) },
    ];
    for (const [index, champ] of mauvais.entries()) {
      const { error } = await entrSeniors.client.rpc("enregistrer_tactique", tactique(seniors, `Mauvaise ${index}`, { ...champ, p_activer: false }));
      expect(error, JSON.stringify(champ)).not.toBeNull();
    }
    const doublon = await entrSeniors.client.rpc("enregistrer_tactique", tactique(seniors, "PRESSING", { p_activer: false }));
    expect(doublon.error?.message).toContain("tactique_nom_unique_par_equipe");
  });

  it("personne n'écrit directement ; la suppression suit le même droit", async () => {
    const direct = await resp.client.from("tactiques").update({ nom: "Pirate" }).eq("id", premiere).select("id");
    expect(direct.error ?? (direct.data ?? []).length === 0).toBeTruthy();
    const refus = await entrReserve.client.rpc("supprimer_tactique", { p_id: premiere });
    expect(refus.error?.message).toContain("ACCES_REFUSE");
    const ok = await entrSeniors.client.rpc("supprimer_tactique", { p_id: premiere });
    expect(ok.error).toBeNull();
  });

  it("le responsable écrit aussi ; un p_id d'une autre équipe est refusé ; pas de clé en plus dans les rôles", async () => {
    const { data: reserveId } = await resp.client.from("equipes").select("id").eq("club_id", club).eq("categorie", "reserve");
    const reserve = (reserveId?.[0] as { id: string } | undefined)?.id ?? "";
    const { data: tactiqueReserve, error } = await resp.client.rpc("enregistrer_tactique", tactique(reserve, "Réserve"));
    expect(error).toBeNull();

    const piege = await entrSeniors.client.rpc("enregistrer_tactique", tactique(seniors, "Piège", { p_id: tactiqueReserve, p_activer: false }));
    expect(piege.error?.message).toContain("ACCES_REFUSE");

    const cleEnPlus = await entrSeniors.client.rpc("enregistrer_tactique", tactique(seniors, "Clé en plus", {
      p_activer: false,
      p_roles: { "0": { role: "gardien", objectif: "equilibre", x: "texte libre" } },
    }));
    expect(cleEnPlus.error).not.toBeNull();
  });

  it("la composition suit le dispositif de la tactique active, et ne s'en écarte pas", async () => {
    const fiche = await resp.client.rpc("creer_joueur", {
      p_club: club, p_prenom: "Essai", p_nom: "Compo", p_date_naissance: "1999-01-01",
      p_postes: ["milieu"], p_pied_fort: "droit", p_numero: null, p_equipe: seniors,
    });
    const lignes = [{ joueur: fiche.data, statut: "remplacant", emplacement: null }];
    const actuelle = await entrSeniors.client.from("tactiques").select("dispositif").eq("equipe_id", seniors).eq("active", true);
    const dispositif = (actuelle.data?.[0] as { dispositif: string } | undefined)?.dispositif ?? "4-3-3";

    const autre = await entrSeniors.client.rpc("enregistrer_composition", { p_equipe: seniors, p_formation: dispositif === "4-4-2" ? "4-3-3" : "4-4-2", p_capitaine: null, p_lignes: lignes });
    expect(autre.error?.message).toContain("COMPOSITION_INVALIDE");
    const meme = await entrSeniors.client.rpc("enregistrer_composition", { p_equipe: seniors, p_formation: dispositif, p_capitaine: null, p_lignes: lignes });
    expect(meme.error).toBeNull();

    // On active une tactique en 5-3-2 : la composition prend ce dispositif.
    const { error } = await entrSeniors.client.rpc("enregistrer_tactique", tactique(seniors, "Cinq derrière", { p_dispositif: "5-3-2" }));
    expect(error).toBeNull();
    const { data } = await entrSeniors.client.from("compositions").select("formation").eq("equipe_id", seniors);
    expect(data).toEqual([{ formation: "5-3-2" }]);
  });
});
