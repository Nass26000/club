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
  type Compte,
} from "./aide";

/**
 * Permissions de la migration 0017 (D86) : l'espace supporter.
 *   · sans compte, on lit SEULEMENT un club publié, par les fonctions supporter_* ;
 *   · aucune table n'est lisible sans compte ;
 *   · le responsable seul publie ; le joueur seul donne l'accord pour son nom,
 *     jamais avant 15 ans ;
 *   · un nom n'apparaît qu'avec cet accord.
 * En attente tant que la 0017 n'est pas jouée.
 */

async function fonctionsSupporterPretes(): Promise<boolean> {
  if (!CONFIGURE) return false;
  const { error } = await clientNeuf().rpc("supporter_clubs");
  return error === null;
}

const PRET = await fonctionsSupporterPretes();

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0017_espace_supporter.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

/** Une date de naissance il y a `ans` ans, moins `jours` jours. */
function neIlYa(ans: number, jours = 0): string {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - ans);
  date.setUTCDate(date.getUTCDate() + jours);
  return date.toISOString().slice(0, 10);
}

describe.skipIf(!PRET)("espace supporter (RLS, 0017)", () => {
  let resp: Compte;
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

  it("sans compte : rien d'un club qui n'a pas publié, et aucune table en direct", async () => {
    const anonyme = clientNeuf();
    const { data: clubs } = await anonyme.rpc("supporter_clubs");
    expect((clubs as { id: string }[]).some((c) => c.id === club)).toBe(false);
    for (const fonction of ["supporter_club", "supporter_matchs", "supporter_classements", "supporter_joueurs", "supporter_buteurs"]) {
      const { data, error } = await anonyme.rpc(fonction, { p_club: club });
      expect(error).toBeNull();
      expect(data).toHaveLength(0);
    }
    for (const table of ["clubs", "joueurs", "evenements", "feuille_match"]) {
      const { data } = await anonyme.from(table).select("id");
      expect(data ?? []).toHaveLength(0);
    }
  });

  it("seul le responsable publie, et seulement avec le numéro d'affiliation du club", async () => {
    const sansNumero = await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: true });
    expect(sansNumero.error).not.toBeNull();
    const direct = await resp.client.from("clubs").update({ supporter_publie_le: "1900-01-01" }).eq("id", club).select("id");
    expect(direct.error).not.toBeNull();
    const numero = await resp.client.from("clubs").update({ numero_affiliation: "123456" }).eq("id", club).select("id");
    expect(numero.error).toBeNull();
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
    const { data } = await clientNeuf().rpc("supporter_joueurs", { p_club: club });
    expect(data).toHaveLength(0);
    // Il redonne son accord ; puis le staff change le nom de la fiche : l'accord tombe aussi.
    expect((await adulte.client.rpc("accepter_nom_public", { p_joueur: ficheAdulte, p_accord: true })).error).toBeNull();
    await resp.client.from("joueurs").update({ nom: "Renomme" }).eq("id", ficheAdulte);
    const { data: apresNom } = await clientNeuf().rpc("supporter_joueurs", { p_club: club });
    expect(apresNom).toHaveLength(0);
    await resp.client.from("joueurs").update({ nom: "Adulte" }).eq("id", ficheAdulte);
    // Il redonne son accord, pour la suite.
    expect((await adulte.client.rpc("accepter_nom_public", { p_joueur: ficheAdulte, p_accord: true })).error).toBeNull();
  });

  it("sans compte, on lit le club publié : un seul nom, celui qui l'accepte", async () => {
    const anonyme = clientNeuf();
    const { data: clubs } = await anonyme.rpc("supporter_clubs");
    expect((clubs as { id: string }[]).some((c) => c.id === club)).toBe(true);
    const { data: matchs } = await anonyme.rpc("supporter_matchs", { p_club: club });
    expect(matchs).toHaveLength(1);
    expect(Object.keys((matchs as Record<string, unknown>[])[0]!)).not.toContain("bilan");

    const { data: joueurs } = await anonyme.rpc("supporter_joueurs", { p_club: club });
    expect((joueurs as { nom: string }[]).map((j) => j.nom)).toEqual(["Adulte"]);
    expect(Object.keys((joueurs as Record<string, unknown>[])[0]!)).not.toContain("date_naissance");

    const { data: buteurs } = await anonyme.rpc("supporter_buteurs", { p_club: club });
    const lignes = buteurs as { nom: string | null; buts: number }[];
    expect(lignes.filter((b) => b.nom !== null).map((b) => b.nom)).toEqual(["Adulte"]);
    expect(lignes.find((b) => b.nom === null)?.buts).toBe(2);

    // Le club 2, lui, n'a rien publié.
    const { data: rien } = await anonyme.rpc("supporter_matchs", { p_club: club2 });
    expect(rien).toHaveLength(0);
  });

  it("retirer l'accord, puis dépublier : tout disparaît aussitôt", async () => {
    expect((await adulte.client.rpc("accepter_nom_public", { p_joueur: ficheAdulte, p_accord: false })).error).toBeNull();
    const anonyme = clientNeuf();
    const { data: joueurs } = await anonyme.rpc("supporter_joueurs", { p_club: club });
    expect(joueurs).toHaveLength(0);
    const { data: buteurs } = await anonyme.rpc("supporter_buteurs", { p_club: club });
    expect((buteurs as { nom: string | null }[]).every((b) => b.nom === null)).toBe(true);

    expect((await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: false })).error).toBeNull();
    const { data: matchs } = await anonyme.rpc("supporter_matchs", { p_club: club });
    expect(matchs).toHaveLength(0);
  });
});
