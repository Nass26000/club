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
 * Permissions de la migration 0033 (D135) : « Qui es-tu ? ».
 * Un joueur qui vient de rejoindre son club choisit sa fiche parmi les fiches
 * LIBRES de CE club, une seule fois ; personne d'autre ne le peut, et le choix
 * est journalisé. En attente tant que la 0033 n'est pas jouée.
 */

const PRET = CONFIGURE && (await fonctionExiste("fiches_a_choisir"));

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0033_joueur_choisit_sa_fiche.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

type Fiche = { id: string; club_id: string; prenom: string; nom: string };

describe.skipIf(!PRET)("le joueur choisit sa fiche (RLS, 0033)", () => {
  let resp: Compte;
  let joueur: Compte;
  let second: Compte;
  let entraineur: Compte;
  let respAutre: Compte;
  let joueurAutre: Compte;
  let joueurReserve: Compte;
  let parti: Compte;
  let club: string;
  let clubAutre: string;
  let ficheLibre: string;
  let ficheLibre2: string;
  let ficheArchivee: string;
  let ficheDejaPrise: string;
  let ficheAutreClub: string;
  let ficheReserve: string;

  async function creerFiche(compte: Compte, clubId: string, equipe: string, nom: string) {
    const { data, error } = await compte.client.rpc("creer_joueur", {
      p_club: clubId,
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

  async function fichesVues(compte: Compte): Promise<Fiche[]> {
    const { data, error } = await compte.client.rpc("fiches_a_choisir");
    if (error !== null) throw new Error(error.message);
    return (data ?? []) as Fiche[];
  }

  function choisir(compte: Compte, fiche: string) {
    return compte.client.rpc("choisir_ma_fiche", { p_joueur: fiche });
  }

  async function titulaire(fiche: string): Promise<string | null> {
    const { data } = await resp.client.from("joueurs").select("user_id").eq("id", fiche).single();
    return (data as { user_id: string | null } | null)?.user_id ?? null;
  }

  beforeAll(async () => {
    resp = await creerCompte("p33-resp");
    joueur = await creerCompte("p33-joueur");
    second = await creerCompte("p33-second");
    entraineur = await creerCompte("p33-entraineur");
    respAutre = await creerCompte("p33-resp-autre");
    joueurAutre = await creerCompte("p33-joueur-autre");
    joueurReserve = await creerCompte("p33-joueur-reserve");
    parti = await creerCompte("p33-parti");

    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB QUI ES TU`);
    clubAutre = await creerClub(respAutre, `${PREFIXE_ESSAI} CLUB QUI ES TU AUTRE`);
    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    const seniorsAutre = await equipeDeCategorie(respAutre, clubAutre, "seniors_r3");
    const reserve = await equipeDeCategorie(resp, club, "reserve");

    ficheLibre = await creerFiche(resp, club, seniors, "Libre");
    ficheLibre2 = await creerFiche(resp, club, seniors, "LibreDeux");
    ficheArchivee = await creerFiche(resp, club, seniors, "Archivee");
    ficheDejaPrise = await creerFiche(resp, club, seniors, "Prise");
    ficheAutreClub = await creerFiche(respAutre, clubAutre, seniorsAutre, "Ailleurs");
    ficheReserve = await creerFiche(resp, club, reserve, "Reserve");

    const archive = await resp.client
      .from("joueurs")
      .update({ archive_le: new Date().toISOString() })
      .eq("id", ficheArchivee);
    if (archive.error !== null) throw new Error(archive.error.message);

    await rejoindre(joueur, await inviter(resp, club, "joueur", null));
    await rejoindre(second, await inviter(resp, club, "joueur", null));
    await rejoindre(entraineur, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueurAutre, await inviter(respAutre, clubAutre, "joueur", null));
    // Un joueur invité pour la réserve seulement (adhésion limitée à une équipe).
    await rejoindre(joueurReserve, await inviter(resp, club, "joueur", reserve));
    // Un joueur qui a quitté le club : son adhésion est retirée.
    await rejoindre(parti, await inviter(resp, club, "joueur", null));
    const depart = await resp.client
      .from("adhesions")
      .delete()
      .eq("club_id", club)
      .eq("user_id", parti.identifiant);
    if (depart.error !== null) throw new Error(depart.error.message);

    // Le second joueur est relié par le responsable, comme avant (D34).
    const lien = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: ficheDejaPrise,
      p_compte: second.identifiant,
    });
    if (lien.error !== null) throw new Error(lien.error.message);
  }, 240_000);

  it("le joueur ne voit que les fiches libres de SON club", async () => {
    const vues = await fichesVues(joueur);
    const ids = vues.map((f) => f.id);
    expect(ids).toContain(ficheLibre);
    expect(ids).toContain(ficheLibre2);
    expect(ids).not.toContain(ficheArchivee);
    expect(ids).not.toContain(ficheDejaPrise);
    expect(ids).not.toContain(ficheAutreClub);
    expect(vues.every((f) => f.club_id === club)).toBe(true);
    // Colonnes listées seulement : rien d'autre que l'identité sportive.
    expect(Object.keys(vues[0] ?? {}).sort()).toEqual(
      ["club_id", "id", "nom", "numero", "postes", "prenom"].sort()
    );
  });

  it("personne d'autre ne voit de liste : entraîneur, joueur déjà relié, anonyme", async () => {
    expect(await fichesVues(entraineur)).toHaveLength(0);
    expect(await fichesVues(second)).toHaveLength(0);
    expect(await fichesVues(respAutre)).toHaveLength(0);
    const anonyme = await clientNeuf().rpc("fiches_a_choisir");
    expect(anonyme.error).not.toBeNull();
  });

  it("adhésion limitée à la réserve : seulement les fiches de la réserve", async () => {
    const ids = (await fichesVues(joueurReserve)).map((f) => f.id);
    expect(ids).toEqual([ficheReserve]);
    expect((await choisir(joueurReserve, ficheLibre2)).error?.message).toContain("FICHE_INDISPONIBLE");
    expect(await titulaire(ficheLibre2)).toBeNull();
  });

  it("un joueur qui a quitté le club ne voit ni ne prend rien", async () => {
    expect(await fichesVues(parti)).toHaveLength(0);
    expect((await choisir(parti, ficheLibre2)).error?.message).toContain("FICHE_INDISPONIBLE");
  });

  it("personne n'écrit lui-même la ligne « choisie par le joueur » du journal", async () => {
    const forge = await joueur.client.from("audit_log").insert({
      club_id: club,
      user_id: joueur.identifiant,
      action: "modification",
      table_cible: "joueurs",
      ligne_id: ficheLibre2,
      details: { fiche_choisie_par_le_joueur: true },
    });
    expect(forge.error).not.toBeNull();
  });

  it("ni une fiche d'un autre club, ni une fiche archivée, ni une fiche prise", async () => {
    expect((await choisir(joueurAutre, ficheLibre)).error?.message).toContain("FICHE_INDISPONIBLE");
    expect((await choisir(joueur, ficheAutreClub)).error?.message).toContain("FICHE_INDISPONIBLE");
    expect((await choisir(joueur, ficheArchivee)).error?.message).toContain("FICHE_INDISPONIBLE");
    expect((await choisir(joueur, ficheDejaPrise)).error?.message).toContain("FICHE_INDISPONIBLE");
    expect((await choisir(entraineur, ficheLibre)).error?.message).toContain("FICHE_INDISPONIBLE");
    expect((await choisir(second, ficheLibre)).error?.message).toContain("FICHE_INDISPONIBLE");
    expect((await clientNeuf().rpc("choisir_ma_fiche", { p_joueur: ficheLibre })).error).not.toBeNull();
    expect(await titulaire(ficheLibre)).toBeNull();
    expect(await titulaire(ficheDejaPrise)).toBe(second.identifiant);
  });

  it("le joueur prend sa fiche, une seule fois, et c'est journalisé", async () => {
    expect((await choisir(joueur, ficheLibre)).error).toBeNull();
    expect(await titulaire(ficheLibre)).toBe(joueur.identifiant);

    // Il lit maintenant sa fiche, comme un joueur relié par le responsable.
    const sienne = await joueur.client.from("joueurs").select("id").eq("id", ficheLibre);
    expect(sienne.data).toHaveLength(1);

    // Un seul choix : plus de liste, et pas de seconde fiche.
    expect(await fichesVues(joueur)).toHaveLength(0);
    expect((await choisir(joueur, ficheLibre2)).error?.message).toContain("FICHE_INDISPONIBLE");
    expect(await titulaire(ficheLibre2)).toBeNull();

    // Le responsable lit la ligne du journal.
    const { data } = await resp.client
      .from("audit_log")
      .select("user_id, action, details")
      .eq("table_cible", "joueurs")
      .eq("ligne_id", ficheLibre)
      .eq("action", "modification")
      .contains("details", { fiche_choisie_par_le_joueur: true });
    expect(data).toHaveLength(1);
    expect((data ?? [])[0]?.user_id).toBe(joueur.identifiant);
  });

  it("le responsable garde la main : il délie, et le joueur ne choisit plus lui-même", async () => {
    const delier = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: ficheLibre,
      p_compte: null,
    });
    expect(delier.error).toBeNull();
    expect(await titulaire(ficheLibre)).toBeNull();

    // Un seul choix, pour de bon : plus de liste, et un refus s'il insiste.
    expect(await fichesVues(joueur)).toHaveLength(0);
    expect((await choisir(joueur, ficheLibre2)).error?.message).toContain("FICHE_INDISPONIBLE");
    expect(await titulaire(ficheLibre2)).toBeNull();

    // C'est le responsable qui le relie, comme avant (D34).
    const relier = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: ficheLibre2,
      p_compte: joueur.identifiant,
    });
    expect(relier.error).toBeNull();
  });
});
