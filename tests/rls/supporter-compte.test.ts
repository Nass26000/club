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
  publicationPossible,
  rejoindre,
  tableExiste,
  validerClub,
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

const PRET = CONFIGURE && (await tableExiste("supporters")) && (await publicationPossible());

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
    await validerClub(club, resp);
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
    await validerClub(club, resp);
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

  // D96 (0022) : l'écriture des actus est rouverte au staff. Tant que la 0022
  // n'est pas jouée, la base refuse tout (permission denied) : on attend.
  let ecritureOuverte = false;

  it("les actus (D96, 0022) : le staff écrit ; ni le joueur, ni le supporter, ni un autre club, ni un e-mail ou un téléphone", async (contexte) => {
    const publiee = await resp.client
      .from("actualites")
      .insert({
        club_id: club,
        titre: "Victoire",
        texte: "Bravo au groupe.",
        publie_le: new Date().toISOString(),
      })
      .select("id");
    if (publiee.error !== null && /permission denied/iu.test(publiee.error.message)) {
      avertirEnAttente("la migration 0022_actus_ecrites.sql n'a pas encore été jouée");
      contexte.skip();
    }
    expect(publiee.error).toBeNull();
    ecritureOuverte = true;
    const brouillon = await entr.client
      .from("actualites")
      .insert({ club_id: club, titre: "Brouillon", texte: "Pas encore." })
      .select("id");
    expect(brouillon.error).toBeNull();

    const refusees = [
      [joueur, club, "Joueur", "Non"],
      [fan, club, "Fan", "Non"],
      [resp2, club, "Intrus", "Non"],
      [resp, club2, "Intrus", "Non"],
      [entr, club, "Contact", "Appeler le 06 12 34 56 78"],
      [resp, club, "Contact", "Écrire à coach@club.fr"],
    ] as const;
    for (const [compte, clubVise, titre, texte] of refusees) {
      const essai = await compte.client
        .from("actualites")
        .insert({ club_id: clubVise, titre, texte, publie_le: new Date().toISOString() })
        .select("id");
      expect(essai.error, `${titre} : ${texte}`).not.toBeNull();
    }
  });

  it("les actus (D96) : un joueur ne lit que les publiées ; ni lui, ni un supporter, ni un autre club ne modifient ou suppriment", async (contexte) => {
    if (!ecritureOuverte) contexte.skip();
    const { data: duStaff } = await entr.client
      .from("actualites")
      .select("titre")
      .eq("club_id", club);
    expect((duStaff ?? []).map((a: { titre: string }) => a.titre).sort()).toEqual([
      "Brouillon",
      "Victoire",
    ]);
    const { data: duJoueur } = await joueur.client
      .from("actualites")
      .select("id, titre")
      .eq("club_id", club);
    expect((duJoueur ?? []).map((a: { titre: string }) => a.titre)).toEqual(["Victoire"]);
    const victoire = (duJoueur as { id: string }[])[0]!.id;
    expect(
      (await resp2.client.from("actualites").select("id").eq("club_id", club)).data ?? []
    ).toHaveLength(0);

    for (const compte of [joueur, fan, resp2]) {
      const modif = await compte.client
        .from("actualites")
        .update({ titre: "Piraté" })
        .eq("id", victoire)
        .select("id");
      expect(modif.error !== null || (modif.data ?? []).length === 0).toBe(true);
      const suppr = await compte.client
        .from("actualites")
        .delete()
        .eq("id", victoire)
        .select("id");
      expect(suppr.error !== null || (suppr.data ?? []).length === 0).toBe(true);
    }
    const { data: intacte } = await resp.client
      .from("actualites")
      .select("titre")
      .eq("id", victoire)
      .single<{ titre: string }>();
    expect(intacte?.titre).toBe("Victoire");
  });

  it("le supporter (D96) lit les actus publiées seulement, par la fonction, jamais la table", async (contexte) => {
    if (!ecritureOuverte) contexte.skip();
    // Une actu publiée puis archivée : plus lisible par les supporters.
    const ancienne = await resp.client
      .from("actualites")
      .insert({
        club_id: club,
        titre: "Ancienne",
        texte: "Archivée.",
        publie_le: new Date().toISOString(),
      })
      .select("id")
      .single<{ id: string }>();
    expect(ancienne.error).toBeNull();
    const archive = await resp.client
      .from("actualites")
      .update({ archive_le: new Date().toISOString() })
      .eq("id", ancienne.data!.id)
      .select("id");
    expect(archive.data ?? []).toHaveLength(1);
    const { data } = await fan2.client.rpc("supporter_actualites", { p_club: club });
    expect((data as { titre: string }[]).map((actu) => actu.titre)).toEqual(["Victoire"]);
    expect((await fan2.client.from("actualites").select("id")).data ?? []).toHaveLength(0);
    // Le staff efface son actu : le journal garde la trace, la ligne disparaît.
    const effacee = await entr.client
      .from("actualites")
      .delete()
      .eq("id", ancienne.data!.id)
      .select("id");
    expect(effacee.data ?? []).toHaveLength(1);
    // Le journal garde la trace : création et suppression, lues par le responsable.
    const { data: journal } = await resp.client
      .from("audit_log")
      .select("action")
      .eq("table_cible", "actualites")
      .eq("ligne_id", ancienne.data!.id);
    const actions = ((journal ?? []) as { action: string }[]).map((ligne) => ligne.action);
    expect(actions).toContain("creation");
    expect(actions).toContain("suppression");
    // Un compte qui n'est pas supporter ne lit rien par la fonction.
    for (const compte of [resp2, joueur]) {
      const { data: rien } = await compte.client.rpc("supporter_actualites", { p_club: club });
      expect(rien ?? []).toHaveLength(0);
    }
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
    // Ni les actus écrites (D96) : la fonction exige un club publié.
    const { data: actus } = await fan2.client.rpc("supporter_actualites", { p_club: club });
    expect(actus ?? []).toHaveLength(0);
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
