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
 * Permissions de la migration 0018 (D87) : le compte supporter et les actus.
 *   · un supporter a SA ligne, lisible par lui seul, écrite seulement par les
 *     fonctions (case 15 ans obligatoire, club publié seulement) ;
 *   · il ne devient jamais membre du club ;
 *   · les actus : écrites par le responsable et les entraîneurs, jamais par un
 *     joueur ni un supporter ; lues par les supporters une fois publiées ;
 *   · supprimer son compte : seulement un compte qui n'est QUE supporter.
 * En attente tant que la 0018 n'est pas jouée.
 */

const PRET = CONFIGURE && (await tableExiste("supporters"));

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0018_supporter_compte.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

describe.skipIf(!PRET)("compte supporter et actus (RLS, 0018)", () => {
  let resp: Compte;
  let entr: Compte;
  let joueur: Compte;
  let fan: Compte;
  let fan2: Compte;
  let resp2: Compte;
  let club: string;
  let club2: string;

  beforeAll(async () => {
    resp = await creerCompte("p18-resp");
    entr = await creerCompte("p18-entr");
    joueur = await creerCompte("p18-joueur");
    fan = await creerCompte("p18-fan");
    fan2 = await creerCompte("p18-fan2");
    resp2 = await creerCompte("p18-resp2");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB ACTUS`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB ACTUS 2`);
    const seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
  });

  it("sans compte : ni la table des supporters, ni les actus, ni devenir supporter", async () => {
    const anonyme = clientNeuf();
    expect((await anonyme.rpc("supporter_actualites", { p_club: club })).error).not.toBeNull();
    expect((await anonyme.from("supporters").select("user_id")).error).not.toBeNull();
    expect((await anonyme.from("actualites").select("id")).error).not.toBeNull();
    expect(
      (await anonyme.rpc("devenir_supporter", { p_quinze_ans: true })).error
    ).not.toBeNull();
  });

  it("la case « 15 ans ou plus » est obligatoire, et la ligne s'écrit par la fonction seulement", async () => {
    expect(
      (await fan.client.rpc("devenir_supporter", { p_quinze_ans: false })).error?.message
    ).toContain("supporter_trop_jeune");
    expect((await fan.client.rpc("suivre_club", { p_club: null })).error).not.toBeNull();
    expect(
      (await fan.client.rpc("devenir_supporter", { p_quinze_ans: true })).error
    ).toBeNull();
    expect(
      (await fan2.client.rpc("devenir_supporter", { p_quinze_ans: true })).error
    ).toBeNull();

    const direct = await fan.client
      .from("supporters")
      .update({ club_id: club })
      .eq("user_id", fan.identifiant)
      .select("user_id");
    expect(direct.error).not.toBeNull();
    const pourUnAutre = await fan.client
      .from("supporters")
      .insert({ user_id: joueur.identifiant, quinze_ans_le: new Date().toISOString() });
    expect(pourUnAutre.error).not.toBeNull();
  });

  it("un compte qui n'est pas supporter ne lit rien par les fonctions du supporter", async () => {
    expect(
      (
        await resp.client
          .from("clubs")
          .update({ numero_affiliation: "654321" })
          .eq("id", club)
          .select("id")
      ).error
    ).toBeNull();
    expect(
      (await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: true }))
        .error
    ).toBeNull();
    for (const compte of [resp2, joueur]) {
      const { data } = await compte.client.rpc("supporter_clubs");
      expect(data ?? []).toHaveLength(0);
      const { data: matchs } = await compte.client.rpc("supporter_matchs", { p_club: club });
      expect(matchs ?? []).toHaveLength(0);
    }
    const { data: clubs } = await fan.client.rpc("supporter_clubs");
    expect((clubs as { id: string }[]).some((c) => c.id === club)).toBe(true);
    expect(
      (await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: false }))
        .error
    ).toBeNull();
  });

  it("chacun ne voit que sa ligne", async () => {
    const { data } = await fan.client.from("supporters").select("user_id");
    expect((data ?? []).map((ligne: { user_id: string }) => ligne.user_id)).toEqual([
      fan.identifiant,
    ]);
    const parLeClub = await resp.client.from("supporters").select("user_id");
    expect(parLeClub.data ?? []).toHaveLength(0);
  });

  it("on ne suit qu'un club publié", async () => {
    expect((await fan.client.rpc("suivre_club", { p_club: club })).error).not.toBeNull();
    expect(
      (
        await resp.client
          .from("clubs")
          .update({ numero_affiliation: "654321" })
          .eq("id", club)
          .select("id")
      ).error
    ).toBeNull();
    expect(
      (await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: true }))
        .error
    ).toBeNull();
    expect((await fan.client.rpc("suivre_club", { p_club: club })).error).toBeNull();
    const { data } = await fan.client
      .from("supporters")
      .select("club_id")
      .single<{ club_id: string }>();
    expect(data?.club_id).toBe(club);
    // Suivre n'est pas adhérer : aucune table du club ne s'ouvre.
    expect((await fan.client.from("adhesions").select("id")).data ?? []).toHaveLength(0);
    expect((await fan.client.from("joueurs").select("id")).data ?? []).toHaveLength(0);
  });

  it("plus personne n'écrit d'actu, et les supporters n'en lisent plus d'écrite (D88, 0019)", async (contexte) => {
    const essai = await resp.client
      .from("actualites")
      .insert({
        club_id: club,
        titre: "Essai",
        texte: "Essai",
        publie_le: new Date().toISOString(),
      })
      .select("id");
    if (essai.error === null) {
      // La 0019 n'est pas encore jouée : on range l'essai et on attend.
      for (const ligne of (essai.data ?? []) as { id: string }[]) {
        await resp.client.from("actualites").delete().eq("id", ligne.id);
      }
      avertirEnAttente("la migration 0019_actus_automatiques.sql n'a pas encore été jouée");
      contexte.skip();
    }
    expect(essai.error).not.toBeNull();
    for (const compte of [resp, entr, joueur, fan]) {
      const ecrire = await compte.client
        .from("actualites")
        .insert({
          club_id: club,
          titre: "Non",
          texte: "Non",
          publie_le: new Date().toISOString(),
        })
        .select("id");
      expect(ecrire.error).not.toBeNull();
      const modifier = await compte.client
        .from("actualites")
        .update({ titre: "Non" })
        .eq("club_id", club)
        .select("id");
      // La base refuse avant même de chercher des lignes (permission denied).
      expect(modifier.error?.code).toBe("42501");
      const effacer = await compte.client
        .from("actualites")
        .delete()
        .eq("club_id", club)
        .select("id");
      expect(effacer.error?.code).toBe("42501");
    }
    // Pas davantage dans son propre club : la fermeture vaut pour tous les clubs.
    const chezLui = await resp2.client
      .from("actualites")
      .insert({
        club_id: club2,
        titre: "Non",
        texte: "Non",
        publie_le: new Date().toISOString(),
      })
      .select("id");
    expect(chezLui.error).not.toBeNull();
    expect(
      (await fan2.client.rpc("supporter_actualites", { p_club: club })).error
    ).not.toBeNull();
  });

  it("le club se retire : son supporter ne lit plus rien", async () => {
    const { data: avant } = await fan2.client.rpc("supporter_clubs");
    expect((avant as { id: string }[]).some((c) => c.id === club)).toBe(true);
    expect(
      (await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: false }))
        .error
    ).toBeNull();
    const { data: matchs } = await fan2.client.rpc("supporter_matchs", { p_club: club });
    expect(matchs ?? []).toHaveLength(0);
    const { data: apres } = await fan2.client.rpc("supporter_clubs");
    expect((apres as { id: string }[]).some((c) => c.id === club)).toBe(false);
  });

  it("supprimer son compte : refusé à un membre du club, accepté pour un compte supporter", async () => {
    expect(
      (await joueur.client.rpc("devenir_supporter", { p_quinze_ans: true })).error
    ).toBeNull();
    expect(
      (await joueur.client.rpc("supprimer_mon_compte_supporter")).error?.message
    ).toContain("compte_membre");
    expect((await resp.client.rpc("supprimer_mon_compte_supporter")).error).not.toBeNull();

    expect((await fan2.client.rpc("supprimer_mon_compte_supporter")).error).toBeNull();
    // Le compte n'existe plus : le service d'authentification ne le connaît plus,
    // et son jeton, encore valable quelques minutes, ne lit plus rien.
    expect((await fan2.client.auth.getUser()).error).not.toBeNull();
    const { data: apres } = await fan2.client.rpc("supporter_clubs");
    expect(apres ?? []).toHaveLength(0);
  });
});
