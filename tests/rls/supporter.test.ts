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
 * Permissions des migrations 0017 (D86) et 0018 (D87) : l'espace supporter.
 *   · sans compte, plus rien depuis la 0018 (D87) ;
 *   · un supporter connecté lit SEULEMENT un club publié, par les fonctions supporter_* ;
 *   · aucune table du club ne lui est lisible ;
 *   · le responsable seul publie ; le joueur seul donne l'accord pour son nom,
 *     jamais avant 15 ans ;
 *   · un nom n'apparaît qu'avec cet accord.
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

/**
 * Une date de naissance il y a `ans` ans, plus `jours` jours, comptée depuis
 * aujourd'hui À PARIS, comme la base :
 * entre minuit et 1 h (2 h l'été), le jour UTC est encore la veille.
 */
function neIlYa(ans: number, jours = 0): string {
  const paris = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
  const date = new Date(`${paris}T12:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() - ans);
  date.setUTCDate(date.getUTCDate() + jours);
  return date.toISOString().slice(0, 10);
}

describe.skipIf(!PRET)("espace supporter (RLS, 0017 et 0018)", () => {
  let resp: Compte;
  /** Un compte qui n'est QUE supporter : il lit à la place de « sans compte » (D87). */
  let lecteur: Compte;
  let adulte: Compte;
  let jeune: Compte;
  let entr: Compte;
  let resp2: Compte;
  let club: string;
  let club2: string;
  let seniors: string;
  let ficheAdulte: string;
  let ficheSansAccord: string;
  let ficheJeune: string;
  let match: string;

  async function creerFiche(nom: string, naissance: string): Promise<string> {
    const { data, error } = await resp.client.rpc("creer_joueur", {
      p_club: club,
      p_prenom: "Essai",
      p_nom: nom,
      p_date_naissance: naissance,
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: null,
      p_equipe: seniors,
    });
    if (error !== null || typeof data !== "string") throw new Error(`fiche impossible : ${error?.message}`);
    return data;
  }

  async function relier(fiche: string, compte: Compte): Promise<void> {
    const { error } = await resp.client.rpc("rattacher_compte_au_joueur", { p_joueur: fiche, p_compte: compte.identifiant });
    if (error !== null) throw new Error(error.message);
  }

  beforeAll(async () => {
    resp = await creerCompte("p17-resp");
    adulte = await creerCompte("p17-adulte");
    jeune = await creerCompte("p17-jeune");
    entr = await creerCompte("p17-entr");
    resp2 = await creerCompte("p17-resp2");
    lecteur = await creerCompte("p17-lecteur");
    const devenu = await lecteur.client.rpc("devenir_supporter", { p_quinze_ans: true });
    if (devenu.error !== null) throw new Error(devenu.error.message);
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB SUPPORTER`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB SUPPORTER BIS`);
    seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(adulte, await inviter(resp, club, "joueur", seniors));
    await rejoindre(jeune, await inviter(resp, club, "joueur", seniors));
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));

    ficheAdulte = await creerFiche("Adulte", "1998-05-01");
    ficheSansAccord = await creerFiche("SansAccord", "1997-01-01");
    ficheJeune = await creerFiche("Jeune", neIlYa(15, 1));
    await relier(ficheAdulte, adulte);
    await relier(ficheJeune, jeune);

    const { data: evenement, error } = await resp.client
      .from("evenements")
      .insert({ club_id: club, equipe_id: seniors, type: "match", date: "2026-11-29", adversaire: "Adversaire", domicile: true })
      .select("id")
      .single<{ id: string }>();
    if (error !== null) throw new Error(error.message);
    match = evenement.id;
    // Le score ne se donne pas à la création (droits de la 0005) : il se saisit ensuite.
    const score = await resp.client.from("evenements").update({ score_pour: 3, score_contre: 0 }).eq("id", match);
    if (score.error !== null) throw new Error(score.error.message);
    const feuille = await resp.client.from("feuille_match").insert(
      [ficheAdulte, ficheSansAccord, ficheJeune].map((joueur) => ({
        club_id: club,
        evenement_id: match,
        joueur_id: joueur,
        titulaire: true,
        minute_entree: 0,
        buts: 1,
      }))
    );
    if (feuille.error !== null) throw new Error(feuille.error.message);
  }, 180_000);

  it("sans compte : plus rien, pas même un club publié (D87)", async () => {
    const anonyme = clientNeuf();
    for (const [fonction, parametres] of [
      ["supporter_clubs", {}],
      ["supporter_club", { p_club: club }],
      ["supporter_matchs", { p_club: club }],
      ["supporter_classements", { p_club: club }],
      ["supporter_joueurs", { p_club: club }],
      ["supporter_buteurs", { p_club: club }],
      ["supporter_actualites", { p_club: club }],
    ] as const) {
      const { error } = await anonyme.rpc(fonction, parametres);
      expect(error, fonction).not.toBeNull();
    }
  });

  it("un supporter : rien d'un club qui n'a pas publié, et aucune table du club en direct", async () => {
    const { data: clubs } = await lecteur.client.rpc("supporter_clubs");
    expect((clubs as { id: string }[]).some((c) => c.id === club)).toBe(false);
    for (const fonction of ["supporter_club", "supporter_matchs", "supporter_classements", "supporter_joueurs", "supporter_buteurs"]) {
      const { data, error } = await lecteur.client.rpc(fonction, { p_club: club });
      expect(error).toBeNull();
      expect(data).toHaveLength(0);
    }
    for (const table of ["clubs", "joueurs", "evenements", "feuille_match", "adhesions", "actualites"]) {
      const { data } = await lecteur.client.from(table).select("id");
      expect(data ?? [], table).toHaveLength(0);
    }
  });

  it("seul le responsable publie, et seulement avec le numéro d'affiliation du club", async () => {
    const sansNumero = await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: true });
    expect(sansNumero.error).not.toBeNull();
    const direct = await resp.client.from("clubs").update({ supporter_publie_le: "1900-01-01" }).eq("id", club).select("id");
    expect(direct.error).not.toBeNull();
    const numero = await resp.client.from("clubs").update({ numero_affiliation: "123456" }).eq("id", club).select("id");
    expect(numero.error).toBeNull();
    await validerClub(club, resp);
    for (const compte of [adulte, entr, resp2]) {
      const { error } = await compte.client.rpc("publier_espace_supporter", { p_club: club, p_publie: true });
      expect(error).not.toBeNull();
    }
    const anonyme = await clientNeuf().rpc("publier_espace_supporter", { p_club: club, p_publie: true });
    expect(anonyme.error).not.toBeNull();
    const { error } = await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: true });
    expect(error).toBeNull();
  });

  it("le joueur seul donne son accord ; jamais avant 15 ans ; personne ne l'écrit à sa place", async () => {
    expect((await adulte.client.rpc("accepter_nom_public", { p_joueur: ficheAdulte, p_accord: true })).error).toBeNull();
    expect((await jeune.client.rpc("accepter_nom_public", { p_joueur: ficheJeune, p_accord: true })).error).not.toBeNull();
    // Pas pour la fiche d'un autre.
    expect((await adulte.client.rpc("accepter_nom_public", { p_joueur: ficheSansAccord, p_accord: true })).error).not.toBeNull();
    // Ni sans compte.
    expect((await clientNeuf().rpc("accepter_nom_public", { p_joueur: ficheAdulte, p_accord: true })).error).not.toBeNull();
    const parLeClub = await resp.client
      .from("joueurs")
      .update({ nom_public_le: new Date().toISOString() })
      .eq("id", ficheSansAccord)
      .select("id");
    expect(parLeClub.error).not.toBeNull();
    const parLEntraineur = await entr.client
      .from("joueurs")
      .update({ nom_public_le: new Date().toISOString() })
      .eq("id", ficheSansAccord)
      .select("id");
    expect(parLEntraineur.error).not.toBeNull();
  });

  it("l'accord tombe si le staff change la date de naissance de la fiche", async () => {
    const { error } = await adulte.client.rpc("accepter_nom_public", { p_joueur: ficheAdulte, p_accord: true });
    expect(error).toBeNull();
    await resp.client.from("joueurs").update({ date_naissance: "1998-05-02" }).eq("id", ficheAdulte);
    const { data } = await lecteur.client.rpc("supporter_joueurs", { p_club: club });
    expect(data).toHaveLength(0);
    // Il redonne son accord ; puis le staff change le nom de la fiche : l'accord tombe aussi.
    expect((await adulte.client.rpc("accepter_nom_public", { p_joueur: ficheAdulte, p_accord: true })).error).toBeNull();
    await resp.client.from("joueurs").update({ nom: "Renomme" }).eq("id", ficheAdulte);
    const { data: apresNom } = await lecteur.client.rpc("supporter_joueurs", { p_club: club });
    expect(apresNom).toHaveLength(0);
    await resp.client.from("joueurs").update({ nom: "Adulte" }).eq("id", ficheAdulte);
    // Il redonne son accord, pour la suite.
    expect((await adulte.client.rpc("accepter_nom_public", { p_joueur: ficheAdulte, p_accord: true })).error).toBeNull();
  });

  it("un supporter lit le club publié : un seul nom, celui qui l'accepte", async () => {
    const supporter = lecteur.client;
    const { data: clubs } = await supporter.rpc("supporter_clubs");
    expect((clubs as { id: string }[]).some((c) => c.id === club)).toBe(true);
    const { data: matchs } = await supporter.rpc("supporter_matchs", { p_club: club });
    expect(matchs).toHaveLength(1);
    expect(Object.keys((matchs as Record<string, unknown>[])[0]!)).not.toContain("bilan");

    const { data: joueurs } = await supporter.rpc("supporter_joueurs", { p_club: club });
    expect((joueurs as { nom: string }[]).map((j) => j.nom)).toEqual(["Adulte"]);
    expect(Object.keys((joueurs as Record<string, unknown>[])[0]!)).not.toContain("date_naissance");

    const { data: buteurs } = await supporter.rpc("supporter_buteurs", { p_club: club });
    const lignes = buteurs as { nom: string | null; buts: number }[];
    expect(lignes.filter((b) => b.nom !== null).map((b) => b.nom)).toEqual(["Adulte"]);
    expect(lignes.find((b) => b.nom === null)?.buts).toBe(2);

    // Le club 2, lui, n'a rien publié.
    const { data: rien } = await supporter.rpc("supporter_matchs", { p_club: club2 });
    expect(rien).toHaveLength(0);
  });

  it("retirer l'accord, puis dépublier : tout disparaît aussitôt", async () => {
    expect((await adulte.client.rpc("accepter_nom_public", { p_joueur: ficheAdulte, p_accord: false })).error).toBeNull();
    const supporter = lecteur.client;
    const { data: joueurs } = await supporter.rpc("supporter_joueurs", { p_club: club });
    expect(joueurs).toHaveLength(0);
    const { data: buteurs } = await supporter.rpc("supporter_buteurs", { p_club: club });
    expect((buteurs as { nom: string | null }[]).every((b) => b.nom === null)).toBe(true);

    expect((await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: false })).error).toBeNull();
    const { data: matchs } = await supporter.rpc("supporter_matchs", { p_club: club });
    expect(matchs).toHaveLength(0);
  });
});
