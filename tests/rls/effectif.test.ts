import { beforeAll, describe, expect, it } from "vitest";

import {
  avertirEnAttente,
  colonneExiste,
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
 * Permissions de la migration 0010 (D67 à D71), chacune en positif ET en
 * négatif : compositions, notes sur 99, état du joueur, archivage.
 * En attente tant que la 0010 n'est pas jouée.
 */

const PRET = CONFIGURE ? await colonneExiste("joueurs", "archive_le") : false;

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0010_effectif_refonte.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

async function creerFiche(compte: Compte, clubId: string, equipeId: string, nom: string, postes = ["milieu"]): Promise<string> {
  const { data, error } = await compte.client.rpc("creer_joueur", {
    p_club: clubId,
    p_prenom: "Essai",
    p_nom: nom,
    p_date_naissance: "1999-05-05",
    p_postes: postes,
    p_pied_fort: "droit",
    p_numero: null,
    p_equipe: equipeId,
  });
  if (error !== null || typeof data !== "string") throw new Error(`fiche impossible : ${error?.message}`);
  return data;
}

describe.skipIf(!PRET)("module Effectif refondu (RLS, 0010)", () => {
  let resp: Compte;
  let entrSeniors: Compte;
  let entrReserve: Compte;
  let joueur: Compte;
  let resp2: Compte;
  let club: string;
  let seniors: string;
  let reserve: string;
  let fiches: string[];
  let ficheReserve: string;
  let ficheJoueur: string;

  beforeAll(async () => {
    resp = await creerCompte("p10-resp");
    entrSeniors = await creerCompte("p10-entr-s");
    entrReserve = await creerCompte("p10-entr-r");
    joueur = await creerCompte("p10-joueur");
    resp2 = await creerCompte("p10-resp2");

    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB EFFECTIF 10`);
    await creerClub(resp2, `${PREFIXE_ESSAI} CLUB EFFECTIF 10 BIS`);
    seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    reserve = await equipeDeCategorie(resp, club, "reserve");
    await rejoindre(entrSeniors, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(entrReserve, await inviter(resp, club, "entraineur", reserve));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));

    fiches = [];
    for (let index = 0; index < 12; index += 1) {
      fiches.push(await creerFiche(resp, club, seniors, `Senior${index}`, index === 0 ? ["gardien"] : ["milieu"]));
    }
    ficheReserve = await creerFiche(resp, club, reserve, "Reserve0");
    ficheJoueur = fiches[1]!;
    const { error } = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: ficheJoueur,
      p_compte: joueur.identifiant,
    });
    if (error !== null) throw new Error(error.message);
  }, 180_000);

  function lignes(nombreTitulaires: number) {
    return fiches.map((id, index) =>
      index < nombreTitulaires
        ? { joueur: id, statut: "titulaire", emplacement: index }
        : { joueur: id, statut: "remplacant", emplacement: null }
    );
  }

  it("l'entraîneur de l'équipe enregistre sa composition, et la relit", async () => {
    const { error } = await entrSeniors.client.rpc("enregistrer_composition", {
      p_equipe: seniors,
      p_formation: "4-3-3",
      p_capitaine: fiches[3],
      p_lignes: lignes(11),
    });
    expect(error).toBeNull();
    const { data } = await entrSeniors.client.from("compositions").select("formation, capitaine_id").eq("equipe_id", seniors);
    expect(data).toEqual([{ formation: "4-3-3", capitaine_id: fiches[3] }]);
  });

  it("refuse l'entraîneur d'une autre équipe, un autre club, un joueur", async () => {
    for (const compte of [entrReserve, resp2, joueur]) {
      const { error } = await compte.client.rpc("enregistrer_composition", {
        p_equipe: seniors,
        p_formation: "4-4-2",
        p_capitaine: null,
        p_lignes: lignes(11),
      });
      expect(error?.message, compte.email).toContain("ACCES_REFUSE");
    }
  });

  it("refuse les compositions invalides, sans rien écrire", async () => {
    const cas = [
      { p_formation: "4-3-3", p_capitaine: null, p_lignes: [...lignes(11), { joueur: fiches[0], statut: "remplacant", emplacement: null }] },
      { p_formation: "4-3-3", p_capitaine: null, p_lignes: lignes(12).map((l, i) => (i === 11 ? { ...l, emplacement: 10 } : l)) },
      { p_formation: "4-3-3", p_capitaine: fiches[11], p_lignes: lignes(11) },
      { p_formation: "2-2-6", p_capitaine: null, p_lignes: lignes(11) },
      { p_formation: "4-3-3", p_capitaine: null, p_lignes: null },
    ];
    for (const entree of cas) {
      const { error } = await entrSeniors.client.rpc("enregistrer_composition", { p_equipe: seniors, ...entree });
      expect(error?.message).toContain("COMPOSITION_INVALIDE");
    }
    const { error } = await entrSeniors.client.rpc("enregistrer_composition", {
      p_equipe: seniors,
      p_formation: "4-3-3",
      p_capitaine: null,
      p_lignes: [...lignes(11), { joueur: ficheReserve, statut: "reserviste", emplacement: null }],
    });
    expect(error?.message).toContain("JOUEUR_NON_ELIGIBLE");
    // La composition enregistrée plus haut est intacte.
    const { data } = await resp.client.from("composition_joueurs").select("joueur_id").eq("club_id", club);
    expect(data).toHaveLength(12);
  });

  it("personne n'écrit directement dans les compositions ; joueur et autre club ne les lisent pas", async () => {
    const ecriture = await resp.client.from("composition_joueurs").delete().eq("club_id", club).select("id");
    expect(ecriture.error ?? (ecriture.data ?? []).length === 0).toBeTruthy();
    for (const compte of [joueur, resp2, entrReserve]) {
      const { data } = await compte.client.from("compositions").select("id").eq("equipe_id", seniors);
      expect(data ?? [], compte.email).toHaveLength(0);
    }
  });

  it("notes : le staff note, le joueur et un autre club non ; bornes et historique", async () => {
    const ok = await entrSeniors.client
      .from("notes_joueur")
      .insert([
        { club_id: club, joueur_id: ficheJoueur, attribut: "rapidite", note: 70, evalue_le: "2026-10-01" },
        { club_id: club, joueur_id: ficheJoueur, attribut: "rapidite", note: 74, evalue_le: "2026-11-01" },
        // Un envoi groupé remplit une colonne absente par NULL, pas par sa valeur
        // par défaut : on donne la date à chaque ligne, comme l'application.
        { club_id: club, joueur_id: ficheJoueur, attribut: "gestes_techniques", note: 4, evalue_le: "2026-11-01" },
      ])
      .select("id, auteur_id");
    expect(ok.error).toBeNull();
    expect(ok.data?.[0]?.auteur_id).toBe(entrSeniors.identifiant);

    for (const [compte, note] of [
      [joueur, { attribut: "generale", note: 99 }],
      [resp2, { attribut: "generale", note: 50 }],
      [entrReserve, { attribut: "generale", note: 50 }],
    ] as const) {
      const { error } = await compte.client.from("notes_joueur").insert({ club_id: club, joueur_id: ficheJoueur, ...note });
      expect(error, compte.email).not.toBeNull();
    }
    for (const mauvaise of [
      { attribut: "gestes_techniques", note: 6 },
      { attribut: "generale", note: 100 },
      { attribut: "generale", note: 0 },
      { attribut: "inconnu", note: 50 },
      { attribut: "generale", note: 50, evalue_le: "2099-01-01" },
    ]) {
      const { error } = await entrSeniors.client.from("notes_joueur").insert({ club_id: club, joueur_id: ficheJoueur, ...mauvaise });
      expect(error, JSON.stringify(mauvaise)).not.toBeNull();
    }

    // Le joueur lit SES notes, avec la précédente ; un autre club rien.
    const { data } = await joueur.client.from("v_notes_actuelles").select("attribut, note, note_precedente").eq("joueur_id", ficheJoueur).eq("attribut", "rapidite");
    expect(data).toEqual([{ attribut: "rapidite", note: 74, note_precedente: 70 }]);
    const autre = await resp2.client.from("notes_joueur").select("id").eq("joueur_id", ficheJoueur);
    expect(autre.data ?? []).toHaveLength(0);
  });

  it("état et archivage : le staff de l'équipe oui, les autres non ; l'archivé sort de la composition", async () => {
    const refus = await entrReserve.client.from("joueurs").update({ forme: 4 }).eq("id", fiches[3]).select("id");
    expect(refus.data ?? []).toHaveLength(0);
    const parLeJoueur = await joueur.client.from("joueurs").update({ moral: 5 }).eq("id", ficheJoueur).select("id");
    expect(parLeJoueur.data ?? []).toHaveLength(0);

    const accepte = await entrSeniors.client
      .from("joueurs")
      .update({ forme: 4, disponibilite: "blesse", reprise_prevue: "2026-12-20" })
      .eq("id", fiches[3])
      .select("etat_maj_le");
    expect(accepte.data?.[0]?.etat_maj_le).not.toBeNull();

    const repriseSeule = await entrSeniors.client.from("joueurs").update({ disponibilite: null }).eq("id", fiches[3]).select("id");
    expect(repriseSeule.error).not.toBeNull();

    // Archiver le capitaine le retire de la composition et lui ôte le brassard.
    const archive = await entrSeniors.client.from("joueurs").update({ archive_le: new Date().toISOString() }).eq("id", fiches[3]).select("id");
    expect(archive.data).toHaveLength(1);
    const { data: compo } = await entrSeniors.client.from("compositions").select("capitaine_id").eq("equipe_id", seniors);
    expect(compo?.[0]?.capitaine_id).toBeNull();
    const { data: lignesRestantes } = await entrSeniors.client.from("composition_joueurs").select("joueur_id").eq("joueur_id", fiches[3]);
    expect(lignesRestantes ?? []).toHaveLength(0);
  });

  it("une licence ne sert qu'une fois par club, majuscules comprises ; création complète atomique", async () => {
    const premiere = await resp.client.from("joueurs").update({ numero_licence: "LIC-4242" }).eq("id", fiches[4]).select("id");
    expect(premiere.error).toBeNull();
    const doublon = await resp.client.from("joueurs").update({ numero_licence: "lic-4242" }).eq("id", fiches[5]).select("id");
    expect(doublon.error?.message).toContain("joueur_licence_unique_dans_le_club");

    // Le reste refusé (licence en double) : la fiche n'est pas créée à moitié.
    const avant = await resp.client.from("joueurs").select("id", { count: "exact", head: true }).eq("club_id", club);
    const { error } = await resp.client.rpc("creer_joueur_complet", {
      p_club: club,
      p_prenom: "Essai",
      p_nom: "Atomique",
      p_date_naissance: "2000-01-01",
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: null,
      p_equipe: seniors,
      p_reste: { numero_licence: "LIC-4242" },
    });
    expect(error).not.toBeNull();
    const apres = await resp.client.from("joueurs").select("id", { count: "exact", head: true }).eq("club_id", club);
    expect(apres.count).toBe(avant.count);
  });
});
