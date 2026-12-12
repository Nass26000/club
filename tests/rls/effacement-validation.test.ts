import { beforeAll, describe, expect, it } from "vitest";

import {
  avertirEnAttente,
  clientNeuf,
  clientValidateur,
  CONFIGURE,
  creerClub,
  creerCompte,
  equipeDeCategorie,
  fonctionExiste,
  inviter,
  PREFIXE_ESSAI,
  rejoindre,
  validerClub,
  type Compte,
} from "./aide";

/**
 * Permissions de la migration 0027 (D112) :
 *   · effacer un joueur évalué, mesures publiées comprises : le responsable du
 *     club seul ; le résultat de l'adversaire reste, le compte du joueur aussi,
 *     et le journal ne garde plus le contenu de la fiche ;
 *   · un club ne publie qu'une fois validé ; seul un validateur valide, et
 *     l'application ne peut pas en nommer ;
 *   · le ménage du journal ne s'appelle pas depuis l'application.
 * En attente tant que la 0027 n'est pas jouée.
 */

const PRET =
  CONFIGURE &&
  (await fonctionExiste("effacer_joueur", { p_joueur: "00000000-0000-0000-0000-000000000000" }));
const VALIDATEUR = PRET ? await clientValidateur() : null;

if (!CONFIGURE) avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
else if (!PRET) avertirEnAttente("la migration 0027 n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)");
else if (VALIDATEUR === null) avertirEnAttente("validateur d'essai absent : npm run essais:validateur");

describe.skipIf(!PRET)("effacer un joueur, valider un club (RLS, 0027)", () => {
  let resp: Compte;
  let entr: Compte;
  let joueur: Compte;
  let resp2: Compte;
  let club: string;
  let fiche: string;
  let adversaire: string;
  let mesureAdverse: string;

  async function creerFiche(nom: string, equipe: string): Promise<string> {
    const { data, error } = await resp.client.rpc("creer_joueur", {
      p_club: club,
      p_prenom: "Essai",
      p_nom: nom,
      p_date_naissance: "1998-03-12",
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: null,
      p_equipe: equipe,
    });
    if (error !== null) throw new Error(error.message);
    return data as string;
  }

  async function inserer(table: string, ligne: Record<string, unknown>): Promise<string> {
    const { data, error } = await resp.client.from(table).insert(ligne).select("id").single<{ id: string }>();
    if (error !== null) throw new Error(`${table} : ${error.message}`);
    return data.id;
  }

  beforeAll(async () => {
    resp = await creerCompte("p27-resp");
    entr = await creerCompte("p27-entr");
    joueur = await creerCompte("p27-joueur");
    resp2 = await creerCompte("p27-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB 27`);
    await creerClub(resp2, `${PREFIXE_ESSAI} CLUB 27 B`);
    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
    fiche = await creerFiche("Aeffacer", seniors);
    adversaire = await creerFiche("Reste", seniors);
    const lien = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: fiche,
      p_compte: joueur.identifiant,
    });
    if (lien.error !== null) throw new Error(lien.error.message);

    const protocole = await inserer("protocoles", {
      club_id: club,
      nom: "Duel d'essai",
      dimension: "duel",
      unite: "s",
      sens: "plus_bas",
      methode: "saisie",
      erreur_type: 0.1,
    });
    const journee = await inserer("journees_eval", {
      club_id: club,
      libelle: "Journée d'essai",
      date: new Date().toISOString().slice(0, 10),
      statut: "en_cours",
    });
    const atelier = await inserer("ateliers", {
      club_id: club,
      journee_id: journee,
      protocole_id: protocole,
      groupe: "tous",
    });
    const nomme = await resp.client.rpc("nommer_evaluateur", {
      p_atelier: atelier,
      p_evaluateur: entr.identifiant,
    });
    if (nomme.error !== null) throw new Error(nomme.error.message);
    mesureAdverse = crypto.randomUUID();
    for (const [id, qui, contre] of [
      [crypto.randomUUID(), fiche, adversaire],
      [mesureAdverse, adversaire, fiche],
    ]) {
      const { error } = await entr.client.rpc("enregistrer_mesure", {
        p_id: id,
        p_atelier: atelier,
        p_joueur: qui,
        p_valeur: 4.2,
        p_source: "saisie",
        p_adversaire: contre,
      });
      if (error !== null) throw new Error(`mesure : ${error.message}`);
    }
    const publiee = await resp.client.from("journees_eval").update({ statut: "publiee" }).eq("id", journee).select("id");
    if (publiee.error !== null) throw new Error(publiee.error.message);
  }, 240_000);

  it("l'entraîneur, le joueur, un autre club et un visiteur n'effacent rien et ne comptent rien", async () => {
    for (const client of [entr.client, joueur.client, resp2.client, clientNeuf()]) {
      expect((await client.rpc("effacer_joueur", { p_joueur: fiche })).error).not.toBeNull();
      const apercu = await client.rpc("apercu_effacement_joueur", { p_joueur: fiche });
      expect(apercu.data ?? []).toEqual([]);
    }
    const { data } = await resp.client.from("joueurs").select("id").eq("id", fiche);
    expect(data).toHaveLength(1);
  });

  it("même le responsable n'efface plus la ligne en direct (une copie resterait au journal)", async () => {
    expect((await resp.client.from("joueurs").delete().eq("id", fiche)).error).not.toBeNull();
  });

  it("le responsable voit ce qui part, puis efface tout ; l'adversaire garde son résultat", async () => {
    const apercu = await resp.client.rpc("apercu_effacement_joueur", { p_joueur: fiche });
    expect(apercu.error).toBeNull();
    expect(apercu.data?.[0]).toMatchObject({ mesures: 1, mesures_publiees: 1, duels: 1 });

    expect((await resp.client.rpc("effacer_joueur", { p_joueur: fiche })).error).toBeNull();
    expect((await resp.client.from("joueurs").select("id").eq("id", fiche)).data).toEqual([]);
    const { data: restante } = await entr.client
      .from("tentatives")
      .select("valeur_brute, adversaire_id")
      .eq("id", mesureAdverse)
      .single<{ valeur_brute: number; adversaire_id: string | null }>();
    expect(Number(restante?.valeur_brute)).toBe(4.2);
    expect(restante?.adversaire_id).toBeNull();
    // Son compte et son adhésion sont à lui : ils restent.
    const { data: adhesions } = await joueur.client.from("adhesions").select("id").eq("club_id", club);
    expect(adhesions).toHaveLength(1);
  });

  it("le journal dit qui a effacé, sans garder la fiche", async () => {
    const { data, error } = await resp.client
      .from("audit_log")
      .select("action, user_id, details")
      .eq("club_id", club)
      .eq("table_cible", "joueurs")
      .eq("ligne_id", fiche)
      .neq("action", "acces");
    expect(error).toBeNull();
    const suppression = (data ?? []).find((ligne) => ligne.action === "suppression");
    expect(suppression?.user_id).toBe(resp.identifiant);
    expect(JSON.stringify(data)).not.toContain("Aeffacer");
  });

  it("le ménage du journal et la liste des validateurs sont hors de portée", async () => {
    expect((await resp.client.rpc("journal_menage")).error).not.toBeNull();
    expect((await resp.client.from("validateurs").select("user_id")).error).not.toBeNull();
    expect((await resp.client.from("validateurs").insert({ user_id: resp.identifiant })).error).not.toBeNull();
  });

  it("un club non validé ne publie pas, et ne se valide pas lui-même", async () => {
    expect((await resp.client.rpc("demander_validation_club", { p_club: club })).error?.message).toContain(
      "supporter_sans_affiliation"
    );
    await resp.client.from("clubs").update({ numero_affiliation: "999000027" }).eq("id", club);
    const publier = await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: true });
    expect(publier.error?.message).toContain("supporter_club_non_valide");
    expect(
      (await resp.client.from("clubs").update({ valide_le: new Date().toISOString() }).eq("id", club)).error
    ).not.toBeNull();
    for (const compte of [resp, entr, joueur, resp2]) {
      const { error } = await compte.client.rpc("decider_validation_club", { p_club: club, p_valide: true });
      expect(error).not.toBeNull();
      expect((await compte.client.rpc("clubs_a_valider")).data ?? []).toEqual([]);
    }
    for (const compte of [entr, joueur, resp2]) {
      expect((await compte.client.rpc("demander_validation_club", { p_club: club })).error).not.toBeNull();
    }
    expect((await resp.client.rpc("demander_validation_club", { p_club: club })).error).toBeNull();
  });

  it.skipIf(VALIDATEUR === null)(
    "le validateur valide ce qu'il a lu ; changer de numéro ou de nom fait retomber la validation et la publication",
    async () => {
      const validateur = VALIDATEUR!;
      const { data: liste } = await validateur.rpc("clubs_a_valider");
      expect((liste as { id: string }[]).some((ligne) => ligne.id === club)).toBe(true);
      // Valider n'ouvre rien du club.
      expect((await validateur.from("clubs").select("id").eq("id", club)).data).toEqual([]);
      expect((await validateur.from("joueurs").select("id").eq("club_id", club)).data).toEqual([]);

      // Il valide ce qu'il a LU : un nom ou un numéro changé entre-temps est refusé.
      for (const lu of [
        {},
        { p_nom: "Un autre nom", p_numero: "999000027" },
        { p_nom: `${PREFIXE_ESSAI} CLUB 27`, p_numero: "111111" },
      ]) {
        const { error } = await validateur.rpc("decider_validation_club", {
          p_club: club,
          p_valide: true,
          ...lu,
        });
        expect(error?.message).toContain("supporter_club_modifie");
      }

      for (const changement of [
        { numero_affiliation: "999000028" },
        { nom: `${PREFIXE_ESSAI} GRAND CLUB CONNU` },
      ]) {
        await validerClub(club, resp);
        expect(
          (await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: true })).error
        ).toBeNull();
        expect((await resp.client.from("clubs").update(changement).eq("id", club)).error).toBeNull();
        const { data } = await resp.client
          .from("clubs")
          .select("valide_le, supporter_publie_le, validation_demandee_le")
          .eq("id", club)
          .single();
        expect(data).toEqual({ valide_le: null, supporter_publie_le: null, validation_demandee_le: null });
      }
    }
  );
});
