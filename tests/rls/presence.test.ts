import type { SupabaseClient } from "@supabase/supabase-js";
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
 * Permissions des tables de présence et de la feuille de match.
 *
 * D74 : l'application ne lit et n'écrit plus la présence, mais ses tables
 * (`convocations`, `regles_selection`, vues de taux) restent en base avec
 * leurs données. Leurs droits doivent donc rester justes : ces tests restent.
 *
 * Le point qui compte le plus : **un joueur ne doit pas pouvoir se pointer
 * présent lui-même**. Les droits de colonne de PostgreSQL valent pour un rôle,
 * et le staff comme les joueurs sont tous `authenticated` — c'est pour cela que
 * la réponse du joueur passe par une fonction, et le pointage par une politique
 * réservée au staff.
 */

const TABLES_PRETES = CONFIGURE ? await tableExiste("evenements") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!TABLES_PRETES) {
  avertirEnAttente(
    "la migration 0005_presence.sql n'a pas encore été jouée " +
      "(voir docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

type Decor = {
  resp: Compte;
  entrSeniors: Compte;
  entrReserve: Compte;
  compteA: Compte;
  compteB: Compte;
  resp2: Compte;
  visiteur: SupabaseClient;
  club: string;
  club2: string;
  equipeSeniors: string;
  equipeReserve: string;
  ficheA: string;
  ficheB: string;
  /** Coéquipier de A, dans les seniors, sans compte. */
  ficheC: string;
  /** Séance des seniors. */
  seance: string;
  /** Convocation du joueur A à cette séance. */
  convocationA: string;
};

async function creerFiche(
  compte: Compte,
  clubId: string,
  nom: string,
  equipeId: string,
  userId: string | null
): Promise<string> {
  const { data, error } = await compte.client.rpc("creer_joueur", {
    p_club: clubId,
    p_prenom: "Essai",
    p_nom: nom,
    p_date_naissance: "1998-03-12",
    p_postes: ["milieu"],
    p_pied_fort: "droit",
    p_numero: null,
    p_equipe: equipeId,
  });
  if (error !== null) throw new Error(`creer_joueur : ${error.message}`);
  const identifiant = data as string;

  if (userId !== null) {
    const { error: lien } = await compte.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: identifiant,
      p_compte: userId,
    });
    if (lien !== null) throw new Error(`rattachement du compte : ${lien.message}`);
  }
  return identifiant;
}

describe.skipIf(!TABLES_PRETES)("permissions de la présence (RLS)", () => {
  let d: Decor;

  beforeAll(async () => {
    const resp = await creerCompte("p4-resp");
    const entrSeniors = await creerCompte("p4-entr-s");
    const entrReserve = await creerCompte("p4-entr-r");
    const compteA = await creerCompte("p4-joueur-a");
    const compteB = await creerCompte("p4-joueur-b");
    const resp2 = await creerCompte("p4-resp2");

    const club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB PRESENCE`);
    const club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB AILLEURS`);
    const equipeSeniors = await equipeDeCategorie(resp, club, "seniors_r3");
    const equipeReserve = await equipeDeCategorie(resp, club, "reserve");

    await rejoindre(entrSeniors, await inviter(resp, club, "entraineur", equipeSeniors));
    await rejoindre(entrReserve, await inviter(resp, club, "entraineur", equipeReserve));
    await rejoindre(compteA, await inviter(resp, club, "joueur", null));
    await rejoindre(compteB, await inviter(resp, club, "joueur", null));

    const ficheA = await creerFiche(resp, club, "Joueur A", equipeSeniors, compteA.identifiant);
    const ficheB = await creerFiche(resp, club, "Joueur B", equipeReserve, compteB.identifiant);
    const ficheC = await creerFiche(resp, club, "Joueur C", equipeSeniors, null);

    const { data: evenement, error: erreurEvenement } = await resp.client
      .from("evenements")
      .insert({
        club_id: club,
        equipe_id: equipeSeniors,
        type: "seance",
        date: new Date().toISOString().slice(0, 10),
        lieu: "Stade d'essai",
      })
      .select("id");
    if (erreurEvenement !== null) throw new Error(`séance : ${erreurEvenement.message}`);
    const seance = (evenement ?? [])[0]?.id as string;

    const { data: convocation, error: erreurConvocation } = await resp.client
      .from("convocations")
      .insert({ club_id: club, evenement_id: seance, joueur_id: ficheA })
      .select("id");
    if (erreurConvocation !== null) throw new Error(`convocation : ${erreurConvocation.message}`);

    d = {
      resp,
      entrSeniors,
      entrReserve,
      compteA,
      compteB,
      resp2,
      visiteur: clientNeuf(),
      club,
      club2,
      equipeSeniors,
      equipeReserve,
      ficheA,
      ficheB,
      ficheC,
      seance,
      convocationA: (convocation ?? [])[0]?.id as string,
    };
  });

  // ---- le point central ---------------------------------------------------

  describe("un joueur ne se pointe pas présent lui-même", () => {
    /*
     * Ces trois essais vérifient CE QUI EST ÉCRIT, pas le message d'erreur.
     *
     * Quand une politique refuse en `using`, PostgreSQL ne lève rien : la ligne
     * devient simplement invisible, l'`update` porte sur zéro ligne, et
     * PostgREST répond « pas d'erreur ». Attendre une erreur ici, c'était
     * attendre la mauvaise chose — et ces tests n'avaient jamais tourné, la
     * migration 0005 n'ayant été jouée qu'aujourd'hui.
     *
     * Ce qui compte, et qui est vérifié : la valeur n'a pas bougé. Côté
     * application, le dépôt traite une écriture à zéro ligne comme un refus
     * (décision D60), pour que l'écran ne dise jamais « Enregistré » à tort.
     */
    it("il ne touche pas à `present` en direct", async () => {
      await d.compteA.client
        .from("convocations")
        .update({ present: true })
        .eq("id", d.convocationA);

      const { data } = await d.resp.client
        .from("convocations")
        .select("present")
        .eq("id", d.convocationA);
      expect(data?.[0]?.present).toBeNull();
    });

    it("il ne se met pas non plus un retard, ni une date de pointage", async () => {
      for (const champs of [{ retard_min: 5 }, { pointe_le: new Date().toISOString() }]) {
        await d.compteA.client.from("convocations").update(champs).eq("id", d.convocationA);
      }

      const { data } = await d.resp.client
        .from("convocations")
        .select("retard_min, pointe_le")
        .eq("id", d.convocationA);
      expect(data?.[0]?.retard_min).toBeNull();
      expect(data?.[0]?.pointe_le).toBeNull();
    });

    it("il ne force pas sa réponse en écriture directe", async () => {
      // `reponse`, `motif` et `repondu_le` sont hors des droits d'écriture :
      // le seul chemin est `repondre_a_convocation()`.
      const { error } = await d.compteA.client
        .from("convocations")
        .update({ reponse: "oui" })
        .eq("id", d.convocationA);
      expect(error).not.toBeNull();
    });

    it("mais il répond bien par la fonction prévue", async () => {
      const { error } = await d.compteA.client.rpc("repondre_a_convocation", {
        p_convocation: d.convocationA,
        p_reponse: "non",
        p_motif: "travail_horaires",
      });
      expect(error).toBeNull();

      const { data } = await d.resp.client
        .from("convocations")
        .select("reponse, motif, repondu_le, present")
        .eq("id", d.convocationA);
      expect(data?.[0]?.reponse).toBe("non");
      expect(data?.[0]?.motif).toBe("travail_horaires");
      expect(data?.[0]?.repondu_le).not.toBeNull();
      // Et surtout : répondre n'a pas touché au pointage.
      expect(data?.[0]?.present).toBeNull();
    });

    it("un motif ne survit pas à un « oui »", async () => {
      await d.compteA.client.rpc("repondre_a_convocation", {
        p_convocation: d.convocationA,
        p_reponse: "oui",
        p_motif: "blesse",
      });
      const { data } = await d.resp.client
        .from("convocations")
        .select("reponse, motif")
        .eq("id", d.convocationA);
      expect(data?.[0]?.reponse).toBe("oui");
      expect(data?.[0]?.motif).toBeNull();
    });

    it("il ne répond pas à la convocation de quelqu'un d'autre", async () => {
      const { data: autre } = await d.resp.client
        .from("convocations")
        .insert({ club_id: d.club, evenement_id: d.seance, joueur_id: d.ficheC })
        .select("id");
      const convocationC = (autre ?? [])[0]?.id as string;

      const { error } = await d.compteA.client.rpc("repondre_a_convocation", {
        p_convocation: convocationC,
        p_reponse: "oui",
      });
      expect(error).not.toBeNull();
      expect(error?.message).toContain("CONVOCATION_INCONNUE");

      await d.resp.client.from("convocations").delete().eq("id", convocationC);
    });

    it("une réponse inventée est refusée", async () => {
      const { error } = await d.compteA.client.rpc("repondre_a_convocation", {
        p_convocation: d.convocationA,
        p_reponse: "peut-etre",
      });
      expect(error).not.toBeNull();
    });
  });

  describe("non-régressions des deux failles bloquantes", () => {
    it("un entraîneur ne convoque pas un joueur hors de ses équipes", async () => {
      // Sinon il récupérait le motif d'absence d'un joueur dont il n'a pas la
      // fiche, et dégradait son taux de présence en silence.
      const { error } = await d.entrSeniors.client
        .from("convocations")
        .insert({ club_id: d.club, evenement_id: d.seance, joueur_id: d.ficheB });
      expect(error).not.toBeNull();
    });

    it("mais il convoque bien un joueur de son équipe", async () => {
      const { data, error } = await d.entrSeniors.client
        .from("convocations")
        .insert({ club_id: d.club, evenement_id: d.seance, joueur_id: d.ficheC })
        .select("id");
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      await d.resp.client
        .from("convocations")
        .delete()
        .eq("id", (data ?? [])[0]?.id as string);
    });

    it("un joueur ne réécrit pas sa réponse après le pointage du staff", async () => {
      // Sinon, pointé absent, il se déclarait « blessé » et sa série survivait.
      await d.entrSeniors.client
        .from("convocations")
        .update({ present: false, pointe_le: new Date().toISOString() })
        .eq("id", d.convocationA);

      const { error } = await d.compteA.client.rpc("repondre_a_convocation", {
        p_convocation: d.convocationA,
        p_reponse: "non",
        p_motif: "blesse",
      });
      expect(error).not.toBeNull();
      expect(error?.message).toContain("SEANCE_DEJA_POINTEE");

      // On remet la convocation à zéro pour les tests suivants.
      await d.entrSeniors.client
        .from("convocations")
        .update({ present: null, pointe_le: null })
        .eq("id", d.convocationA);
    });

    it("le staff corrige le motif par `motif_constate`, le joueur non", async () => {
      const { error: parLeStaff } = await d.entrSeniors.client
        .from("convocations")
        .update({ present: false, pointe_le: new Date().toISOString(), motif_constate: "autre" })
        .eq("id", d.convocationA);
      expect(parLeStaff).toBeNull();

      // Même chose : on regarde ce qui est écrit, pas le message.
      await d.compteA.client
        .from("convocations")
        .update({ motif_constate: "blesse" })
        .eq("id", d.convocationA);

      const { data: apres } = await d.entrSeniors.client
        .from("convocations")
        .select("motif_constate")
        .eq("id", d.convocationA);
      expect(apres?.[0]?.motif_constate).toBe("autre");

      await d.entrSeniors.client
        .from("convocations")
        .update({ present: null, pointe_le: null, motif_constate: null })
        .eq("id", d.convocationA);
    });

    it("le staff saisit la réponse d'un joueur sans compte", async () => {
      const { data: creee } = await d.resp.client
        .from("convocations")
        .insert({ club_id: d.club, evenement_id: d.seance, joueur_id: d.ficheC })
        .select("id");
      const convocationC = (creee ?? [])[0]?.id as string;

      const { error } = await d.entrSeniors.client.rpc("saisir_reponse_pour", {
        p_convocation: convocationC,
        p_reponse: "non",
        p_motif: "transport",
      });
      expect(error).toBeNull();

      const { data } = await d.resp.client
        .from("convocations")
        .select("reponse, motif")
        .eq("id", convocationC);
      expect(data?.[0]?.reponse).toBe("non");
      expect(data?.[0]?.motif).toBe("transport");

      await d.resp.client.from("convocations").delete().eq("id", convocationC);
    });

    it("un joueur ne saisit pas la réponse d'un autre par cette fonction", async () => {
      const { data: creee } = await d.resp.client
        .from("convocations")
        .insert({ club_id: d.club, evenement_id: d.seance, joueur_id: d.ficheC })
        .select("id");
      const convocationC = (creee ?? [])[0]?.id as string;

      const { error } = await d.compteA.client.rpc("saisir_reponse_pour", {
        p_convocation: convocationC,
        p_reponse: "oui",
      });
      expect(error).not.toBeNull();

      await d.resp.client.from("convocations").delete().eq("id", convocationC);
    });
  });

  // ---- ce que chacun voit -------------------------------------------------

  describe("ce que chacun voit", () => {
    it("le joueur ne voit QUE sa convocation", async () => {
      const { data: autre } = await d.resp.client
        .from("convocations")
        .insert({ club_id: d.club, evenement_id: d.seance, joueur_id: d.ficheC })
        .select("id");

      const { data } = await d.compteA.client.from("convocations").select("joueur_id");
      expect((data ?? []).map((ligne) => ligne.joueur_id)).toEqual([d.ficheA]);

      await d.resp.client
        .from("convocations")
        .delete()
        .eq("id", (autre ?? [])[0]?.id as string);
    });

    it("le joueur voit la séance de son équipe, et pas celle d'une autre", async () => {
      const { data: ailleurs } = await d.resp.client
        .from("evenements")
        .insert({
          club_id: d.club,
          equipe_id: d.equipeReserve,
          type: "seance",
          date: "2030-01-15",
        })
        .select("id");
      const seanceReserve = (ailleurs ?? [])[0]?.id as string;

      const { data } = await d.compteA.client.from("evenements").select("id");
      const vues = (data ?? []).map((ligne) => ligne.id);
      expect(vues).toContain(d.seance);
      expect(vues).not.toContain(seanceReserve);

      await d.resp.client.from("evenements").delete().eq("id", seanceReserve);
    });

    it("l'entraîneur de la réserve ne voit pas la séance des seniors", async () => {
      const { data } = await d.entrReserve.client
        .from("evenements")
        .select("id")
        .eq("id", d.seance);
      expect(data ?? []).toEqual([]);
    });

    it("l'entraîneur des seniors la voit et la modifie", async () => {
      const { data, error } = await d.entrSeniors.client
        .from("evenements")
        .update({ lieu: "Stade modifié" })
        .eq("id", d.seance)
        .select("lieu");
      expect(error).toBeNull();
      expect(data?.[0]?.lieu).toBe("Stade modifié");
    });

    it("un entraîneur programme un entraînement pour SON équipe (XI-09, D74)", async () => {
      const { data, error } = await d.entrSeniors.client
        .from("evenements")
        .insert({ club_id: d.club, equipe_id: d.equipeSeniors, type: "seance", date: "2030-05-05" })
        .select("id");
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      await d.resp.client.from("evenements").delete().eq("id", (data ?? [])[0]?.id as string);
    });

    it("l'entraîneur de la réserve ne crée ni ne modifie un événement des seniors", async () => {
      const { error: creation } = await d.entrReserve.client.from("evenements").insert({
        club_id: d.club,
        equipe_id: d.equipeSeniors,
        type: "seance",
        date: "2030-06-06",
      });
      expect(creation).not.toBeNull();

      const modification = await d.entrReserve.client
        .from("evenements")
        .update({ lieu: "Pirate" })
        .eq("id", d.seance)
        .select("id");
      expect(modification.error ?? (modification.data ?? []).length === 0).toBeTruthy();
      const { data: relu } = await d.resp.client.from("evenements").select("lieu").eq("id", d.seance);
      expect(relu?.[0]?.lieu).not.toBe("Pirate");
    });

    it("il pointe, lui", async () => {
      const { data, error } = await d.entrSeniors.client
        .from("convocations")
        .update({ present: true, pointe_le: new Date().toISOString() })
        .eq("id", d.convocationA)
        .select("present");
      expect(error).toBeNull();
      expect(data?.[0]?.present).toBe(true);
    });

    it("un joueur ne crée ni séance ni convocation", async () => {
      const { error: seance } = await d.compteA.client.from("evenements").insert({
        club_id: d.club,
        equipe_id: d.equipeSeniors,
        type: "seance",
        date: "2030-02-02",
      });
      expect(seance).not.toBeNull();

      const { error: convocation } = await d.compteA.client.from("convocations").insert({
        club_id: d.club,
        evenement_id: d.seance,
        joueur_id: d.ficheA,
      });
      expect(convocation).not.toBeNull();
    });
  });

  // ---- les vues de calcul -------------------------------------------------

  describe("les vues de calcul ne fuient pas", () => {
    it("un joueur ne lit que ses propres comptes", async () => {
      // Sans `security_invoker`, une vue s'exécute avec les droits de son
      // propriétaire : tout l'effectif de tous les clubs fuirait d'un coup.
      const { data, error } = await d.compteA.client
        .from("v_taux_presence")
        .select("joueur_id");
      expect(error).toBeNull();
      for (const ligne of data ?? []) expect(ligne.joueur_id).toBe(d.ficheA);
    });

    it("et que ses propres séries", async () => {
      const { data } = await d.compteA.client.from("v_series_presence").select("joueur_id");
      for (const ligne of data ?? []) expect(ligne.joueur_id).toBe(d.ficheA);
    });

    it("le responsable, lui, voit tout son club", async () => {
      const { data } = await d.resp.client.from("v_taux_presence").select("joueur_id");
      expect((data ?? []).length).toBeGreaterThan(0);
    });

    it("le responsable de l'autre club ne voit rien du nôtre", async () => {
      const { data } = await d.resp2.client
        .from("v_taux_presence")
        .select("joueur_id")
        .eq("club_id", d.club);
      expect(data ?? []).toEqual([]);
    });

    it("un visiteur non connecté ne lit aucune vue", async () => {
      for (const vue of ["v_taux_presence", "v_series_presence"]) {
        const { data, error } = await d.visiteur.from(vue).select("joueur_id");
        expect(error === null ? (data ?? []) : [], vue).toEqual([]);
      }
    });
  });

  // ---- isolement et visiteur ---------------------------------------------

  describe("isolement entre deux clubs", () => {
    it("le responsable d'ailleurs ne lit rien des trois tables", async () => {
      for (const table of ["evenements", "convocations", "regles_selection"]) {
        const { data } = await d.resp2.client.from(table).select("id").eq("club_id", d.club);
        expect(data ?? [], table).toEqual([]);
      }
    });

    it("et n'y écrit rien", async () => {
      const { error } = await d.resp2.client.from("evenements").insert({
        club_id: d.club,
        equipe_id: d.equipeSeniors,
        type: "seance",
        date: "2030-03-03",
      });
      expect(error).not.toBeNull();
    });

    it("un visiteur non connecté ne lit ni n'écrit rien", async () => {
      for (const table of ["evenements", "convocations", "regles_selection"]) {
        const { data, error } = await d.visiteur.from(table).select("id");
        expect(error === null ? (data ?? []) : [], table).toEqual([]);
      }
      const { error } = await d.visiteur.from("evenements").insert({
        club_id: d.club,
        equipe_id: d.equipeSeniors,
        type: "seance",
        date: "2030-04-04",
      });
      expect(error).not.toBeNull();
    });
  });

  // ---- feuille de match (XI-08) ------------------------------------------

  describe("feuille de match", () => {
    let matchId = "";

    it("le staff crée un match et remplit la feuille", async () => {
      const { data: cree } = await d.resp.client
        .from("evenements")
        .insert({
          club_id: d.club,
          equipe_id: d.equipeSeniors,
          type: "match",
          date: new Date().toISOString().slice(0, 10),
          adversaire: "ESSAI Adversaire",
        })
        .select("id");
      matchId = (cree ?? [])[0]?.id as string;
      expect(matchId).toBeDefined();

      const { data, error } = await d.entrSeniors.client
        .from("feuille_match")
        .insert({
          club_id: d.club,
          evenement_id: matchId,
          joueur_id: d.ficheA,
          titulaire: true,
          minute_entree: 0,
          minute_sortie: 75,
          buts: 1,
        })
        .select("id");
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
    });

    it("refuse une feuille sur une séance", async () => {
      const { error } = await d.resp.client.from("feuille_match").insert({
        club_id: d.club,
        evenement_id: d.seance,
        joueur_id: d.ficheA,
      });
      expect(error).not.toBeNull();
      expect(error?.message).toContain("PAS_UN_MATCH");
    });

    it("refuse des buts à quelqu'un qui n'est jamais entré", async () => {
      const { error } = await d.resp.client.from("feuille_match").insert({
        club_id: d.club,
        evenement_id: matchId,
        joueur_id: d.ficheC,
        buts: 2,
      });
      expect(error).not.toBeNull();
    });

    it("refuse d'inscrire un joueur d'une autre équipe", async () => {
      const { error } = await d.resp.client.from("feuille_match").insert({
        club_id: d.club,
        evenement_id: matchId,
        joueur_id: d.ficheB,
      });
      expect(error).not.toBeNull();
    });

    it("refuse de sortir avant d'être entré", async () => {
      const { error } = await d.resp.client.from("feuille_match").insert({
        club_id: d.club,
        evenement_id: matchId,
        joueur_id: d.ficheC,
        minute_entree: 70,
        minute_sortie: 60,
      });
      expect(error).not.toBeNull();
    });

    it("le joueur lit SA ligne, et ne l'écrit pas", async () => {
      const { data } = await d.compteA.client.from("feuille_match").select("joueur_id");
      for (const ligne of data ?? []) expect(ligne.joueur_id).toBe(d.ficheA);

      const { data: modifiee } = await d.compteA.client
        .from("feuille_match")
        .update({ buts: 9 })
        .eq("joueur_id", d.ficheA)
        .select("id");
      expect(modifiee ?? []).toEqual([]);
    });

    it("l'entraîneur de la réserve ne voit pas cette feuille", async () => {
      const { data } = await d.entrReserve.client
        .from("feuille_match")
        .select("id")
        .eq("evenement_id", matchId);
      expect(data ?? []).toEqual([]);
    });

    it("l'entraîneur de la réserve n'écrit pas sur la feuille des seniors", async () => {
      const insertion = await d.entrReserve.client
        .from("feuille_match")
        .insert({ club_id: d.club, evenement_id: matchId, joueur_id: d.ficheC })
        .select("id");
      expect(insertion.error ?? (insertion.data ?? []).length === 0).toBeTruthy();
    });

    it("le responsable d'un autre club n'y écrit rien", async () => {
      const insertion = await d.resp2.client
        .from("feuille_match")
        .insert({ club_id: d.club, evenement_id: matchId, joueur_id: d.ficheC })
        .select("id");
      expect(insertion.error ?? (insertion.data ?? []).length === 0).toBeTruthy();
      const modification = await d.resp2.client
        .from("feuille_match")
        .update({ buts: 9 })
        .eq("evenement_id", matchId)
        .select("id");
      expect(modification.error ?? (modification.data ?? []).length === 0).toBeTruthy();
    });

    it("le temps de jeu se lit dans la vue, et ne fuit pas", async () => {
      const { data } = await d.resp.client
        .from("v_temps_jeu")
        .select("joueur_id, minutes, buts, matchs_joues")
        .eq("joueur_id", d.ficheA);
      expect(data?.[0]?.minutes).toBe(75);
      expect(data?.[0]?.buts).toBe(1);
      expect(data?.[0]?.matchs_joues).toBe(1);

      const { data: vuDAilleurs } = await d.resp2.client
        .from("v_temps_jeu")
        .select("joueur_id")
        .eq("club_id", d.club);
      expect(vuDAilleurs ?? []).toEqual([]);

      const { data: vuDuVisiteur, error } = await d.visiteur
        .from("v_temps_jeu")
        .select("joueur_id");
      expect(error === null ? (vuDuVisiteur ?? []) : []).toEqual([]);
    });

    it("un match annulé ne compte plus dans le temps de jeu", async () => {
      await d.resp.client
        .from("evenements")
        .update({ annule_le: new Date().toISOString() })
        .eq("id", matchId);

      const { data } = await d.resp.client
        .from("v_temps_jeu")
        .select("minutes")
        .eq("joueur_id", d.ficheA);
      expect(data ?? []).toEqual([]);

      await d.resp.client.from("evenements").update({ annule_le: null }).eq("id", matchId);
    });
  });

  // ---- règles tenues par la base -----------------------------------------

  describe("règles tenues par la base", () => {
    it("refuse un score sur une séance", async () => {
      const { error } = await d.resp.client
        .from("evenements")
        .update({ score_pour: 3 })
        .eq("id", d.seance);
      expect(error).not.toBeNull();
    });

    it("refuse un retard sans présence", async () => {
      const { error } = await d.resp.client
        .from("convocations")
        .update({ present: false, retard_min: 10 })
        .eq("id", d.convocationA);
      expect(error).not.toBeNull();
    });

    it("refuse de convoquer deux fois le même joueur", async () => {
      const { error } = await d.resp.client
        .from("convocations")
        .insert({ club_id: d.club, evenement_id: d.seance, joueur_id: d.ficheA });
      expect(error).not.toBeNull();
    });

    it("refuse de convoquer un joueur d'un autre club", async () => {
      const etranger = await creerCompte("p4-etranger");
      await rejoindre(etranger, await inviter(d.resp2, d.club2, "joueur", null));
      const equipeAilleurs = await equipeDeCategorie(d.resp2, d.club2, "seniors_r3");
      const ficheAilleurs = await creerFiche(
        d.resp2,
        d.club2,
        "Ailleurs",
        equipeAilleurs,
        etranger.identifiant
      );

      const { error } = await d.resp.client
        .from("convocations")
        .insert({ club_id: d.club, evenement_id: d.seance, joueur_id: ficheAilleurs });
      expect(error).not.toBeNull();
    });

    it("refuse un seuil hors des bornes, et deux règles actives", async () => {
      const { error: horsBornes } = await d.resp.client
        .from("regles_selection")
        .insert({ club_id: d.club, equipe_id: d.equipeSeniors, seuil_pct: 150 });
      expect(horsBornes).not.toBeNull();

      const { error: premiere } = await d.resp.client
        .from("regles_selection")
        .insert({ club_id: d.club, equipe_id: d.equipeSeniors, seuil_pct: 70 });
      expect(premiere).toBeNull();

      const { error: seconde } = await d.resp.client
        .from("regles_selection")
        .insert({ club_id: d.club, equipe_id: d.equipeSeniors, seuil_pct: 80 });
      expect(seconde).not.toBeNull();
    });

    it("un joueur lit le seuil mais ne le change pas", async () => {
      const { data: lu } = await d.compteA.client
        .from("regles_selection")
        .select("seuil_pct")
        .eq("equipe_id", d.equipeSeniors);
      expect((lu ?? []).length).toBeGreaterThan(0);

      const { data: modifie } = await d.compteA.client
        .from("regles_selection")
        .update({ seuil_pct: 10 })
        .eq("equipe_id", d.equipeSeniors)
        .select("id");
      expect(modifie ?? []).toEqual([]);
    });
  });
});
