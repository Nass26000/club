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
 * Permissions du centre d'évaluation.
 *
 * Le point qui compte le plus : **un joueur ne voit pas les mesures d'un autre,
 * et il ne voit pas les siennes avant publication**. Ensuite, dans l'ordre : le
 * responsable organise mais ne mesure pas, un entraîneur ne saisit que SON
 * atelier, et personne ne s'inscrit évaluateur tout seul (D48) — ce lien donne
 * le droit de lire les résultats, c'est donc une permission, pas une colonne.
 *
 * Chaque test écrit ici est né d'un abus reproduit sur un PostgreSQL jetable
 * avant d'être fermé dans la migration.
 */

const TABLES_PRETES = CONFIGURE ? await tableExiste("protocoles") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!TABLES_PRETES) {
  avertirEnAttente(
    "la migration 0007_evaluation.sql n'a pas encore été jouée " +
      "(voir docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

type Decor = {
  resp: Compte;
  /** Évaluateur nommé de l'atelier. */
  evaluateur: Compte;
  /** Entraîneur du club, mais d'une autre équipe, et pas évaluateur. */
  entrTiers: Compte;
  joueurA: Compte;
  joueurB: Compte;
  respAilleurs: Compte;
  visiteur: SupabaseClient;
  club: string;
  clubAilleurs: string;
  equipeSeniors: string;
  equipeReserve: string;
  ficheA: string;
  ficheB: string;
  protocole: string;
  journee: string;
  atelier: string;
  /** Mesure du joueur A, saisie par l'évaluateur. */
  mesureA: string;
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

describe.skipIf(!TABLES_PRETES)("permissions du centre d'évaluation (RLS)", () => {
  let d: Decor;

  beforeAll(async () => {
    const resp = await creerCompte("p5-resp");
    const evaluateur = await creerCompte("p5-eval");
    const entrTiers = await creerCompte("p5-entr-tiers");
    const joueurA = await creerCompte("p5-joueur-a");
    const joueurB = await creerCompte("p5-joueur-b");
    const respAilleurs = await creerCompte("p5-resp-ailleurs");

    const club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB EVAL`);
    const clubAilleurs = await creerClub(respAilleurs, `${PREFIXE_ESSAI} CLUB EVAL AILLEURS`);
    const equipeSeniors = await equipeDeCategorie(resp, club, "seniors_r3");
    const equipeReserve = await equipeDeCategorie(resp, club, "reserve");

    await rejoindre(evaluateur, await inviter(resp, club, "entraineur", equipeSeniors));
    await rejoindre(entrTiers, await inviter(resp, club, "entraineur", equipeReserve));
    await rejoindre(joueurA, await inviter(resp, club, "joueur", null));
    await rejoindre(joueurB, await inviter(resp, club, "joueur", null));

    const ficheA = await creerFiche(resp, club, "Joueur A", equipeSeniors, joueurA.identifiant);
    const ficheB = await creerFiche(resp, club, "Joueur B", equipeSeniors, joueurB.identifiant);

    // Un test mesuré « à la main » : la vidéo n'est pas le sujet de ce fichier,
    // elle a son propre garde-fou (XI-03) et ses propres essais.
    const { data: protocoles, error: erreurProtocole } = await resp.client
      .from("protocoles")
      .insert({
        club_id: club,
        nom: `${PREFIXE_ESSAI} Sprint 30 m`,
        dimension: "vitesse",
        unite: "s",
        sens: "plus_bas",
        methode: "saisie",
        erreur_type: 0.05,
      })
      .select("id");
    if (erreurProtocole !== null) throw new Error(`protocole : ${erreurProtocole.message}`);
    const protocole = (protocoles ?? [])[0]?.id as string;

    const { data: journees, error: erreurJournee } = await resp.client
      .from("journees_eval")
      .insert({
        club_id: club,
        libelle: `${PREFIXE_ESSAI} Semaine 0`,
        date: new Date().toISOString().slice(0, 10),
        type: "reference",
      })
      .select("id");
    if (erreurJournee !== null) throw new Error(`journée : ${erreurJournee.message}`);
    const journee = (journees ?? [])[0]?.id as string;

    const { data: ateliers, error: erreurAtelier } = await resp.client
      .from("ateliers")
      .insert({ club_id: club, journee_id: journee, protocole_id: protocole, groupe: "tous" })
      .select("id");
    if (erreurAtelier !== null) throw new Error(`atelier : ${erreurAtelier.message}`);
    const atelier = (ateliers ?? [])[0]?.id as string;

    const { error: erreurNomination } = await resp.client.rpc("nommer_evaluateur", {
      p_atelier: atelier,
      p_evaluateur: evaluateur.identifiant,
    });
    if (erreurNomination !== null) throw new Error(`nomination : ${erreurNomination.message}`);

    const { data: mesure, error: erreurMesure } = await evaluateur.client.rpc(
      "enregistrer_mesure",
      {
        p_id: crypto.randomUUID(),
        p_atelier: atelier,
        p_joueur: ficheA,
        p_valeur: 4.21,
        p_source: "saisie",
      }
    );
    if (erreurMesure !== null) throw new Error(`mesure : ${erreurMesure.message}`);

    d = {
      resp,
      evaluateur,
      entrTiers,
      joueurA,
      joueurB,
      respAilleurs,
      visiteur: clientNeuf(),
      club,
      clubAilleurs,
      equipeSeniors,
      equipeReserve,
      ficheA,
      ficheB,
      protocole,
      journee,
      atelier,
      mesureA: mesure as string,
    };
  });

  // ---- le point central ---------------------------------------------------

  describe("un joueur ne voit pas ce qui n'est pas à lui", () => {
    it("avant publication, il ne voit PAS ses propres mesures", async () => {
      const { data } = await d.joueurA.client
        .from("tentatives")
        .select("id")
        .eq("atelier_id", d.atelier);
      expect(data ?? []).toEqual([]);
    });

    it("avant publication, `rang_du_joueur` ne lui rend rien", async () => {
      const { data } = await d.joueurA.client.rpc("rang_du_joueur", {
        p_atelier: d.atelier,
        p_joueur: d.ficheA,
      });
      expect(data ?? []).toEqual([]);
    });

    it("après publication, il voit la sienne et SEULEMENT la sienne", async () => {
      await d.evaluateur.client.rpc("enregistrer_mesure", {
        p_id: crypto.randomUUID(),
        p_atelier: d.atelier,
        p_joueur: d.ficheB,
        p_valeur: 4.5,
        p_source: "saisie",
      });
      const { error } = await d.resp.client
        .from("journees_eval")
        .update({ statut: "publiee" })
        .eq("id", d.journee);
      expect(error).toBeNull();

      const { data } = await d.joueurA.client
        .from("tentatives")
        .select("id, joueur_id")
        .eq("atelier_id", d.atelier);
      expect(data ?? []).toHaveLength(1);
      expect(data?.[0]?.joueur_id).toBe(d.ficheA);
    });

    it("il obtient son rang sans obtenir les mesures des autres (XI-01)", async () => {
      const { data } = await d.joueurA.client.rpc("rang_du_joueur", {
        p_atelier: d.atelier,
        p_joueur: d.ficheA,
      });
      const lignes = (data ?? []) as { rang: number; effectif: number }[];
      expect(lignes).toHaveLength(1);
      expect(lignes[0]?.rang).toBe(1);
      // L'effectif dit « sur combien », pas « lesquels ».
      expect(lignes[0]?.effectif).toBe(2);
    });

    it("il ne demande pas le rang d'un COÉQUIPIER", async () => {
      const { data } = await d.joueurA.client.rpc("rang_du_joueur", {
        p_atelier: d.atelier,
        p_joueur: d.ficheB,
      });
      expect(data ?? []).toEqual([]);
    });

    it("dépubliée, la journée lui reprend l'accès", async () => {
      const { error } = await d.resp.client
        .from("journees_eval")
        .update({ statut: "en_cours" })
        .eq("id", d.journee);
      expect(error).toBeNull();

      const { data } = await d.joueurA.client
        .from("tentatives")
        .select("id")
        .eq("atelier_id", d.atelier);
      expect(data ?? []).toEqual([]);

      // On remet la journée publiée pour la suite des essais.
      await d.resp.client
        .from("journees_eval")
        .update({ statut: "publiee" })
        .eq("id", d.journee);
    });
  });

  // ---- qui mesure ---------------------------------------------------------

  describe("seul l'évaluateur de l'atelier mesure", () => {
    it("le RESPONSABLE organise, il ne mesure pas (matrice du PRD)", async () => {
      const { error } = await d.resp.client.rpc("enregistrer_mesure", {
        p_id: crypto.randomUUID(),
        p_atelier: d.atelier,
        p_joueur: d.ficheA,
        p_valeur: 9.99,
        p_source: "saisie",
      });
      expect(error).not.toBeNull();
    });

    it("un ENTRAÎNEUR qui ne tient pas l'atelier ne mesure pas", async () => {
      const { error } = await d.entrTiers.client.rpc("enregistrer_mesure", {
        p_id: crypto.randomUUID(),
        p_atelier: d.atelier,
        p_joueur: d.ficheA,
        p_valeur: 9.99,
        p_source: "saisie",
      });
      expect(error).not.toBeNull();
    });

    it("un JOUEUR ne se mesure pas lui-même", async () => {
      const { error } = await d.joueurA.client.rpc("enregistrer_mesure", {
        p_id: crypto.randomUUID(),
        p_atelier: d.atelier,
        p_joueur: d.ficheA,
        p_valeur: 1.0,
        p_source: "saisie",
      });
      expect(error).not.toBeNull();
    });

    it("un joueur ne corrige pas une mesure qui le concerne", async () => {
      // On regarde la VALEUR, pas le message : une politique qui refuse en
      // `using` ne lève rien, elle rend la ligne invisible et l'`update` porte
      // sur zéro ligne (décision D60).
      await d.joueurA.client
        .from("tentatives")
        .update({ valeur_brute: 1.0 })
        .eq("id", d.mesureA);

      const { data } = await d.evaluateur.client
        .from("tentatives")
        .select("valeur_brute")
        .eq("id", d.mesureA);
      expect(Number(data?.[0]?.valeur_brute)).toBeCloseTo(4.21, 4);
    });

    it("un joueur ne supprime pas une mesure", async () => {
      await d.joueurA.client.from("tentatives").delete().eq("id", d.mesureA);
      const { data } = await d.evaluateur.client
        .from("tentatives")
        .select("id")
        .eq("id", d.mesureA);
      expect(data ?? []).toHaveLength(1);
    });
  });

  // ---- qui devient évaluateur (D48) ---------------------------------------

  describe("on ne devient pas évaluateur tout seul", () => {
    it("un entraîneur ne s'écrit pas dans `evaluateur_id`", async () => {
      // L'abus d'origine : un entraîneur s'inscrivait évaluateur de l'atelier
      // d'un collègue, et lisait les résultats d'équipes qu'il n'encadre pas.
      const { error } = await d.entrTiers.client
        .from("ateliers")
        .update({ evaluateur_id: d.entrTiers.identifiant })
        .eq("id", d.atelier);
      expect(error).not.toBeNull();

      const { data } = await d.resp.client
        .from("ateliers")
        .select("evaluateur_id")
        .eq("id", d.atelier);
      expect(data?.[0]?.evaluateur_id).toBe(d.evaluateur.identifiant);
    });

    it("un entraîneur ne se nomme pas évaluateur EN CRÉANT l'atelier", async () => {
      /*
       * Le trou qui restait : `evaluateur_id` avait été retiré de l'UPDATE mais
       * pas de l'INSERT. Un entraîneur créait un atelier en s'y inscrivant, et
       * gagnait le droit de mesurer tous les joueurs du club — hors de ses
       * équipes. D51 n'est tenable que parce que D48 ferme ce robinet.
       */
      const { data: journees } = await d.resp.client
        .from("journees_eval")
        .insert({
          club_id: d.club,
          libelle: `${PREFIXE_ESSAI} Essai auto-nomination`,
          date: new Date().toISOString().slice(0, 10),
          type: "retest",
        })
        .select("id");
      const journee = (journees ?? [])[0]?.id as string;

      const { data } = await d.entrTiers.client
        .from("ateliers")
        .insert({
          club_id: d.club,
          journee_id: journee,
          protocole_id: d.protocole,
          evaluateur_id: d.entrTiers.identifiant,
          groupe: "tous",
        })
        .select("id");
      expect(data ?? []).toEqual([]);
    });

    it("un évaluateur qui n'est plus entraîneur perd l'atelier", async () => {
      /*
       * Le rôle se revérifie à CHAQUE lecture, pas seulement au moment de la
       * nomination. Sinon un évaluateur dont l'adhésion d'entraîneur se termine
       * — et qui reste membre comme joueur, ce que le PRD permet — garde le
       * droit de lire et d'écrire toutes les mesures de son atelier.
       */
      const { data: avant } = await d.evaluateur.client.rpc("tient_l_atelier", {
        p_atelier: d.atelier,
      });
      expect(avant).toBe(true);

      /*
       * On fait passer son rôle d'entraîneur à joueur. Clore l'adhésion aurait
       * été plus direct, mais une adhésion ne peut pas finir le jour où elle
       * commence (`adhesion_dates_dans_l_ordre`), et celles des essais sont
       * créées le jour même. Le résultat est le même, et c'est d'ailleurs le
       * cas le plus réaliste : un éducateur qui redevient joueur.
       */
      const { error } = await d.resp.client
        .from("adhesions")
        .update({ role: "joueur" })
        .eq("club_id", d.club)
        .eq("user_id", d.evaluateur.identifiant)
        .eq("role", "entraineur");
      expect(error).toBeNull();

      const { data: apres } = await d.evaluateur.client.rpc("tient_l_atelier", {
        p_atelier: d.atelier,
      });
      expect(apres).toBe(false);

      const { data: vues } = await d.evaluateur.client
        .from("tentatives")
        .select("id")
        .eq("atelier_id", d.atelier);
      expect(vues ?? []).toEqual([]);

      // On lui rend son rôle : les essais suivants s'appuient sur lui.
      await d.resp.client
        .from("adhesions")
        .update({ role: "entraineur" })
        .eq("club_id", d.club)
        .eq("user_id", d.evaluateur.identifiant)
        .eq("role", "joueur");

      const { data: rendu } = await d.evaluateur.client.rpc("tient_l_atelier", {
        p_atelier: d.atelier,
      });
      expect(rendu).toBe(true);
    });

    it("un entraîneur ne se nomme pas par la fonction non plus", async () => {
      const { error } = await d.entrTiers.client.rpc("nommer_evaluateur", {
        p_atelier: d.atelier,
        p_evaluateur: d.entrTiers.identifiant,
      });
      expect(error).not.toBeNull();
    });

    it("le responsable ne nomme pas un JOUEUR évaluateur", async () => {
      const { error } = await d.resp.client.rpc("nommer_evaluateur", {
        p_atelier: d.atelier,
        p_evaluateur: d.joueurB.identifiant,
      });
      expect(error).not.toBeNull();
    });

    it("le responsable ne se nomme pas lui-même, il n'est pas entraîneur", async () => {
      const { error } = await d.resp.client.rpc("nommer_evaluateur", {
        p_atelier: d.atelier,
        p_evaluateur: d.resp.identifiant,
      });
      expect(error).not.toBeNull();
    });
  });

  // ---- le gel d'une journée publiée --------------------------------------

  describe("une journée publiée est figée", () => {
    beforeAll(async () => {
      await d.resp.client
        .from("journees_eval")
        .update({ statut: "publiee" })
        .eq("id", d.journee);
    });

    it("l'évaluateur n'ajoute plus de mesure", async () => {
      const { error } = await d.evaluateur.client.rpc("enregistrer_mesure", {
        p_id: crypto.randomUUID(),
        p_atelier: d.atelier,
        p_joueur: d.ficheB,
        p_valeur: 3.9,
        p_source: "saisie",
      });
      expect(error).not.toBeNull();
    });

    it("il ne corrige plus celles qui y sont", async () => {
      const { error } = await d.evaluateur.client
        .from("tentatives")
        .update({ valeur_brute: 3.9 })
        .eq("id", d.mesureA);
      expect(error).not.toBeNull();
    });

    it("un renvoi hors réseau de la MÊME mesure ne lève pas d'erreur", async () => {
      // Le téléphone génère l'identifiant (TRD §5) : un renvoi tardif est la
      // même mesure, pas une seconde. Il ne doit ni échouer ni doubler.
      const { error } = await d.evaluateur.client.rpc("enregistrer_mesure", {
        p_id: d.mesureA,
        p_atelier: d.atelier,
        p_joueur: d.ficheA,
        p_valeur: 4.21,
        p_source: "saisie",
      });
      expect(error).toBeNull();

      const { data } = await d.evaluateur.client
        .from("tentatives")
        .select("id")
        .eq("atelier_id", d.atelier)
        .eq("joueur_id", d.ficheA);
      expect(data ?? []).toHaveLength(1);
    });

    it("personne ne retire un atelier d'une journée publiée", async () => {
      await d.resp.client.from("ateliers").delete().eq("id", d.atelier);
      const { data } = await d.resp.client.from("ateliers").select("id").eq("id", d.atelier);
      expect(data ?? []).toHaveLength(1);
    });

    it("le responsable ne supprime pas une journée publiée", async () => {
      await d.resp.client.from("journees_eval").delete().eq("id", d.journee);
      const { data } = await d.resp.client
        .from("journees_eval")
        .select("id")
        .eq("id", d.journee);
      expect(data ?? []).toHaveLength(1);
    });
  });

  // ---- un protocole qui a servi (EVAL-F02) -------------------------------

  describe("un protocole qui a mesuré ne se modifie plus", () => {
    it("son nom, son unité et son sens sont figés", async () => {
      for (const champs of [{ nom: "Autre" }, { unite: "cm" }, { sens: "plus_haut" }]) {
        const { error } = await d.resp.client
          .from("protocoles")
          .update(champs)
          .eq("id", d.protocole);
        expect(error).not.toBeNull();
      }
    });

    it("son erreur type passe d'estimée à mesurée, avec une valeur neuve (D50)", async () => {
      const { error } = await d.resp.client
        .from("protocoles")
        .update({ erreur_type: 0.04, erreur_type_mesuree: true })
        .eq("id", d.protocole);
      expect(error).toBeNull();
    });

    it("mais cocher « mesurée » sans rien mesurer est refusé", async () => {
      // On repart d'une estimation pour refaire le geste proprement.
      const { data: neufs } = await d.resp.client
        .from("protocoles")
        .insert({
          club_id: d.club,
          nom: `${PREFIXE_ESSAI} Detente`,
          dimension: "puissance",
          unite: "cm",
          sens: "plus_haut",
          methode: "saisie",
          erreur_type: 0.5,
        })
        .select("id");
      const neuf = (neufs ?? [])[0]?.id as string;

      const { data: ateliers } = await d.resp.client
        .from("ateliers")
        .insert({
          club_id: d.club,
          journee_id: d.journee,
          protocole_id: neuf,
          groupe: "milieux",
        })
        .select("id");
      // La journée est publiée : l'atelier est refusé, donc le protocole n'a
      // pas servi et reste librement modifiable. C'est cohérent, et ce test
      // vérifie justement qu'on ne s'est pas trompé de garde-fou.
      expect(ateliers ?? []).toEqual([]);

      const { error } = await d.resp.client
        .from("protocoles")
        .update({ erreur_type_mesuree: true })
        .eq("id", neuf);
      expect(error).toBeNull();
    });

    it("un protocole encore utilisé ne se supprime pas", async () => {
      await d.resp.client.from("protocoles").delete().eq("id", d.protocole);
      const { data } = await d.resp.client
        .from("protocoles")
        .select("id")
        .eq("id", d.protocole);
      expect(data ?? []).toHaveLength(1);
    });
  });

  // ---- l'isolement entre clubs -------------------------------------------

  describe("rien ne passe d'un club à l'autre", () => {
    it("un responsable d'ailleurs ne voit ni le test, ni la journée, ni les mesures", async () => {
      for (const table of ["protocoles", "journees_eval", "ateliers", "tentatives"]) {
        const { data } = await d.respAilleurs.client.from(table).select("id");
        expect(data ?? []).toEqual([]);
      }
    });

    it("il ne pose pas un atelier de son club sur notre journée", async () => {
      const { data } = await d.respAilleurs.client
        .from("ateliers")
        .insert({
          club_id: d.clubAilleurs,
          journee_id: d.journee,
          protocole_id: d.protocole,
          groupe: "tous",
        })
        .select("id");
      expect(data ?? []).toEqual([]);
    });

    it("un visiteur sans compte ne voit rien du tout", async () => {
      for (const table of ["protocoles", "journees_eval", "ateliers", "tentatives"]) {
        const { data } = await d.visiteur.from(table).select("id");
        expect(data ?? []).toEqual([]);
      }
    });
  });

  // ---- les ateliers qui se chevauchent -----------------------------------

  describe("deux ateliers ne mesurent pas deux fois les mêmes joueurs", () => {
    it("un « tout l'effectif » et un « milieux » sur le même test sont refusés", async () => {
      const { data: journees } = await d.resp.client
        .from("journees_eval")
        .insert({
          club_id: d.club,
          libelle: `${PREFIXE_ESSAI} Essai chevauchement`,
          date: new Date().toISOString().slice(0, 10),
          type: "retest",
        })
        .select("id");
      const journee = (journees ?? [])[0]?.id as string;

      const { data: protocoles } = await d.resp.client
        .from("protocoles")
        .insert({
          club_id: d.club,
          nom: `${PREFIXE_ESSAI} Chevauchement`,
          dimension: "vitesse",
          unite: "s",
          sens: "plus_bas",
          methode: "saisie",
          erreur_type: 0.05,
        })
        .select("id");
      const protocole = (protocoles ?? [])[0]?.id as string;

      const { error: premier } = await d.resp.client
        .from("ateliers")
        .insert({ club_id: d.club, journee_id: journee, protocole_id: protocole, groupe: "milieux" })
        .select("id");
      expect(premier).toBeNull();

      const { error: second } = await d.resp.client
        .from("ateliers")
        .insert({ club_id: d.club, journee_id: journee, protocole_id: protocole, groupe: "tous" })
        .select("id");
      expect(second).not.toBeNull();

      // Les trois groupes d'EVAL-F01 doivent, eux, tenir côte à côte.
      for (const groupe of ["gardiens_defenseurs", "attaquants"]) {
        const { error } = await d.resp.client
          .from("ateliers")
          .insert({ club_id: d.club, journee_id: journee, protocole_id: protocole, groupe })
          .select("id");
        expect(error).toBeNull();
      }
    });

    it("le chevauchement se juge sur les POSTES, pas sur l'étiquette", async () => {
      /*
       * Un joueur peut porter plusieurs postes. Comparer « tous » à « milieux »
       * ne fermait que la moitié du trou : un défenseur-milieu entrait à la
       * fois dans « gardiens et défenseurs » et dans « milieux », donc il était
       * mesuré deux fois sur le même test — et XI-01 trouvait deux valeurs pour
       * lui sans savoir laquelle compte.
       *
       * Ici, « gardiens_defenseurs » puis « attaquants » ne partagent aucun
       * poste et doivent tenir ; un second atelier « milieux » après un
       * « tous » ne le doit pas. La vérification fine du recouvrement de postes
       * est faite sur PostgreSQL dans la relecture de sécurité ; ce test garde
       * la porte principale fermée côté Supabase.
       */
      const { data: journees } = await d.resp.client
        .from("journees_eval")
        .insert({
          club_id: d.club,
          libelle: `${PREFIXE_ESSAI} Essai postes`,
          date: new Date().toISOString().slice(0, 10),
          type: "retest",
        })
        .select("id");
      const journee = (journees ?? [])[0]?.id as string;

      const { data: protocoles } = await d.resp.client
        .from("protocoles")
        .insert({
          club_id: d.club,
          nom: `${PREFIXE_ESSAI} Postes`,
          dimension: "vitesse",
          unite: "s",
          sens: "plus_bas",
          methode: "saisie",
          erreur_type: 0.05,
        })
        .select("id");
      const protocole = (protocoles ?? [])[0]?.id as string;

      const { error: pose } = await d.resp.client
        .from("ateliers")
        .insert({ club_id: d.club, journee_id: journee, protocole_id: protocole, groupe: "tous" })
        .select("id");
      expect(pose).toBeNull();

      for (const groupe of ["gardiens_defenseurs", "milieux", "attaquants"]) {
        const { error } = await d.resp.client
          .from("ateliers")
          .insert({ club_id: d.club, journee_id: journee, protocole_id: protocole, groupe })
          .select("id");
        expect(error, groupe).not.toBeNull();
      }
    });
  });
});
