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
  rejoindre,
  type Compte,
} from "./aide";

/**
 * La migration 0028 (D119) : des lectures rapides, avec les MÊMES droits.
 *   · une lecture SANS filtre ne rend que ce qu'on a le droit de voir, et
 *     répond au lieu d'atteindre la limite de 8 secondes de la base ;
 *   · créer un joueur, un match, une note rend bien la ligne créée (0004) ;
 *   · une personne retirée du club ne lit plus rien, tout de suite ;
 *   · les listes « mes clubs », « mes joueurs »… sont fermées sans compte.
 * Les autres fichiers de ce dossier vérifient les droits table par table.
 * En attente tant que la 0028 n'est pas jouée.
 */

const PRET = CONFIGURE && (await fonctionExiste("mes_fiches"));
if (!CONFIGURE) avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
else if (!PRET) avertirEnAttente("la migration 0028 n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)");

/** Large : le réseau compte aussi. Avant la 0028, la base abandonnait à 8 s. */
const DELAI_MAX_MS = 4000;

describe.skipIf(!PRET)("lire vite, sans rien voir de plus (RLS, 0028)", () => {
  let resp: Compte;
  let entr: Compte;
  let joueur: Compte;
  let etranger: Compte;
  let club: string;
  let seniors: string;
  let fiche: string;
  let autreFiche: string;

  async function creerFiche(nom: string): Promise<string> {
    const { data, error } = await resp.client.rpc("creer_joueur", {
      p_club: club,
      p_prenom: "Essai",
      p_nom: nom,
      p_date_naissance: "1998-03-12",
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: null,
      p_equipe: seniors,
    });
    if (error !== null) throw new Error(error.message);
    return data as string;
  }

  /** Lit toute une table, sans aucun filtre, et rend les clubs et joueurs rencontrés. */
  async function toutLire(compte: Compte, table: string, colonne: string): Promise<string[]> {
    const depart = Date.now();
    const { data, error } = await compte.client.from(table).select(colonne);
    const duree = Date.now() - depart;
    expect(error, table).toBeNull();
    expect(duree, `${table} : ${duree} ms`).toBeLessThan(DELAI_MAX_MS);
    const lignes = (data ?? []) as unknown as Record<string, string>[];
    return [...new Set(lignes.map((ligne) => ligne[colonne] ?? ""))].sort();
  }

  beforeAll(async () => {
    resp = await creerCompte("p28-resp");
    entr = await creerCompte("p28-entr");
    joueur = await creerCompte("p28-joueur");
    etranger = await creerCompte("p28-etranger");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB 28`);
    seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
    fiche = await creerFiche("Moi");
    autreFiche = await creerFiche("Autre");
    const lien = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: fiche,
      p_compte: joueur.identifiant,
    });
    if (lien.error !== null) throw new Error(lien.error.message);
  });

  it("le responsable crée un match et une note, et lit la ligne créée", async () => {
    const match = await resp.client
      .from("evenements")
      .insert({ club_id: club, equipe_id: seniors, type: "match", date: "2027-03-06", adversaire: "Essai" })
      .select("id");
    expect(match.error).toBeNull();
    expect(match.data).toHaveLength(1);
    const note = await resp.client
      .from("notes_joueur")
      .insert([
        { club_id: club, joueur_id: fiche, attribut: "passes", note: 60 },
        { club_id: club, joueur_id: autreFiche, attribut: "passes", note: 61 },
      ])
      .select("id");
    expect(note.error).toBeNull();
    expect(note.data).toHaveLength(2);
  });

  it("sans filtre, le staff ne lit que son club, et vite", async () => {
    for (const compte of [resp, entr]) {
      for (const table of ["joueurs", "joueurs_equipes", "notes_joueur", "v_notes_actuelles", "evenements"]) {
        expect(await toutLire(compte, table, "club_id"), table).toEqual([club]);
      }
      expect(await toutLire(compte, "joueurs", "id")).toEqual([fiche, autreFiche].sort());
      await toutLire(compte, "tentatives", "club_id");
    }
  });

  it("sans filtre, un joueur ne lit que sa fiche et ses notes", async () => {
    expect(await toutLire(joueur, "joueurs", "id")).toEqual([fiche]);
    for (const table of ["joueurs_equipes", "notes_joueur", "v_notes_actuelles"]) {
      expect(await toutLire(joueur, table, "joueur_id"), table).toEqual([fiche]);
    }
    for (const table of ["compositions", "tactiques", "evenements_comportement", "audit_log", "invitations"]) {
      expect(await toutLire(joueur, table, "club_id"), table).toEqual([]);
    }
  });

  it("sans filtre, une personne d'aucun club ne lit rien, et vite", async () => {
    for (const table of [
      "equipes", "adhesions", "joueurs", "joueurs_equipes", "notes_joueur", "v_notes_actuelles",
      "evenements", "feuille_match", "tentatives", "videos_mesure", "protocoles", "journees_eval", "audit_log",
    ]) {
      expect(await toutLire(etranger, table, "club_id"), table).toEqual([]);
    }
    expect(await toutLire(etranger, "clubs", "id")).toEqual([]);
  });

  it("les listes ne rendent que ce qui est à soi, et rien sans compte", async () => {
    const mesClubs = await entr.client.rpc("mes_clubs");
    expect(mesClubs.data).toEqual([club]);
    expect((await entr.client.rpc("mes_clubs", { p_role: "responsable" })).data).toEqual([]);
    expect((await etranger.client.rpc("mes_joueurs_encadres")).data).toEqual([]);
    for (const nom of [
      "mes_clubs", "mes_equipes_entrainees", "mes_equipes_encadrees", "mes_fiches", "mes_equipes_visibles",
      "mes_joueurs_entraines", "mes_joueurs_encadres", "mes_evenements_encadres", "mes_ateliers_tenus",
      "mes_ateliers_publies", "mes_personnes_encadrees",
    ]) {
      const { error } = await clientNeuf().rpc(nom);
      expect(error?.code, nom).toBe("42501");
    }
  });

  it("membre de deux clubs : chacun des deux, avec le rôle qu'on y a", async () => {
    const sien = await creerClub(joueur, `${PREFIXE_ESSAI} CLUB 28 B`);
    expect(await toutLire(joueur, "clubs", "id")).toEqual([club, sien].sort());
    expect((await joueur.client.rpc("mes_clubs", { p_role: "responsable" })).data).toEqual([sien]);
    // Responsable chez lui, toujours simple joueur dans l'autre club.
    expect(await toutLire(joueur, "joueurs", "id")).toEqual([fiche]);
    expect(await toutLire(joueur, "invitations", "club_id")).toEqual([]);
    expect(await toutLire(resp, "clubs", "id")).toEqual([club]);
  });

  it("un rôle d'entraîneur qui commence plus tard n'ouvre rien aujourd'hui", async () => {
    // Deux jours : la base compte en heure universelle.
    const debut = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const ajout = await resp.client
      .from("adhesions")
      .insert({ club_id: club, user_id: joueur.identifiant, role: "entraineur", perimetre: "club", debut })
      .select("id");
    expect(ajout.error).toBeNull();
    expect(ajout.data).toHaveLength(1);
    expect((await joueur.client.rpc("mes_clubs", { p_role: "entraineur" })).data).toEqual([]);
    expect(await toutLire(joueur, "joueurs", "id")).toEqual([fiche]);
    expect(await toutLire(joueur, "compositions", "club_id")).toEqual([]);
  });

  it("un entraîneur retiré du club ne lit plus rien, tout de suite", async () => {
    const retrait = await resp.client
      .from("adhesions")
      .delete()
      .eq("club_id", club)
      .eq("user_id", entr.identifiant)
      .select("id");
    expect(retrait.error).toBeNull();
    expect(retrait.data).toHaveLength(1);
    for (const table of ["joueurs", "notes_joueur", "evenements"]) {
      expect(await toutLire(entr, table, "club_id"), table).toEqual([]);
    }
  });
});
