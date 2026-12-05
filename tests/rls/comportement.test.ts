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
 * Permissions de la migration 0024 (D100) : les événements de comportement.
 *   · lus, ajoutés et effacés par le STAFF DU JOUEUR seulement : le responsable
 *     du club, l'entraîneur d'une équipe du joueur ;
 *   · jamais par le joueur lui-même, un autre joueur, l'entraîneur d'une autre
 *     équipe, un autre club, un compte sans club, ni sans compte ;
 *   · pas de modification ; ajout et effacement au journal, SANS la description ;
 *   · ni date future, ni plus de 12 mois, ni e-mail ni téléphone ;
 *   · un fait ne passe pas d'un club à l'autre (clé étrangère club + joueur) ;
 *   · la fiche effacée emporte ses événements.
 * En attente tant que la 0024 n'est pas jouée.
 */

const PRET = CONFIGURE && (await tableExiste("evenements_comportement"));

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0024_evenements_comportement.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

type Ligne = { id: string; joueur_id: string; type: string; auteur_id: string | null };

function jour(decalage: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + decalage);
  return date.toISOString().slice(0, 10);
}

describe.skipIf(!PRET)("événements de comportement (RLS, 0024)", () => {
  let resp: Compte;
  let entrSeniors: Compte;
  let entrReserve: Compte;
  let joueurCompte: Compte;
  let resp2: Compte;
  let seul: Compte;
  let club: string;
  let club2: string;
  let joueur: string;
  let joueurReserve: string;
  let joueurClub2: string;

  async function creerFiche(equipe: string, nom: string, par?: Compte, dans?: string): Promise<string> {
    const { data, error } = await (par ?? resp).client.rpc("creer_joueur", {
      p_club: dans ?? club,
      p_prenom: "Essai",
      p_nom: nom,
      p_date_naissance: "2000-05-05",
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: null,
      p_equipe: equipe,
    });
    if (error !== null || typeof data !== "string") throw new Error(`fiche : ${error?.message}`);
    return data;
  }

  function ecrire(
    compte: Compte,
    surcharge: Partial<{ id: string; club_id: string; joueur_id: string; type: string; date_fait: string; description: string }> = {}
  ) {
    return compte.client
      .from("evenements_comportement")
      .insert({
        id: crypto.randomUUID(),
        club_id: club,
        joueur_id: joueur,
        type: "absence_non_prevenue",
        date_fait: jour(-1),
        description: "Absent mardi sans prévenir.",
        ...surcharge,
      })
      .select("id");
  }

  async function lus(compte: Compte): Promise<Ligne[]> {
    const { data } = await compte.client
      .from("evenements_comportement")
      .select("id, joueur_id, type, auteur_id")
      .eq("club_id", club);
    return (data ?? []) as Ligne[];
  }

  beforeAll(async () => {
    resp = await creerCompte("p24-resp");
    entrSeniors = await creerCompte("p24-entrS");
    entrReserve = await creerCompte("p24-entrR");
    joueurCompte = await creerCompte("p24-joueur");
    resp2 = await creerCompte("p24-resp2");
    seul = await creerCompte("p24-seul");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB COMPORTEMENT`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB COMPORTEMENT 2`);
    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    const reserve = await equipeDeCategorie(resp, club, "reserve");
    await rejoindre(entrSeniors, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(entrReserve, await inviter(resp, club, "entraineur", reserve));
    await rejoindre(joueurCompte, await inviter(resp, club, "joueur", seniors));
    joueur = await creerFiche(seniors, "Comporte");
    joueurReserve = await creerFiche(reserve, "Reserve");
    joueurClub2 = await creerFiche(
      await equipeDeCategorie(resp2, club2, "seniors_r3"),
      "Ailleurs",
      resp2,
      club2
    );
    // La fiche du joueur reliée à son compte : il ne doit RIEN lire, même sur lui.
    const lien = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: joueur,
      p_compte: joueurCompte.identifiant,
    });
    if (lien.error !== null) throw new Error(lien.error.message);
  }, 180_000);

  it("le responsable et l'entraîneur du joueur écrivent et lisent ; l'auteur est posé par la base", async () => {
    const parResp = await ecrire(resp, { type: "carton_jaune", description: "Carton pour contestation." });
    expect(parResp.error).toBeNull();
    const parEntr = await ecrire(entrSeniors);
    expect(parEntr.error).toBeNull();
    // On ne saisit pas au nom d'un autre : la colonne de l'auteur n'est pas ouverte.
    const auNomDunAutre = await resp.client
      .from("evenements_comportement")
      .insert({
        club_id: club,
        joueur_id: joueur,
        type: "carton_rouge",
        description: "Essai au nom d'un autre.",
        auteur_id: entrSeniors.identifiant,
      })
      .select("id");
    expect(auNomDunAutre.error).not.toBeNull();
    for (const compte of [resp, entrSeniors]) {
      const lignes = await lus(compte);
      expect(lignes.map((ligne) => ligne.type).sort()).toEqual(["absence_non_prevenue", "carton_jaune"]);
    }
    const lignes = await lus(resp);
    expect(lignes.find((ligne) => ligne.type === "carton_jaune")?.auteur_id).toBe(resp.identifiant);
    expect(lignes.find((ligne) => ligne.type === "absence_non_prevenue")?.auteur_id).toBe(
      entrSeniors.identifiant
    );
  });

  it("personne d'autre : ni le joueur lui-même, ni l'entraîneur d'une autre équipe, ni un autre club", async () => {
    for (const compte of [joueurCompte, entrReserve, resp2, seul]) {
      expect(await lus(compte)).toHaveLength(0);
      const tentative = await ecrire(compte);
      expect(tentative.error).not.toBeNull();
    }
    // L'entraîneur de la réserve écrit sur SON joueur, pas sur celui des seniors.
    expect((await ecrire(entrReserve, { joueur_id: joueurReserve })).error).toBeNull();
    expect((await lus(entrReserve)).map((ligne) => ligne.joueur_id)).toEqual([joueurReserve]);
    expect((await lus(entrSeniors)).map((ligne) => ligne.joueur_id)).not.toContain(joueurReserve);
    // Un autre club ne glisse pas un fait chez nous en se servant de son propre club_id.
    expect((await ecrire(resp2, { club_id: club2 })).error).not.toBeNull();
    // Ni en mélangeant les clubs : le club et le joueur doivent aller ensemble.
    expect((await ecrire(resp2, { club_id: club, joueur_id: joueurClub2 })).error).not.toBeNull();
    expect((await ecrire(resp, { club_id: club2 })).error).not.toBeNull();
    // Le responsable de l'autre club écrit chez lui, et ne lit que chez lui.
    expect((await ecrire(resp2, { club_id: club2, joueur_id: joueurClub2 })).error).toBeNull();
    expect(await lus(resp2)).toHaveLength(0);
    const chezLui = await resp2.client.from("evenements_comportement").select("joueur_id");
    expect(((chezLui.data ?? []) as { joueur_id: string }[]).map((ligne) => ligne.joueur_id)).toEqual([
      joueurClub2,
    ]);
    // Sans compte : rien.
    const anonyme = clientNeuf();
    const lu = await anonyme.from("evenements_comportement").select("id");
    expect(lu.data ?? []).toHaveLength(0);
    expect(
      (
        await anonyme.from("evenements_comportement").insert({
          club_id: club,
          joueur_id: joueur,
          type: "carton_rouge",
          description: "x",
        })
      ).error
    ).not.toBeNull();
  });

  it("refuse le futur, plus de 12 mois, un type inconnu, une description vide ou avec des coordonnées", async () => {
    expect((await ecrire(resp, { date_fait: jour(2) })).error?.message).toContain("comportement_date");
    expect((await ecrire(resp, { date_fait: jour(-400) })).error?.message).toContain("comportement_date");
    expect((await ecrire(resp, { type: "retard" })).error).not.toBeNull();
    expect((await ecrire(resp, { description: "   " })).error).not.toBeNull();
    expect((await ecrire(resp, { description: "x".repeat(501) })).error).not.toBeNull();
    expect(
      (await ecrire(resp, { description: "Écrire à joueur@exemple.fr" })).error?.message
    ).toContain("comportement_sans_coordonnees");
    expect((await ecrire(resp, { description: "Appeler le 06 12 34 56 78" })).error?.message).toContain(
      "comportement_sans_coordonnees"
    );
  });

  it("pas de modification ; l'effacement reste au staff du joueur, et tout passe au journal", async () => {
    // Un fait du joueur des seniors, choisi exprès (la réserve a aussi le sien).
    const premier = (await lus(resp)).find((ligne) => ligne.joueur_id === joueur);
    expect(premier).toBeDefined();
    const modifie = await resp.client
      .from("evenements_comportement")
      .update({ description: "Réécrit" })
      .eq("id", premier!.id)
      .select("id");
    expect(modifie.error).not.toBeNull();
    expect(modifie.data ?? []).toHaveLength(0);

    for (const compte of [joueurCompte, entrReserve, resp2]) {
      const efface = await compte.client
        .from("evenements_comportement")
        .delete()
        .eq("id", premier!.id)
        .select("id");
      expect(efface.data ?? []).toHaveLength(0);
    }
    const efface = await entrSeniors.client
      .from("evenements_comportement")
      .delete()
      .eq("id", premier!.id)
      .select("id");
    expect(efface.data ?? []).toHaveLength(1);

    const { data: journal } = await resp.client
      .from("audit_log")
      .select("action, details")
      .eq("table_cible", "evenements_comportement")
      .eq("ligne_id", premier!.id);
    const lignes = (journal ?? []) as { action: string; details: Record<string, unknown> }[];
    expect(lignes.map((ligne) => ligne.action).sort()).toEqual(["creation", "suppression"]);
    for (const ligne of lignes) {
      // Le journal garde qui, quoi, quand ; jamais le texte (il partirait après 12 mois sinon).
      expect(ligne.details).toMatchObject({ joueur_id: joueur, type: premier!.type });
      expect(JSON.stringify(ligne.details)).not.toContain("description");
      expect(JSON.stringify(ligne.details)).not.toContain("mardi");
    }
  });

  it("la fiche du joueur effacée emporte ses événements", async () => {
    const fiche = await creerFiche(await equipeDeCategorie(resp, club, "seniors_r3"), "Efface");
    expect((await ecrire(resp, { joueur_id: fiche })).error).toBeNull();
    expect((await lus(resp)).some((ligne) => ligne.joueur_id === fiche)).toBe(true);
    const efface = await resp.client.from("joueurs").delete().eq("id", fiche).select("id");
    expect(efface.data ?? []).toHaveLength(1);
    expect((await lus(resp)).some((ligne) => ligne.joueur_id === fiche)).toBe(false);
  });
});
