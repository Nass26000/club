import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";

import {
  avertirEnAttente,
  clientNeuf,
  CONFIGURE,
  creerCompte,
  PREFIXE_ESSAI,
  tableExiste,
  type Compte,
} from "./aide";

/**
 * Permissions du Palier 2 : club, saison, équipes, adhésions, invitations,
 * journal d'audit. Chaque ligne de la matrice du PRD §2 que ce palier couvre est
 * vérifiée EN POSITIF et EN NÉGATIF, et l'isolement entre deux clubs aussi.
 *
 * Les tests montent eux-mêmes leur décor : quatre comptes et deux clubs. Rien
 * n'est pris dans un `seed.sql`, pour qu'un test raté ne dépende jamais de
 * l'état laissé par le précédent.
 *
 * Les lignes créées restent dans la base « dev » : l'application ne sait pas
 * supprimer un club (hors périmètre du palier). Elles sont reconnaissables à
 * leur nom, qui commence par « ESSAI ».
 */

const TABLES_PRETES = CONFIGURE ? await tableExiste("clubs") : false;

if (!CONFIGURE) {
  avertirEnAttente(
    "le projet Supabase « dev » n'est pas configuré (voir docs/CREER-LA-BASE-SUPABASE.md)"
  );
} else if (!TABLES_PRETES) {
  avertirEnAttente(
    "la migration 0002_club_et_roles.sql n'a pas encore été jouée " +
      "(voir docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

type Decor = {
  resp1: Compte;
  entr1: Compte;
  joueur1: Compte;
  resp2: Compte;
  visiteur: SupabaseClient;
  club1: string;
  club2: string;
  equipeSeniors1: string;
  equipeSeniors2: string;
};

async function creerClub(compte: Compte, nom: string): Promise<string> {
  const { data, error } = await compte.client.rpc("creer_club", {
    p_nom: nom,
    p_ville: "Villeneuve-sur-Exemple",
    p_pays: "France",
    p_avec_structure: true,
  });
  if (error !== null) throw new Error(`creer_club a échoué : ${error.message}`);
  if (typeof data !== "string") throw new Error("creer_club n'a pas rendu d'identifiant");
  return data;
}

async function premiereEquipe(compte: Compte, clubId: string): Promise<string> {
  const { data, error } = await compte.client
    .from("equipes")
    .select("id, categorie")
    .eq("club_id", clubId)
    .eq("categorie", "seniors_r3");
  if (error !== null) throw new Error(`lecture des équipes impossible : ${error.message}`);
  const premiere = (data ?? [])[0] as { id: string } | undefined;
  if (premiere === undefined) throw new Error("aucune équipe seniors créée");
  return premiere.id;
}

/** Crée une invitation et rend son jeton. */
async function inviter(
  compte: Compte,
  clubId: string,
  role: string,
  equipeId: string | null
): Promise<string> {
  const { data, error } = await compte.client
    .from("invitations")
    .insert({
      club_id: clubId,
      role,
      perimetre: equipeId === null ? "club" : "equipe",
      equipe_id: equipeId,
      cree_par: compte.identifiant,
    })
    .select("jeton");
  if (error !== null) throw new Error(`invitation impossible : ${error.message}`);
  const premiere = (data ?? [])[0] as { jeton: string } | undefined;
  if (premiere === undefined) throw new Error("invitation créée sans jeton lisible");
  return premiere.jeton;
}

type RetourAdhesion = { etat: string; club_id: string | null; club_nom: string | null };

async function rejoindre(compte: Compte, jeton: string): Promise<RetourAdhesion> {
  const { data, error } = await compte.client.rpc("rejoindre_club", { p_jeton: jeton });
  if (error !== null) throw new Error(`rejoindre_club a échoué : ${error.message}`);
  const premiere = (data ?? [])[0] as RetourAdhesion | undefined;
  if (premiere === undefined) throw new Error("rejoindre_club n'a rien rendu");
  return premiere;
}

describe.skipIf(!TABLES_PRETES)("permissions du club (RLS)", () => {
  let d: Decor;

  beforeAll(async () => {
    const resp1 = await creerCompte("resp1");
    const entr1 = await creerCompte("entr1");
    const joueur1 = await creerCompte("joueur1");
    const resp2 = await creerCompte("resp2");

    const club1 = await creerClub(resp1, `${PREFIXE_ESSAI} CLUB UN`);
    const club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB DEUX`);

    const equipeSeniors1 = await premiereEquipe(resp1, club1);
    const equipeSeniors2 = await premiereEquipe(resp2, club2);

    // L'entraîneur et le joueur rejoignent le club 1 par invitation (S-01).
    await rejoindre(entr1, await inviter(resp1, club1, "entraineur", equipeSeniors1));
    await rejoindre(joueur1, await inviter(resp1, club1, "joueur", null));

    d = {
      resp1,
      entr1,
      joueur1,
      resp2,
      visiteur: clientNeuf(),
      club1,
      club2,
      equipeSeniors1,
      equipeSeniors2,
    };
  }, 120_000);

  // ---- creer_club --------------------------------------------------------

  describe("création d'un club", () => {
    it("donne au créateur une adhésion « responsable » au périmètre club", async () => {
      const { data, error } = await d.resp1.client
        .from("adhesions")
        .select("role, perimetre, equipe_id, fin")
        .eq("club_id", d.club1)
        .eq("user_id", d.resp1.identifiant);

      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      expect(data?.[0]).toMatchObject({ role: "responsable", perimetre: "club", equipe_id: null });
    });

    it("crée la saison active et les deux équipes demandées", async () => {
      const { data: saisons } = await d.resp1.client
        .from("saisons")
        .select("id, active")
        .eq("club_id", d.club1);
      expect((saisons ?? []).filter((s) => s.active === true)).toHaveLength(1);

      const { data: equipes } = await d.resp1.client
        .from("equipes")
        .select("categorie")
        .eq("club_id", d.club1);
      expect((equipes ?? []).map((e) => e.categorie).sort()).toEqual(["reserve", "seniors_r3"]);
    });

    it("refuse la création d'un club à un visiteur non connecté", async () => {
      const { error } = await d.visiteur.rpc("creer_club", { p_nom: "Club pirate" });
      expect(error).not.toBeNull();
    });

    it("refuse un club sans nom", async () => {
      const { error } = await d.resp1.client.rpc("creer_club", { p_nom: "   " });
      expect(error).not.toBeNull();
    });

    it("interdit d'insérer un club directement, sans passer par la fonction", async () => {
      // Sinon on pourrait créer un club dont on n'est pas responsable, ou un
      // club orphelin que personne ne peut plus administrer.
      const { error } = await d.resp1.client
        .from("clubs")
        .insert({ nom: "Club sans responsable" });
      expect(error).not.toBeNull();
    });
  });

  // ---- responsable : positif --------------------------------------------

  describe("le responsable gère son club", () => {
    it("lit son club et le modifie", async () => {
      const { data: lu } = await d.resp1.client.from("clubs").select("nom").eq("id", d.club1);
      expect(lu).toHaveLength(1);

      const nouveau = `${PREFIXE_ESSAI} CLUB UN BIS`;
      const { data: modifie, error } = await d.resp1.client
        .from("clubs")
        .update({ nom: nouveau })
        .eq("id", d.club1)
        .select("nom");
      expect(error).toBeNull();
      expect(modifie?.[0]?.nom).toBe(nouveau);
    });

    it("crée, renomme et supprime une saison", async () => {
      const { data: creee, error } = await d.resp1.client
        .from("saisons")
        .insert({
          club_id: d.club1,
          libelle: `${PREFIXE_ESSAI} saison jetable`,
          debut: "2030-07-01",
          fin: "2031-06-30",
        })
        .select("id");
      expect(error).toBeNull();

      const identifiant = creee?.[0]?.id as string | undefined;
      expect(identifiant).toBeDefined();

      const { data: renommee } = await d.resp1.client
        .from("saisons")
        .update({ libelle: `${PREFIXE_ESSAI} saison renommée` })
        .eq("id", identifiant ?? "")
        .select("libelle");
      expect(renommee?.[0]?.libelle).toBe(`${PREFIXE_ESSAI} saison renommée`);

      await d.resp1.client.from("saisons").delete().eq("id", identifiant ?? "");
      const { data: apres } = await d.resp1.client
        .from("saisons")
        .select("id")
        .eq("id", identifiant ?? "");
      expect(apres).toEqual([]);
    });

    it("crée et renomme une équipe", async () => {
      const { data: creee, error } = await d.resp1.client
        .from("equipes")
        .insert({ club_id: d.club1, nom: `${PREFIXE_ESSAI} U19`, categorie: "reserve" })
        .select("id");
      expect(error).toBeNull();

      const identifiant = creee?.[0]?.id as string | undefined;
      const { data: renommee } = await d.resp1.client
        .from("equipes")
        .update({ nom: `${PREFIXE_ESSAI} U19 renommée` })
        .eq("id", identifiant ?? "")
        .select("nom");
      expect(renommee?.[0]?.nom).toBe(`${PREFIXE_ESSAI} U19 renommée`);

      await d.resp1.client.from("equipes").delete().eq("id", identifiant ?? "");
    });

    it("voit toutes les adhésions de son club", async () => {
      const { data } = await d.resp1.client
        .from("adhesions")
        .select("user_id")
        .eq("club_id", d.club1);
      const personnes = (data ?? []).map((ligne) => ligne.user_id);
      expect(personnes).toContain(d.resp1.identifiant);
      expect(personnes).toContain(d.entr1.identifiant);
      expect(personnes).toContain(d.joueur1.identifiant);
    });

    it("lit le nom des membres de son club", async () => {
      const { data, error } = await d.resp1.client
        .from("profiles")
        .select("id, nom")
        .eq("id", d.entr1.identifiant);
      expect(error).toBeNull();
      expect(data?.[0]?.nom).toBe(d.entr1.nom);
    });

    it("ne lit pas le nom de quelqu'un qui n'est pas dans son club", async () => {
      const { data } = await d.resp1.client
        .from("profiles")
        .select("id")
        .eq("id", d.resp2.identifiant);
      expect(data ?? []).toEqual([]);
    });

    it("change le rôle d'un membre", async () => {
      const { data: avant } = await d.resp1.client
        .from("adhesions")
        .select("id")
        .eq("club_id", d.club1)
        .eq("user_id", d.joueur1.identifiant);
      const adhesion = avant?.[0]?.id as string | undefined;

      const { data: apres, error } = await d.resp1.client
        .from("adhesions")
        .update({ role: "entraineur", perimetre: "equipe", equipe_id: d.equipeSeniors1 })
        .eq("id", adhesion ?? "")
        .select("role");
      expect(error).toBeNull();
      expect(apres?.[0]?.role).toBe("entraineur");

      // On remet le joueur comme il était, pour les tests suivants.
      await d.resp1.client
        .from("adhesions")
        .update({ role: "joueur", perimetre: "club", equipe_id: null })
        .eq("id", adhesion ?? "");
    });
  });

  // ---- isolement entre deux clubs ---------------------------------------

  describe("isolement entre deux clubs", () => {
    it("le responsable du club 1 ne voit rien du club 2", async () => {
      const tables = ["clubs", "saisons", "equipes", "adhesions", "invitations", "audit_log"];
      for (const table of tables) {
        const colonne = table === "clubs" ? "id" : "club_id";
        const { data, error } = await d.resp1.client
          .from(table)
          .select("id")
          .eq(colonne, d.club2);
        expect(error, table).toBeNull();
        expect(data ?? [], table).toEqual([]);
      }
    });

    it("il ne modifie pas le club 2", async () => {
      const { data } = await d.resp1.client
        .from("clubs")
        .update({ nom: "Club volé" })
        .eq("id", d.club2)
        .select("id");
      expect(data ?? []).toEqual([]);

      const { data: vuDeB } = await d.resp2.client.from("clubs").select("nom").eq("id", d.club2);
      expect(vuDeB?.[0]?.nom).toBe(`${PREFIXE_ESSAI} CLUB DEUX`);
    });

    it("il n'écrit rien dans le club 2", async () => {
      const essais = [
        d.resp1.client
          .from("saisons")
          .insert({ club_id: d.club2, libelle: "Intrusion", debut: "2030-07-01", fin: "2031-06-30" }),
        d.resp1.client
          .from("equipes")
          .insert({ club_id: d.club2, nom: "Intrusion", categorie: "reserve" }),
        d.resp1.client.from("invitations").insert({ club_id: d.club2, role: "responsable" }),
        d.resp1.client.from("adhesions").insert({
          club_id: d.club2,
          user_id: d.resp1.identifiant,
          role: "responsable",
          perimetre: "club",
        }),
      ];

      for (const essai of essais) {
        const { error } = await essai;
        expect(error).not.toBeNull();
      }
    });

    it("il ne rattache pas une équipe du club 2 à une adhésion de son club", async () => {
      // La clé étrangère composite (club_id, equipe_id) rend ce mélange impossible.
      // On prend un membre du club 1 pour que seul le mélange d'équipes soit en cause.
      const { error } = await d.resp1.client.from("adhesions").insert({
        club_id: d.club1,
        user_id: d.entr1.identifiant,
        role: "entraineur",
        perimetre: "equipe",
        equipe_id: d.equipeSeniors2,
      });
      expect(error).not.toBeNull();
    });

    it("il n'enrôle pas d'office un compte qui n'a rien demandé", async () => {
      // Non-régression : connaître l'identifiant d'un compte ne doit pas suffire
      // à l'ajouter à son club, puis à lire son nom. On n'entre que par invitation.
      const etranger = await creerCompte("etranger");

      const { error } = await d.resp1.client.from("adhesions").insert({
        club_id: d.club1,
        user_id: etranger.identifiant,
        role: "joueur",
        perimetre: "club",
      });
      expect(error).not.toBeNull();

      const { data: nom } = await d.resp1.client
        .from("profiles")
        .select("nom")
        .eq("id", etranger.identifiant);
      expect(nom ?? []).toEqual([]);
    });

    it("mais il ajoute bien un second rôle à un membre existant", async () => {
      const { data, error } = await d.resp1.client
        .from("adhesions")
        .insert({
          club_id: d.club1,
          user_id: d.entr1.identifiant,
          role: "joueur",
          perimetre: "club",
        })
        .select("id");
      expect(error).toBeNull();
      expect(data).toHaveLength(1);

      await d.resp1.client
        .from("adhesions")
        .delete()
        .eq("id", (data?.[0]?.id as string | undefined) ?? "");
    });
  });

  // ---- entraîneur -------------------------------------------------------

  describe("l'entraîneur", () => {
    it("lit le club et les équipes", async () => {
      const { data: club } = await d.entr1.client.from("clubs").select("id").eq("id", d.club1);
      expect(club).toHaveLength(1);

      const { data: equipes } = await d.entr1.client
        .from("equipes")
        .select("id")
        .eq("club_id", d.club1);
      expect((equipes ?? []).length).toBeGreaterThan(0);
    });

    it("ne modifie ni le club, ni une saison, ni une équipe", async () => {
      const { data: club } = await d.entr1.client
        .from("clubs")
        .update({ nom: "Club pris" })
        .eq("id", d.club1)
        .select("id");
      expect(club ?? []).toEqual([]);

      const { data: equipes } = await d.entr1.client
        .from("equipes")
        .update({ nom: "Équipe prise" })
        .eq("id", d.equipeSeniors1)
        .select("id");
      expect(equipes ?? []).toEqual([]);

      const { error } = await d.entr1.client
        .from("saisons")
        .insert({ club_id: d.club1, libelle: "Saison prise", debut: "2030-07-01", fin: "2031-06-30" });
      expect(error).not.toBeNull();
    });

    it("ne se nomme pas responsable lui-même", async () => {
      // L'escalade la plus évidente : modifier sa propre adhésion.
      const { data: sienne } = await d.entr1.client
        .from("adhesions")
        .select("id")
        .eq("user_id", d.entr1.identifiant);
      const adhesion = sienne?.[0]?.id as string | undefined;

      const { data } = await d.entr1.client
        .from("adhesions")
        .update({ role: "responsable", perimetre: "club", equipe_id: null })
        .eq("id", adhesion ?? "")
        .select("role");
      expect(data ?? []).toEqual([]);

      const { data: verifie } = await d.resp1.client
        .from("adhesions")
        .select("role")
        .eq("id", adhesion ?? "");
      expect(verifie?.[0]?.role).toBe("entraineur");
    });

    it("ne lit aucune invitation et ne crée aucune", async () => {
      const { data } = await d.entr1.client
        .from("invitations")
        .select("jeton")
        .eq("club_id", d.club1);
      expect(data ?? []).toEqual([]);

      const { error } = await d.entr1.client
        .from("invitations")
        .insert({ club_id: d.club1, role: "responsable", perimetre: "club" });
      expect(error).not.toBeNull();
    });

    it("ne lit pas le journal d'audit", async () => {
      const { data } = await d.entr1.client
        .from("audit_log")
        .select("id")
        .eq("club_id", d.club1);
      expect(data ?? []).toEqual([]);
    });

    it("voit l'adhésion et le nom d'un membre rattaché à SON équipe", async () => {
      // La matrice du PRD dit « ses équipes ». Sans politique sur `profiles`
      // pour l'entraîneur, il verrait l'adhésion mais pas le nom : une liste
      // d'anonymes.
      const { data: ajoutee } = await d.resp1.client
        .from("adhesions")
        .insert({
          club_id: d.club1,
          user_id: d.joueur1.identifiant,
          role: "joueur",
          perimetre: "equipe",
          equipe_id: d.equipeSeniors1,
        })
        .select("id");
      const adhesion = (ajoutee?.[0]?.id as string | undefined) ?? "";

      const { data: vues } = await d.entr1.client
        .from("adhesions")
        .select("user_id")
        .eq("equipe_id", d.equipeSeniors1);
      expect((vues ?? []).map((ligne) => ligne.user_id)).toContain(d.joueur1.identifiant);

      const { data: nom } = await d.entr1.client
        .from("profiles")
        .select("nom")
        .eq("id", d.joueur1.identifiant);
      expect(nom?.[0]?.nom).toBe(d.joueur1.nom);

      // Mais pas celui du responsable, qui n'est rattaché à aucune équipe.
      const { data: nomResponsable } = await d.entr1.client
        .from("profiles")
        .select("nom")
        .eq("id", d.resp1.identifiant);
      expect(nomResponsable ?? []).toEqual([]);

      await d.resp1.client.from("adhesions").delete().eq("id", adhesion);
    });

    it("ne voit pas l'adhésion du responsable, qui n'est pas dans son équipe", async () => {
      const { data } = await d.entr1.client.from("adhesions").select("user_id, role");
      const personnes = (data ?? []).map((ligne) => ligne.user_id);
      expect(personnes).toContain(d.entr1.identifiant);
      expect(personnes).not.toContain(d.resp1.identifiant);
    });
  });

  // ---- joueur : fondation de T03 ----------------------------------------

  describe("le joueur (fondation de T03)", () => {
    it("ne lit que sa propre adhésion", async () => {
      const { data, error } = await d.joueur1.client.from("adhesions").select("user_id");
      expect(error).toBeNull();
      expect((data ?? []).map((ligne) => ligne.user_id)).toEqual([d.joueur1.identifiant]);
    });

    it("ne lit que son propre profil", async () => {
      const { data } = await d.joueur1.client.from("profiles").select("id");
      expect((data ?? []).map((ligne) => ligne.id)).toEqual([d.joueur1.identifiant]);
    });

    it("ne modifie rien du club", async () => {
      const { data } = await d.joueur1.client
        .from("clubs")
        .update({ nom: "Club du joueur" })
        .eq("id", d.club1)
        .select("id");
      expect(data ?? []).toEqual([]);
    });

    it("ne lit ni les invitations ni le journal d'audit", async () => {
      const { data: invitations } = await d.joueur1.client.from("invitations").select("id");
      expect(invitations ?? []).toEqual([]);
      const { data: audit } = await d.joueur1.client.from("audit_log").select("id");
      expect(audit ?? []).toEqual([]);
    });
  });

  // ---- visiteur non connecté -------------------------------------------

  describe("un visiteur non connecté", () => {
    it("ne lit aucune ligne, sur aucune table", async () => {
      const tables = ["clubs", "saisons", "equipes", "adhesions", "invitations", "audit_log"];
      for (const table of tables) {
        const { data, error } = await d.visiteur.from(table).select("id");
        expect(error === null ? (data ?? []) : [], table).toEqual([]);
      }
    });

    it("n'écrit rien", async () => {
      const essais = [
        d.visiteur.from("clubs").insert({ nom: "Club visiteur" }),
        d.visiteur
          .from("saisons")
          .insert({ club_id: d.club1, libelle: "Visite", debut: "2030-07-01", fin: "2031-06-30" }),
        d.visiteur.from("equipes").insert({ club_id: d.club1, nom: "Visite", categorie: "reserve" }),
        d.visiteur.from("invitations").insert({ club_id: d.club1, role: "responsable" }),
        d.visiteur.from("adhesions").insert({
          club_id: d.club1,
          user_id: d.resp1.identifiant,
          role: "responsable",
          perimetre: "club",
        }),
        d.visiteur.from("audit_log").insert({
          club_id: d.club1,
          action: "creation",
          table_cible: "clubs",
        }),
      ];
      for (const essai of essais) {
        const { error } = await essai;
        expect(error).not.toBeNull();
      }
    });

    it("ne rejoint pas un club sans être connecté", async () => {
      const jeton = await inviter(d.resp1, d.club1, "joueur", null);
      const { error } = await d.visiteur.rpc("rejoindre_club", { p_jeton: jeton });
      expect(error).not.toBeNull();
    });
  });

  // ---- invitations (S-01) ----------------------------------------------

  describe("invitations", () => {
    it("une personne pas encore membre lit le club et le rôle proposés", async () => {
      const jeton = await inviter(d.resp1, d.club1, "entraineur", d.equipeSeniors1);
      const inconnu = await creerCompte("lecteur");

      const { data, error } = await inconnu.client.rpc("lire_invitation", { p_jeton: jeton });
      expect(error).toBeNull();
      const ligne = (data ?? [])[0] as { etat: string; club_nom: string; role: string } | undefined;
      expect(ligne?.etat).toBe("valide");
      expect(ligne?.role).toBe("entraineur");
      expect(ligne?.club_nom).toContain(PREFIXE_ESSAI);
    });

    it("lire une invitation ne la consomme pas", async () => {
      const jeton = await inviter(d.resp1, d.club1, "joueur", null);
      const lecteur = await creerCompte("lecteur2");
      await lecteur.client.rpc("lire_invitation", { p_jeton: jeton });

      const { data } = await d.resp1.client
        .from("invitations")
        .select("utilisee_le")
        .eq("jeton", jeton);
      expect(data?.[0]?.utilisee_le).toBeNull();
    });

    it("un jeton inconnu rend « inconnue » sans rien dire d'autre", async () => {
      const { data } = await d.resp1.client.rpc("lire_invitation", {
        p_jeton: crypto.randomUUID(),
      });
      const ligne = (data ?? [])[0] as { etat: string; club_nom: string | null } | undefined;
      expect(ligne?.etat).toBe("inconnue");
      expect(ligne?.club_nom).toBeNull();
    });

    it("rejoindre avec un jeton inconnu ne crée rien et ne dit rien", async () => {
      const curieux = await creerCompte("curieux");
      const resultat = await rejoindre(curieux, crypto.randomUUID());
      expect(resultat.etat).toBe("inconnue");
      expect(resultat.club_id).toBeNull();
      expect(resultat.club_nom).toBeNull();

      const { data } = await curieux.client.from("adhesions").select("id");
      expect(data ?? []).toEqual([]);
    });

    it("crée l'adhésion une seule fois, puis refuse le lien", async () => {
      const jeton = await inviter(d.resp1, d.club1, "joueur", null);
      const nouveau = await creerCompte("nouveau");

      const premier = await rejoindre(nouveau, jeton);
      expect(premier.etat).toBe("rejoint");
      expect(premier.club_id).toBe(d.club1);

      // Le même lien, par quelqu'un d'autre : déjà consommé.
      const autre = await creerCompte("autre");
      const second = await rejoindre(autre, jeton);
      expect(second.etat).toBe("utilisee");

      const { data } = await d.resp1.client
        .from("adhesions")
        .select("id")
        .eq("club_id", d.club1)
        .eq("user_id", autre.identifiant);
      expect(data ?? []).toEqual([]);
    });

    it("un membre qui reclique son lien ne reçoit pas deux adhésions", async () => {
      const jeton = await inviter(d.resp1, d.club1, "joueur", null);
      const membre = await creerCompte("doublon");

      expect((await rejoindre(membre, jeton)).etat).toBe("rejoint");

      const autreJeton = await inviter(d.resp1, d.club1, "joueur", null);
      expect((await rejoindre(membre, autreJeton)).etat).toBe("deja_membre");

      const { data } = await d.resp1.client
        .from("adhesions")
        .select("id")
        .eq("club_id", d.club1)
        .eq("user_id", membre.identifiant)
        .is("fin", null);
      expect(data).toHaveLength(1);
    });

    it("refuse un lien révoqué, et la révocation ne se défait pas", async () => {
      const jeton = await inviter(d.resp1, d.club1, "joueur", null);
      const { error } = await d.resp1.client
        .from("invitations")
        .update({ revoquee_le: new Date().toISOString() })
        .eq("jeton", jeton);
      expect(error).toBeNull();

      // Non-régression : remettre `revoquee_le` à null ressusciterait le lien.
      const { data: ressuscite } = await d.resp1.client
        .from("invitations")
        .update({ revoquee_le: null })
        .eq("jeton", jeton)
        .select("id");
      expect(ressuscite ?? []).toEqual([]);

      const refuse = await creerCompte("revoque");
      expect((await rejoindre(refuse, jeton)).etat).toBe("revoquee");
    });

    it("refuse un lien périmé", async () => {
      // La base borne la durée d'un lien (entre sa création et 60 jours), donc on
      // ne peut pas écrire une date déjà passée : on en crée un très court et on
      // attend qu'il expire.
      const dansTroisSecondes = new Date(Date.now() + 3_000).toISOString();
      const { data, error } = await d.resp1.client
        .from("invitations")
        .insert({
          club_id: d.club1,
          role: "joueur",
          perimetre: "club",
          expire_le: dansTroisSecondes,
        })
        .select("jeton");
      expect(error).toBeNull();
      const jeton = (data ?? [])[0]?.jeton as string | undefined;

      await new Promise((suite) => setTimeout(suite, 9_000));

      const tardif = await creerCompte("tardif");
      expect((await rejoindre(tardif, jeton ?? "")).etat).toBe("perimee");
    }, 60_000);

    it("le jeton n'apparaît jamais dans le journal d'audit", async () => {
      const jeton = await inviter(d.resp1, d.club1, "joueur", null);
      const { data } = await d.resp1.client
        .from("audit_log")
        .select("details")
        .eq("club_id", d.club1)
        .eq("table_cible", "invitations")
        .order("horodatage", { ascending: false })
        .limit(5);

      const texte = JSON.stringify(data ?? []);
      expect(texte).not.toContain(jeton);
      expect(texte).not.toContain("jeton");
    });
  });

  // ---- règles de la base -------------------------------------------------

  describe("règles tenues par la base", () => {
    it("une seule saison active par club : activer la nouvelle désactive l'ancienne", async () => {
      const { data: creee } = await d.resp1.client
        .from("saisons")
        .insert({
          club_id: d.club1,
          libelle: `${PREFIXE_ESSAI} saison suivante`,
          debut: "2040-07-01",
          fin: "2041-06-30",
          active: true,
        })
        .select("id");
      const nouvelle = creee?.[0]?.id as string | undefined;

      const { data: saisons } = await d.resp1.client
        .from("saisons")
        .select("id, active")
        .eq("club_id", d.club1);
      const actives = (saisons ?? []).filter((saison) => saison.active === true);
      expect(actives).toHaveLength(1);
      expect(actives[0]?.id).toBe(nouvelle);
    });

    it("refuse de retirer le dernier responsable du club", async () => {
      const { data: sienne } = await d.resp1.client
        .from("adhesions")
        .select("id")
        .eq("club_id", d.club1)
        .eq("user_id", d.resp1.identifiant);
      const adhesion = sienne?.[0]?.id as string | undefined;

      const { error } = await d.resp1.client
        .from("adhesions")
        .delete()
        .eq("id", adhesion ?? "");
      expect(error).not.toBeNull();
      expect(error?.message).toContain("DERNIER_RESPONSABLE");

      // Et il est toujours là.
      const { data: apres } = await d.resp1.client
        .from("adhesions")
        .select("id")
        .eq("id", adhesion ?? "");
      expect(apres).toHaveLength(1);
    });

    it("refuse aussi au dernier responsable de se donner une date de fin", async () => {
      // Non-régression : avec `fin >= aujourd'hui`, le garde-fou se comptait
      // lui-même et le club se retrouvait sans responsable dès le lendemain,
      // sans aucun moyen d'en renommer un.
      const { data: sienne } = await d.resp1.client
        .from("adhesions")
        .select("id")
        .eq("club_id", d.club1)
        .eq("user_id", d.resp1.identifiant);
      const adhesion = sienne?.[0]?.id as string | undefined;

      // Aujourd'hui ET demain : les deux laissaient le club orphelin, l'un tout
      // de suite, l'autre le lendemain.
      const aujourdhui = new Date();
      const demain = new Date(Date.now() + 24 * 3600 * 1000);
      for (const jour of [aujourdhui, demain]) {
        const { error } = await d.resp1.client
          .from("adhesions")
          .update({ fin: jour.toISOString().slice(0, 10) })
          .eq("id", adhesion ?? "");
        expect(error, jour.toISOString()).not.toBeNull();
        expect(error?.message).toContain("DERNIER_RESPONSABLE");
      }

      const { data: apres } = await d.resp1.client
        .from("adhesions")
        .select("fin")
        .eq("id", adhesion ?? "");
      expect(apres?.[0]?.fin).toBeNull();
    });

    it("refuse de changer un responsable en joueur s'il est le dernier", async () => {
      const { data: sienne } = await d.resp1.client
        .from("adhesions")
        .select("id")
        .eq("club_id", d.club1)
        .eq("user_id", d.resp1.identifiant);

      const { error } = await d.resp1.client
        .from("adhesions")
        .update({ role: "joueur" })
        .eq("id", (sienne?.[0]?.id as string | undefined) ?? "");
      expect(error).not.toBeNull();
      expect(error?.message).toContain("DERNIER_RESPONSABLE");
    });

    it("refuse un responsable limité à une équipe", async () => {
      const { error } = await d.resp1.client.from("adhesions").insert({
        club_id: d.club1,
        user_id: d.entr1.identifiant,
        role: "responsable",
        perimetre: "equipe",
        equipe_id: d.equipeSeniors1,
      });
      expect(error).not.toBeNull();
    });

    it("refuse un périmètre « équipe » sans équipe", async () => {
      const { error } = await d.resp1.client.from("adhesions").insert({
        club_id: d.club1,
        user_id: d.entr1.identifiant,
        role: "entraineur",
        perimetre: "equipe",
        equipe_id: null,
      });
      expect(error).not.toBeNull();
    });

    it("refuse de supprimer une équipe qui porte encore le rôle de quelqu'un", async () => {
      // Non-régression : avec une cascade, l'entraîneur aurait perdu son rôle
      // en silence, sans un mot à l'écran.
      const { error } = await d.resp1.client
        .from("equipes")
        .delete()
        .eq("id", d.equipeSeniors1);
      expect(error).not.toBeNull();

      const { data } = await d.resp1.client
        .from("adhesions")
        .select("id")
        .eq("equipe_id", d.equipeSeniors1);
      expect((data ?? []).length).toBeGreaterThan(0);
    });

    it("refuse un lien d'invitation valable plus de soixante jours", async () => {
      const dansDixAns = new Date(Date.now() + 10 * 365 * 24 * 3600 * 1000).toISOString();
      const { error } = await d.resp1.client.from("invitations").insert({
        club_id: d.club1,
        role: "joueur",
        perimetre: "club",
        expire_le: dansDixAns,
      });
      expect(error).not.toBeNull();
    });

    it("refuse une saison dont la fin précède le début", async () => {
      const { error } = await d.resp1.client.from("saisons").insert({
        club_id: d.club1,
        libelle: `${PREFIXE_ESSAI} saison à l'envers`,
        debut: "2031-06-30",
        fin: "2030-07-01",
      });
      expect(error).not.toBeNull();
    });

    it("refuse une catégorie d'équipe inventée", async () => {
      const { error } = await d.resp1.client
        .from("equipes")
        .insert({ club_id: d.club1, nom: `${PREFIXE_ESSAI} inventée`, categorie: "u11" });
      expect(error).not.toBeNull();
    });
  });

  // ---- journal d'audit ---------------------------------------------------

  describe("journal d'audit", () => {
    it("garde la création du club et les modifications qui ont suivi", async () => {
      const { data, error } = await d.resp1.client
        .from("audit_log")
        .select("action, table_cible")
        .eq("club_id", d.club1);

      expect(error).toBeNull();
      const lignes = data ?? [];
      expect(lignes.length).toBeGreaterThan(0);
      expect(lignes).toEqual(
        expect.arrayContaining([{ action: "creation", table_cible: "clubs" }])
      );
      expect(lignes.map((ligne) => ligne.table_cible)).toContain("adhesions");
    });

    it("garde une trace sur les cinq tables, en création comme en modification", async () => {
      // Une modification de chaque sorte, puis on vérifie qu'elle a laissé
      // une trace. Sans cela, le journal pourrait ne couvrir qu'une table.
      const { data: saison } = await d.resp1.client
        .from("saisons")
        .insert({
          club_id: d.club1,
          libelle: `${PREFIXE_ESSAI} saison journal`,
          debut: "2050-07-01",
          fin: "2051-06-30",
        })
        .select("id");
      const saisonId = (saison?.[0]?.id as string | undefined) ?? "";
      await d.resp1.client
        .from("saisons")
        .update({ libelle: `${PREFIXE_ESSAI} saison journal bis` })
        .eq("id", saisonId);

      const { data: equipe } = await d.resp1.client
        .from("equipes")
        .insert({ club_id: d.club1, nom: `${PREFIXE_ESSAI} journal`, categorie: "reserve" })
        .select("id");
      const equipeId = (equipe?.[0]?.id as string | undefined) ?? "";
      await d.resp1.client
        .from("equipes")
        .update({ nom: `${PREFIXE_ESSAI} journal bis` })
        .eq("id", equipeId);
      await d.resp1.client.from("equipes").delete().eq("id", equipeId);

      await inviter(d.resp1, d.club1, "joueur", null);

      const { data } = await d.resp1.client
        .from("audit_log")
        .select("action, table_cible")
        .eq("club_id", d.club1);
      const lignes = data ?? [];

      for (const table of ["clubs", "saisons", "equipes", "adhesions", "invitations"]) {
        expect(lignes.map((ligne) => ligne.table_cible), table).toContain(table);
      }
      for (const action of ["creation", "modification", "suppression"]) {
        expect(lignes.map((ligne) => ligne.action), action).toContain(action);
      }

      await d.resp1.client.from("saisons").delete().eq("id", saisonId);
    });

    it("ne peut être ni écrit ni effacé par le responsable", async () => {
      const { error: insertion } = await d.resp1.client.from("audit_log").insert({
        club_id: d.club1,
        action: "creation",
        table_cible: "clubs",
      });
      expect(insertion).not.toBeNull();

      const { data: avant } = await d.resp1.client
        .from("audit_log")
        .select("id")
        .eq("club_id", d.club1);
      await d.resp1.client.from("audit_log").delete().eq("club_id", d.club1);
      const { data: apres } = await d.resp1.client
        .from("audit_log")
        .select("id")
        .eq("club_id", d.club1);

      expect((apres ?? []).length).toBe((avant ?? []).length);
    });
  });
});
