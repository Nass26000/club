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
 * Permissions du Palier 3 : les fiches joueurs.
 *
 * C'est ici que **T03** se vérifie en entier — « un joueur ne peut pas ouvrir
 * les données d'un autre » (PRD §3) — et chaque ligne « fiches joueurs » de la
 * matrice du PRD §2, en positif ET en négatif.
 *
 * Le décor est monté par le test : un club, un responsable, deux entraîneurs
 * d'équipes différentes, deux joueurs avec leur compte, et un second club pour
 * l'isolement.
 */

const TABLES_PRETES = CONFIGURE ? await tableExiste("joueurs") : false;

if (!CONFIGURE) {
  avertirEnAttente(
    "le projet Supabase « dev » n'est pas configuré (voir docs/CREER-LA-BASE-SUPABASE.md)"
  );
} else if (!TABLES_PRETES) {
  avertirEnAttente(
    "la migration 0003_joueurs.sql n'a pas encore été jouée " +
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
  /** Fiche du joueur A, rattachée aux seniors, liée au compte A. */
  ficheA: string;
  /** Fiche du joueur B, rattachée à la réserve, liée au compte B. */
  ficheB: string;
};

const FICHE_TYPE = {
  prenom: "Essai",
  date_naissance: "1998-03-12",
  postes: ["milieu"],
  pied_fort: "droit",
};

/**
 * Crée une fiche, la rattache à une équipe, et la lie au compte du joueur.
 *
 * Le lien vers le compte passe par `rattacher_compte_au_joueur()` : `user_id`
 * n'est pas dans les droits d'écriture de la table, et c'est voulu (D34).
 * Écrire cette colonne en direct serait refusé — et un test qui le ferait
 * échouerait sans que personne ne comprenne pourquoi.
 */
async function creerFiche(
  compte: Compte,
  clubId: string,
  nom: string,
  equipeId: string | null,
  userId: string | null
): Promise<string> {
  const { data, error } = await compte.client
    .from("joueurs")
    .insert({ club_id: clubId, ...FICHE_TYPE, nom, numero: null })
    .select("id");
  if (error !== null) throw new Error(`création de fiche impossible : ${error.message}`);
  const identifiant = (data ?? [])[0]?.id as string | undefined;
  if (identifiant === undefined) throw new Error("fiche créée sans identifiant lisible");

  if (equipeId !== null) {
    const { error: erreurLien } = await compte.client
      .from("joueurs_equipes")
      .insert({ club_id: clubId, joueur_id: identifiant, equipe_id: equipeId });
    if (erreurLien !== null) throw new Error(`rattachement impossible : ${erreurLien.message}`);
  }

  if (userId !== null) {
    const { error: erreurCompte } = await compte.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: identifiant,
      p_compte: userId,
    });
    if (erreurCompte !== null) {
      throw new Error(`liaison au compte impossible : ${erreurCompte.message}`);
    }
  }
  return identifiant;
}

describe.skipIf(!TABLES_PRETES)("permissions des fiches joueurs (RLS)", () => {
  let d: Decor;

  beforeAll(async () => {
    const resp = await creerCompte("p3-resp");
    const entrSeniors = await creerCompte("p3-entr-s");
    const entrReserve = await creerCompte("p3-entr-r");
    const compteA = await creerCompte("p3-joueur-a");
    const compteB = await creerCompte("p3-joueur-b");
    const resp2 = await creerCompte("p3-resp2");

    const club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB JOUEURS`);
    const club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB AUTRE`);

    const equipeSeniors = await equipeDeCategorie(resp, club, "seniors_r3");
    const equipeReserve = await equipeDeCategorie(resp, club, "reserve");

    await rejoindre(entrSeniors, await inviter(resp, club, "entraineur", equipeSeniors));
    await rejoindre(entrReserve, await inviter(resp, club, "entraineur", equipeReserve));
    await rejoindre(compteA, await inviter(resp, club, "joueur", null));
    await rejoindre(compteB, await inviter(resp, club, "joueur", null));

    const ficheA = await creerFiche(resp, club, "Joueur A", equipeSeniors, compteA.identifiant);
    const ficheB = await creerFiche(resp, club, "Joueur B", equipeReserve, compteB.identifiant);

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
    };
  });

  // ---- T03, le cœur du palier -------------------------------------------

  describe("T03 : un joueur ne lit pas les données d'un autre", () => {
    it("le joueur A lit sa propre fiche", async () => {
      const { data, error } = await d.compteA.client
        .from("joueurs")
        .select("id, nom")
        .eq("id", d.ficheA);
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      expect(data?.[0]?.nom).toBe("Joueur A");
    });

    it("le joueur A n'obtient RIEN de la fiche de B, même en la nommant", async () => {
      const { data, error } = await d.compteA.client
        .from("joueurs")
        .select("id, nom, date_naissance")
        .eq("id", d.ficheB);
      expect(error).toBeNull();
      expect(data ?? []).toEqual([]);
    });

    it("en listant toutes les fiches, le joueur A ne voit que la sienne", async () => {
      const { data } = await d.compteA.client.from("joueurs").select("id");
      expect((data ?? []).map((ligne) => ligne.id)).toEqual([d.ficheA]);
    });

    it("il ne passe pas non plus par les rattachements d'équipe", async () => {
      // Le chemin détourné : lire `joueurs_equipes` pour savoir qui joue où.
      // Borné à son club, où B joue aussi : sans borne, la base parcourt les
      // rattachements de tous les clubs d'essai, dépasse ses 8 secondes et rend
      // une erreur, que l'ancien test prenait pour une liste vide.
      const { data, error } = await d.compteA.client
        .from("joueurs_equipes")
        .select("joueur_id, equipe_id")
        .eq("club_id", d.club);
      expect(error).toBeNull();
      expect((data ?? []).map((ligne) => ligne.joueur_id)).toEqual([d.ficheA]);
    });

    it("il ne modifie pas la fiche de B", async () => {
      const { data } = await d.compteA.client
        .from("joueurs")
        .update({ nom: "Nom volé" })
        .eq("id", d.ficheB)
        .select("id");
      expect(data ?? []).toEqual([]);

      const { data: vuDuStaff } = await d.resp.client
        .from("joueurs")
        .select("nom")
        .eq("id", d.ficheB);
      expect(vuDuStaff?.[0]?.nom).toBe("Joueur B");
    });

    it("il ne modifie PAS NON PLUS sa propre fiche : la matrice dit « Non »", async () => {
      const { data } = await d.compteA.client
        .from("joueurs")
        .update({ numero: 99 })
        .eq("id", d.ficheA)
        .select("id");
      expect(data ?? []).toEqual([]);

      const { data: vuDuStaff } = await d.resp.client
        .from("joueurs")
        .select("numero")
        .eq("id", d.ficheA);
      expect(vuDuStaff?.[0]?.numero).toBeNull();
    });

    it("il ne crée ni ne supprime aucune fiche", async () => {
      const { error } = await d.compteA.client
        .from("joueurs")
        .insert({ club_id: d.club, ...FICHE_TYPE, nom: "Inventé" });
      expect(error).not.toBeNull();

      await d.compteA.client.from("joueurs").delete().eq("id", d.ficheA);
      const { data } = await d.resp.client.from("joueurs").select("id").eq("id", d.ficheA);
      expect(data).toHaveLength(1);
    });

    it("il ne se rattache pas lui-même à une autre équipe", async () => {
      const { error } = await d.compteA.client
        .from("joueurs_equipes")
        .insert({ club_id: d.club, joueur_id: d.ficheA, equipe_id: d.equipeReserve });
      expect(error).not.toBeNull();
    });
  });

  // ---- responsable -------------------------------------------------------

  describe("le responsable", () => {
    it("voit toutes les fiches de son club", async () => {
      const { data, error } = await d.resp.client
        .from("joueurs")
        .select("id")
        .eq("club_id", d.club);
      expect(error).toBeNull();
      const identifiants = (data ?? []).map((ligne) => ligne.id);
      expect(identifiants).toContain(d.ficheA);
      expect(identifiants).toContain(d.ficheB);
    });

    it("modifie n'importe quelle fiche de son club", async () => {
      const { data, error } = await d.resp.client
        .from("joueurs")
        .update({ numero: 10 })
        .eq("id", d.ficheB)
        .select("numero");
      expect(error).toBeNull();
      expect(data?.[0]?.numero).toBe(10);

      await d.resp.client.from("joueurs").update({ numero: null }).eq("id", d.ficheB);
    });

    it("ne rattache pas un joueur à une équipe d'un autre club", async () => {
      const equipeAilleurs = await equipeDeCategorie(d.resp2, d.club2, "seniors_r3");
      const { error } = await d.resp.client
        .from("joueurs_equipes")
        .insert({ club_id: d.club, joueur_id: d.ficheA, equipe_id: equipeAilleurs });
      expect(error).not.toBeNull();
    });

    it("ne supprime pas une équipe encore rattachée à un joueur", async () => {
      // `restrict` : sinon le joueur serait détaché en silence.
      const { error } = await d.resp.client
        .from("equipes")
        .delete()
        .eq("id", d.equipeSeniors);
      expect(error).not.toBeNull();
    });

    it("ne lie pas une fiche au compte de quelqu'un qui n'est pas du club", async () => {
      // Même principe que D26 : on ne rattache personne sans son geste.
      const etranger = await creerCompte("p3-etranger");
      const fiche = await creerFiche(d.resp, d.club, "Lié de force", d.equipeSeniors, null);

      const { error } = await d.resp.client.rpc("rattacher_compte_au_joueur", {
        p_joueur: fiche,
        p_compte: etranger.identifiant,
      });
      expect(error).not.toBeNull();
      expect(error?.message).toContain("COMPTE_PAS_MEMBRE_DU_CLUB");

      await d.resp.client.from("joueurs").delete().eq("id", fiche);
    });

    it("n'écrit pas user_id en direct : la colonne n'est pas dans ses droits", async () => {
      // C'est la fermeture de D34 : sans elle, n'importe quel membre du staff
      // s'inscrivait comme titulaire d'une fiche et la lisait à vie.
      const { error } = await d.resp.client
        .from("joueurs")
        .update({ user_id: d.resp.identifiant })
        .eq("id", d.ficheB);
      expect(error).not.toBeNull();
    });

    it("ne remplace pas le titulaire d'une fiche déjà liée", async () => {
      const { error } = await d.resp.client.rpc("rattacher_compte_au_joueur", {
        p_joueur: d.ficheA,
        p_compte: d.compteB.identifiant,
      });
      expect(error).not.toBeNull();
      expect(error?.message).toContain("FICHE_DEJA_RATTACHEE");
    });

    it("détache un compte, puis le rattache", async () => {
      const { error: erreurDetache } = await d.resp.client.rpc("rattacher_compte_au_joueur", {
        p_joueur: d.ficheB,
        p_compte: null,
      });
      expect(erreurDetache).toBeNull();

      const { data: detachee } = await d.resp.client
        .from("joueurs")
        .select("user_id")
        .eq("id", d.ficheB);
      expect(detachee?.[0]?.user_id).toBeNull();

      const { error: erreurRattache } = await d.resp.client.rpc("rattacher_compte_au_joueur", {
        p_joueur: d.ficheB,
        p_compte: d.compteB.identifiant,
      });
      expect(erreurRattache).toBeNull();
    });
  });

  // ---- entraîneurs : chacun ses équipes ----------------------------------

  describe("l'entraîneur ne voit que ses équipes (D29)", () => {
    it("l'entraîneur des seniors lit la fiche de son joueur", async () => {
      const { data, error } = await d.entrSeniors.client
        .from("joueurs")
        .select("id, nom")
        .eq("id", d.ficheA);
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
    });

    it("il ne lit PAS la fiche du joueur de la réserve", async () => {
      const { data } = await d.entrSeniors.client
        .from("joueurs")
        .select("id")
        .eq("id", d.ficheB);
      expect(data ?? []).toEqual([]);
    });

    it("il ne la modifie pas davantage", async () => {
      const { data } = await d.entrSeniors.client
        .from("joueurs")
        .update({ nom: "Pris" })
        .eq("id", d.ficheB)
        .select("id");
      expect(data ?? []).toEqual([]);
    });

    it("il modifie bien la fiche de SON joueur", async () => {
      const { data, error } = await d.entrSeniors.client
        .from("joueurs")
        .update({ pied_fort: "gauche" })
        .eq("id", d.ficheA)
        .select("pied_fort");
      expect(error).toBeNull();
      expect(data?.[0]?.pied_fort).toBe("gauche");

      await d.entrSeniors.client
        .from("joueurs")
        .update({ pied_fort: "droit" })
        .eq("id", d.ficheA);
    });

    it("et l'entraîneur de la réserve voit l'inverse", async () => {
      const { data: sienne } = await d.entrReserve.client
        .from("joueurs")
        .select("id")
        .eq("id", d.ficheB);
      expect(sienne).toHaveLength(1);

      const { data: pasSienne } = await d.entrReserve.client
        .from("joueurs")
        .select("id")
        .eq("id", d.ficheA);
      expect(pasSienne ?? []).toEqual([]);
    });

    it("il ne supprime aucune fiche : c'est réservé au responsable", async () => {
      await d.entrSeniors.client.from("joueurs").delete().eq("id", d.ficheA);
      const { data } = await d.resp.client.from("joueurs").select("id").eq("id", d.ficheA);
      expect(data).toHaveLength(1);
    });
  });

  // ---- creer_joueur : le seul chemin d'un entraîneur ---------------------

  describe("création par un entraîneur (creer_joueur)", () => {
    it("crée une fiche dans SON équipe, et il la voit aussitôt", async () => {
      // Sans cette fonction, l'entraîneur fabriquait des fiches orphelines :
      // écrites en base, invisibles pour lui, impossibles à nettoyer (D35).
      const { data, error } = await d.entrSeniors.client.rpc("creer_joueur", {
        p_club: d.club,
        p_prenom: "Créé",
        p_nom: "Par entraîneur",
        p_date_naissance: "2001-04-04",
        p_postes: ["attaquant"],
        p_pied_fort: "droit",
        p_numero: 19,
        p_equipe: d.equipeSeniors,
      });
      expect(error).toBeNull();
      expect(typeof data).toBe("string");

      const { data: lue } = await d.entrSeniors.client
        .from("joueurs")
        .select("id, nom")
        .eq("id", data as string);
      expect(lue).toHaveLength(1);

      const { data: rattachee } = await d.entrSeniors.client
        .from("joueurs_equipes")
        .select("equipe_id")
        .eq("joueur_id", data as string);
      expect(rattachee?.[0]?.equipe_id).toBe(d.equipeSeniors);

      await d.resp.client.from("joueurs").delete().eq("id", data as string);
    });

    it("refuse de créer dans l'équipe d'un autre entraîneur", async () => {
      const { error } = await d.entrSeniors.client.rpc("creer_joueur", {
        p_club: d.club,
        p_prenom: "Hors",
        p_nom: "Equipe",
        p_date_naissance: "2001-04-04",
        p_postes: ["attaquant"],
        p_pied_fort: "droit",
        p_equipe: d.equipeReserve,
      });
      expect(error).not.toBeNull();
      expect(error?.message).toContain("EQUIPE_HORS_DE_VOS_EQUIPES");
    });

    it("refuse de créer sans équipe : la fiche serait orpheline", async () => {
      const { error } = await d.entrSeniors.client.rpc("creer_joueur", {
        p_club: d.club,
        p_prenom: "Sans",
        p_nom: "Equipe",
        p_date_naissance: "2001-04-04",
        p_postes: ["attaquant"],
        p_pied_fort: "droit",
      });
      expect(error).not.toBeNull();
    });

    it("refuse à quelqu'un qui n'est ni responsable ni entraîneur", async () => {
      const { error } = await d.compteA.client.rpc("creer_joueur", {
        p_club: d.club,
        p_prenom: "Par",
        p_nom: "Joueur",
        p_date_naissance: "2001-04-04",
        p_postes: ["attaquant"],
        p_pied_fort: "droit",
      });
      expect(error).not.toBeNull();
    });

    it("refuse une date de naissance de plus de cent ans", async () => {
      const { error } = await d.resp.client.rpc("creer_joueur", {
        p_club: d.club,
        p_prenom: "Vieux",
        p_nom: "Monsieur",
        p_date_naissance: "1905-01-01",
        p_postes: ["gardien"],
        p_pied_fort: "droit",
      });
      expect(error).not.toBeNull();
      expect(error?.message).toContain("TROP_ANCIENNE");
    });
  });

  // ---- consentement au partage (D36) -------------------------------------

  describe("consentement au partage de la carte", () => {
    it("le joueur le donne et le retire lui-même", async () => {
      const { error } = await d.compteA.client.rpc("enregistrer_consentement", {
        p_joueur: d.ficheA,
        p_partage: true,
      });
      expect(error).toBeNull();

      const { data: donne } = await d.resp.client
        .from("joueurs")
        .select("consentement_partage_le")
        .eq("id", d.ficheA);
      expect(donne?.[0]?.consentement_partage_le).not.toBeNull();

      await d.compteA.client.rpc("enregistrer_consentement", {
        p_joueur: d.ficheA,
        p_partage: false,
      });
      const { data: retire } = await d.resp.client
        .from("joueurs")
        .select("consentement_partage_le")
        .eq("id", d.ficheA);
      expect(retire?.[0]?.consentement_partage_le).toBeNull();
    });

    it("le club ne consent pas à sa place", async () => {
      // La colonne n'est pas dans les droits d'écriture du staff.
      const { error } = await d.resp.client
        .from("joueurs")
        .update({ consentement_partage_le: new Date().toISOString() })
        .eq("id", d.ficheA);
      expect(error).not.toBeNull();
    });

    it("un autre joueur ne consent pas non plus à sa place", async () => {
      await d.compteB.client.rpc("enregistrer_consentement", {
        p_joueur: d.ficheA,
        p_partage: true,
      });
      const { data } = await d.resp.client
        .from("joueurs")
        .select("consentement_partage_le")
        .eq("id", d.ficheA);
      expect(data?.[0]?.consentement_partage_le).toBeNull();
    });
  });

  // ---- isolement entre clubs ---------------------------------------------

  describe("isolement entre deux clubs", () => {
    it("le responsable du club 2 ne voit aucune fiche du club 1", async () => {
      const { data } = await d.resp2.client.from("joueurs").select("id").eq("club_id", d.club);
      expect(data ?? []).toEqual([]);

      const { data: liens } = await d.resp2.client
        .from("joueurs_equipes")
        .select("id")
        .eq("club_id", d.club);
      expect(liens ?? []).toEqual([]);
    });

    it("il n'écrit aucune fiche dans le club 1", async () => {
      const { error } = await d.resp2.client
        .from("joueurs")
        .insert({ club_id: d.club, ...FICHE_TYPE, nom: "Intrusion" });
      expect(error).not.toBeNull();
    });
  });

  // ---- visiteur non connecté ---------------------------------------------

  describe("un visiteur non connecté", () => {
    it("ne lit rien et n'écrit rien", async () => {
      for (const table of ["joueurs", "joueurs_equipes"]) {
        const { data, error } = await d.visiteur.from(table).select("id");
        expect(error === null ? (data ?? []) : [], table).toEqual([]);
      }

      const { error: insertion } = await d.visiteur
        .from("joueurs")
        .insert({ club_id: d.club, ...FICHE_TYPE, nom: "Visiteur" });
      expect(insertion).not.toBeNull();
    });
  });

  // ---- contraintes tenues par la base ------------------------------------

  describe("règles tenues par la base", () => {
    it("refuse une fiche sans aucun poste", async () => {
      // Le piège : `array_length('{}', 1)` rend NULL, et un check NULL passe.
      const { error } = await d.resp.client
        .from("joueurs")
        .insert({ club_id: d.club, ...FICHE_TYPE, nom: "Sans poste", postes: [] });
      expect(error).not.toBeNull();
    });

    it("refuse un poste inventé", async () => {
      const { error } = await d.resp.client
        .from("joueurs")
        .insert({ club_id: d.club, ...FICHE_TYPE, nom: "Libero", postes: ["libero"] });
      expect(error).not.toBeNull();
    });

    it("refuse un numéro hors de 1 à 99", async () => {
      const { error } = await d.resp.client
        .from("joueurs")
        .insert({ club_id: d.club, ...FICHE_TYPE, nom: "Numéro", numero: 150 });
      expect(error).not.toBeNull();
    });

    it("refuse une date de naissance dans le futur", async () => {
      const demain = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      const { error } = await d.resp.client
        .from("joueurs")
        .insert({ club_id: d.club, ...FICHE_TYPE, nom: "Futur", date_naissance: demain });
      expect(error).not.toBeNull();
      expect(error?.message).toContain("DATE_DE_NAISSANCE_DANS_LE_FUTUR");
    });

    it("refuse de rattacher deux fois le même joueur à la même équipe", async () => {
      const { error } = await d.resp.client
        .from("joueurs_equipes")
        .insert({ club_id: d.club, joueur_id: d.ficheA, equipe_id: d.equipeSeniors });
      expect(error).not.toBeNull();
    });

    it("accepte un joueur dans DEUX équipes", async () => {
      const { data, error } = await d.resp.client
        .from("joueurs_equipes")
        .insert({ club_id: d.club, joueur_id: d.ficheA, equipe_id: d.equipeReserve })
        .select("id");
      expect(error).toBeNull();
      expect(data).toHaveLength(1);

      await d.resp.client
        .from("joueurs_equipes")
        .delete()
        .eq("id", (data?.[0]?.id as string | undefined) ?? "");
    });

    it("refuse deux fiches pour le même compte dans le même club", async () => {
      const seconde = await creerFiche(d.resp, d.club, "Doublon", d.equipeSeniors, null);
      const { error } = await d.resp.client.rpc("rattacher_compte_au_joueur", {
        p_joueur: seconde,
        p_compte: d.compteA.identifiant,
      });
      expect(error).not.toBeNull();
      expect(error?.message).toContain("joueur_un_compte_par_club");

      await d.resp.client.from("joueurs").delete().eq("id", seconde);
    });
  });

  // ---- journal des accès (PRD §3, transverse) -----------------------------

  describe("journal des accès aux fiches", () => {
    it("garde la trace d'une consultation par quelqu'un d'autre", async () => {
      const { error } = await d.entrSeniors.client.rpc("journaliser_acces", {
        p_table: "joueurs",
        p_ligne: d.ficheA,
      });
      expect(error).toBeNull();

      const { data } = await d.resp.client
        .from("audit_log")
        .select("user_id, action, table_cible, ligne_id")
        .eq("ligne_id", d.ficheA)
        .eq("action", "acces");

      expect((data ?? []).length).toBeGreaterThan(0);
      expect((data ?? []).map((ligne) => ligne.user_id)).toContain(
        d.entrSeniors.identifiant
      );
    });

    it("ne garde rien quand le joueur lit sa PROPRE fiche", async () => {
      const { data: avant } = await d.resp.client
        .from("audit_log")
        .select("id")
        .eq("ligne_id", d.ficheA)
        .eq("action", "acces");

      await d.compteA.client.rpc("journaliser_acces", {
        p_table: "joueurs",
        p_ligne: d.ficheA,
      });

      const { data: apres } = await d.resp.client
        .from("audit_log")
        .select("id")
        .eq("ligne_id", d.ficheA)
        .eq("action", "acces");

      expect((apres ?? []).length).toBe((avant ?? []).length);
    });

    it("n'écrit rien pour quelqu'un qui n'a pas le droit de voir la fiche", async () => {
      // Sinon la fonction deviendrait un moyen d'écrire dans le journal, et de
      // savoir qu'une fiche existe.
      const { data: avant } = await d.resp.client
        .from("audit_log")
        .select("id")
        .eq("ligne_id", d.ficheB)
        .eq("action", "acces");

      await d.entrSeniors.client.rpc("journaliser_acces", {
        p_table: "joueurs",
        p_ligne: d.ficheB,
      });
      await d.resp2.client.rpc("journaliser_acces", {
        p_table: "joueurs",
        p_ligne: d.ficheB,
      });

      const { data: apres } = await d.resp.client
        .from("audit_log")
        .select("id")
        .eq("ligne_id", d.ficheB)
        .eq("action", "acces");

      expect((apres ?? []).length).toBe((avant ?? []).length);
    });

    it("ne réécrit pas la même consultation deux fois de suite", async () => {
      await d.entrSeniors.client.rpc("journaliser_acces", {
        p_table: "joueurs",
        p_ligne: d.ficheA,
      });
      const { data: avant } = await d.resp.client
        .from("audit_log")
        .select("id")
        .eq("ligne_id", d.ficheA)
        .eq("action", "acces");

      await d.entrSeniors.client.rpc("journaliser_acces", {
        p_table: "joueurs",
        p_ligne: d.ficheA,
      });

      const { data: apres } = await d.resp.client
        .from("audit_log")
        .select("id")
        .eq("ligne_id", d.ficheA)
        .eq("action", "acces");

      expect((apres ?? []).length).toBe((avant ?? []).length);
    });

    it("refuse une table inventée", async () => {
      const { data: avant } = await d.resp.client
        .from("audit_log")
        .select("id")
        .eq("club_id", d.club);

      await d.entrSeniors.client.rpc("journaliser_acces", {
        p_table: "clubs",
        p_ligne: d.club,
      });

      const { data: apres } = await d.resp.client
        .from("audit_log")
        .select("id")
        .eq("club_id", d.club);

      expect((apres ?? []).length).toBe((avant ?? []).length);
    });

    it("le joueur ne lit pas le journal de sa propre fiche", async () => {
      const { data } = await d.compteA.client
        .from("audit_log")
        .select("id")
        .eq("ligne_id", d.ficheA);
      expect(data ?? []).toEqual([]);
    });
  });
});
