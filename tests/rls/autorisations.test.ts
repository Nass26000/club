import { randomUUID } from "node:crypto";

import { beforeAll, describe, expect, it } from "vitest";

import { aujourdhuiAParis } from "@/lib/joueurs/composition";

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
 * Permissions de la migration 0025 (D104) : les Autorisations.
 *   · `modules_fermes` : le responsable SEUL lit, ferme et rouvre ; jamais
 *     modifiée ; rien pour `anon` ; aucun club ne voit ni ne touche les cases
 *     d'un autre ; chaque geste est journalisé ;
 *   · `module_ouvert` / `mes_modules_fermes` / `module_ferme` : ne parlent
 *     que de la personne connectée, et de son club ;
 *   · un module fermé bloque ses tables (règles restrictives) et ses
 *     fonctions `security definer` (tactiques, classement de la Quête), par
 *     la colonne qui donne le droit : un entraîneur qui est aussi joueur ne
 *     contourne rien par son autre rôle ; chacun garde le droit d'effacer ce
 *     qu'il a écrit et de se retirer du classement (RGPD) ;
 *   · un onglet fermé au supporter ne rend plus rien par `supporter_*`.
 * Chaque refus est précédé de son contrôle positif (module ouvert : ça marche).
 * En attente tant que la 0025 n'est pas jouée.
 */

const PRET = CONFIGURE && (await tableExiste("modules_fermes")) && (await publicationPossible());

if (!CONFIGURE) {
  avertirEnAttente("le projet Supabase « dev » n'est pas configuré");
} else if (!PRET) {
  avertirEnAttente(
    "la migration 0025_autorisations_modules.sql n'a pas encore été jouée (docs/APPLIQUER-UNE-MIGRATION.md)"
  );
}

const ROLES_TACTIQUE = { "0": { role: "gardien", objectif: "equilibre" } };

function tactique(equipe: string, nom: string) {
  return {
    p_id: null,
    p_equipe: equipe,
    p_nom: nom,
    p_preselection: null,
    p_dispositif: "4-3-3",
    p_style: "equilibre",
    p_approche: "moyenne",
    p_consignes: [],
    p_roles: ROLES_TACTIQUE,
    p_activer: false,
  };
}

function exercice(club: string, titre: string) {
  return {
    club_id: club,
    titre,
    categorie: "technique",
    duree_min: 10,
    joueurs_min: 4,
    joueurs_max: 8,
    intensite: "basse",
    deroulement: "Étape 1",
  };
}

function ligneClassement(equipe: string, estNous = false) {
  return { equipe, estNous, points: 9, joues: 3, gagnes: 3, nuls: 0, perdus: 0, butsPour: 6, butsContre: 1 };
}

/** Le nombre de lignes rendues (0 si refus). */
function nombre(reponse: { data: unknown }): number {
  return Array.isArray(reponse.data) ? reponse.data.length : 0;
}

describe.skipIf(!PRET)("autorisations des modules (RLS, 0025)", () => {
  let resp: Compte;
  let entr: Compte;
  let joueur: Compte;
  /** Entraîneur des seniors ET joueur du club (deux adhésions). */
  let entrJoueur: Compte;
  let fan: Compte;
  let resp2: Compte;
  let club: string;
  /** Le club de resp2 : publié, mais le fan ne le suit pas. */
  let club2: string;
  /** Un autre club de resp2 : jamais publié. */
  let club3: string;
  let seniors: string;
  let ficheJoueur: string;

  async function fermer(compte: Compte, clubId: string, module: string, role: string) {
    return compte.client.from("modules_fermes").insert({ club_id: clubId, module, role });
  }

  async function rouvrir(compte: Compte, clubId: string, module: string, role: string) {
    return compte.client
      .from("modules_fermes")
      .delete()
      .eq("club_id", clubId)
      .eq("module", module)
      .eq("role", role)
      .select("id");
  }

  beforeAll(async () => {
    resp = await creerCompte("p25-resp");
    entr = await creerCompte("p25-entr");
    joueur = await creerCompte("p25-joueur");
    fan = await creerCompte("p25-fan");
    resp2 = await creerCompte("p25-resp2");
    entrJoueur = await creerCompte("p25-entr-joueur");
    club = await creerClub(resp, `${PREFIXE_ESSAI} CLUB AUTORISATIONS`);
    club2 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB AUTORISATIONS 2`);
    club3 = await creerClub(resp2, `${PREFIXE_ESSAI} CLUB AUTORISATIONS 3`);
    seniors = await equipeDeCategorie(resp, club, "seniors_r3");
    await rejoindre(entr, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(joueur, await inviter(resp, club, "joueur", seniors));
    await rejoindre(entrJoueur, await inviter(resp, club, "entraineur", seniors));
    await rejoindre(entrJoueur, await inviter(resp, club, "joueur", seniors));

    // Le club publie son espace supporter (affiliation exigée), avec une fiche
    // remplie ; le fan le suit.
    const fiche = await resp.client
      .from("clubs")
      .update({ numero_affiliation: "999000025", ligue: "Ligue d'essai", couleurs: "Vert et noir" })
      .eq("id", club);
    if (fiche.error !== null) throw new Error(fiche.error.message);
    await resp.client.from("club_stades").insert({ club_id: club, nom: "Stade d'essai" });
    await validerClub(club, resp);
    await resp.client.rpc("publier_espace_supporter", { p_club: club, p_publie: true });
    await fan.client.rpc("devenir_supporter", { p_quinze_ans: true });
    await fan.client.rpc("suivre_club", { p_club: club });

    // Le club 2 est publié (le fan ne le suit pas) ; le club 3 ne l'est pas.
    await resp2.client.from("clubs").update({ numero_affiliation: "999000026" }).eq("id", club2);
    await validerClub(club2, resp2);
    await resp2.client.rpc("publier_espace_supporter", { p_club: club2, p_publie: true });

    // La fiche du joueur, reliée à son compte, nom public accepté : il paraît
    // dans « Le club » et parmi les buteurs.
    const creee = await resp.client.rpc("creer_joueur", {
      p_club: club,
      p_prenom: "Essai",
      p_nom: "Public",
      p_date_naissance: "1998-05-01",
      p_postes: ["milieu"],
      p_pied_fort: "droit",
      p_numero: 9,
      p_equipe: seniors,
    });
    if (creee.error !== null || typeof creee.data !== "string") throw new Error(`fiche : ${creee.error?.message}`);
    ficheJoueur = creee.data;
    const relie = await resp.client.rpc("rattacher_compte_au_joueur", {
      p_joueur: ficheJoueur,
      p_compte: joueur.identifiant,
    });
    if (relie.error !== null) throw new Error(relie.error.message);
    const accord = await joueur.client.rpc("accepter_nom_public", { p_joueur: ficheJoueur, p_accord: true });
    if (accord.error !== null) throw new Error(accord.error.message);

    // Un match joué, un but du joueur, un classement.
    const match = await resp.client
      .from("evenements")
      .insert({ club_id: club, equipe_id: seniors, type: "match", date: "2026-12-01", adversaire: "AS Exemple" })
      .select("id")
      .single<{ id: string }>();
    if (match.error !== null) throw new Error(match.error.message);
    const but = await resp.client.from("feuille_match").insert({
      club_id: club,
      evenement_id: match.data.id,
      joueur_id: ficheJoueur,
      titulaire: true,
      minute_entree: 0,
      buts: 1,
    });
    if (but.error !== null) throw new Error(but.error.message);
    const classement = await resp.client.rpc("enregistrer_classement", {
      p_equipe: seniors,
      p_competition: "Régional 3 · Poule d'essai",
      p_journee: 3,
      p_arrete_le: "2026-12-02",
      p_lignes: [ligneClassement("Nous", true), ligneClassement("Eux")],
    });
    if (classement.error !== null) throw new Error(classement.error.message);
  }, 240_000);

  it("sans compte : ni la table, ni les fonctions", async () => {
    const anonyme = clientNeuf();
    expect((await anonyme.from("modules_fermes").select("id")).error).not.toBeNull();
    expect((await anonyme.rpc("mes_modules_fermes", { p_club: club })).error).not.toBeNull();
    expect(
      (await anonyme.rpc("module_ouvert", { p_club: club, p_module: "quete" })).error
    ).not.toBeNull();
    expect(
      (await anonyme.from("modules_fermes").insert({ club_id: club, module: "quete", role: "joueur" }))
        .error
    ).not.toBeNull();
  });

  it("seul le responsable ferme une case ; ni l'entraîneur, ni le joueur, ni le supporter", async () => {
    expect((await fermer(entr, club, "statistiques", "entraineur")).error).not.toBeNull();
    expect((await fermer(joueur, club, "calendrier", "joueur")).error).not.toBeNull();
    expect((await fermer(fan, club, "matchs", "supporter")).error).not.toBeNull();
    expect((await fermer(resp, club, "quete", "joueur")).error).toBeNull();
    // Deux fois la même case : refusé (une case = une ligne).
    expect((await fermer(resp, club, "quete", "joueur")).error).not.toBeNull();
    // Signée par la base : le responsable qui a fermé.
    const signee = await resp.client
      .from("modules_fermes")
      .select("ferme_par")
      .eq("club_id", club)
      .eq("module", "quete")
      .eq("role", "joueur")
      .single<{ ferme_par: string }>();
    expect(signee.data?.ferme_par).toBe(resp.identifiant);
  });

  it("refuse une colonne ou un identifiant de module hors des formes permises", async () => {
    expect((await fermer(resp, club, "quete", "responsable")).error).not.toBeNull();
    expect((await fermer(resp, club, "Quete; drop", "joueur")).error).not.toBeNull();
  });

  it("le responsable ne choisit ni qui ferme ni quand", async () => {
    const forge = await resp.client.from("modules_fermes").insert({
      club_id: club,
      module: "classement",
      role: "joueur",
      ferme_par: entr.identifiant,
    });
    expect(forge.error).not.toBeNull();
  });

  it("seul le responsable lit la table ; les autres membres ne lisent la table ni directement ni par le journal", async () => {
    const parResp = await resp.client.from("modules_fermes").select("module, role").eq("club_id", club);
    expect(parResp.error).toBeNull();
    expect(parResp.data).toContainEqual({ module: "quete", role: "joueur" });

    for (const compte of [entr, joueur, entrJoueur, fan]) {
      const lu = await compte.client.from("modules_fermes").select("id").eq("club_id", club);
      expect(lu.data ?? []).toHaveLength(0);
    }

    const duJoueur = await joueur.client.rpc("mes_modules_fermes", { p_club: club });
    expect(duJoueur.error).toBeNull();
    expect(duJoueur.data).toContainEqual({ module: "quete", role: "joueur" });
    // L'entraîneur ne voit pas les cases de la colonne Joueur.
    const deLEntraineur = await entr.client.rpc("mes_modules_fermes", { p_club: club });
    expect(deLEntraineur.data ?? []).toHaveLength(0);
  });

  it("aucune modification : une case se ferme ou se rouvre, jamais ne change", async () => {
    const change = await resp.client
      .from("modules_fermes")
      .update({ module: "effectif" })
      .eq("club_id", club)
      .eq("module", "quete")
      .select("id");
    expect(change.error !== null || (change.data ?? []).length === 0).toBe(true);
  });

  it("isolement : un autre responsable ne lit ni ne touche les cases de ce club", async () => {
    const lu = await resp2.client.from("modules_fermes").select("id").eq("club_id", club);
    expect(lu.data ?? []).toHaveLength(0);
    expect((await fermer(resp2, club, "effectif", "entraineur")).error).not.toBeNull();
    const efface = await rouvrir(resp2, club, "quete", "joueur");
    expect(efface.data ?? []).toHaveLength(0);
    expect((await resp2.client.rpc("mes_modules_fermes", { p_club: club })).data ?? []).toHaveLength(0);
    // Et ses propres cases restent chez lui.
    expect((await fermer(resp2, club2, "actus", "entraineur")).error).toBeNull();
    expect((await resp.client.from("modules_fermes").select("id").eq("club_id", club2)).data ?? []).toHaveLength(0);
  });

  it("module_ouvert : vrai pour le responsable, faux pour la colonne fermée", async () => {
    expect((await resp.client.rpc("module_ouvert", { p_club: club, p_module: "quete" })).data).toBe(true);
    expect((await joueur.client.rpc("module_ouvert", { p_club: club, p_module: "quete" })).data).toBe(false);
    expect((await entr.client.rpc("module_ouvert", { p_club: club, p_module: "quete" })).data).toBe(true);
    // Un autre club : personne ici n'y est membre.
    expect((await joueur.client.rpc("module_ouvert", { p_club: club2, p_module: "quete" })).data).toBe(false);
  });

  it("Quête fermée au joueur : il n'y écrit plus, mais garde ses lignes et peut les effacer (RGPD)", async () => {
    const ecrit = await joueur.client.from("quete_profils").insert({ club_id: club, palier_depart: 1 });
    expect(ecrit.error).not.toBeNull();

    // Rouvert (contrôle positif) : il écrit, relit, entre au classement.
    expect((await rouvrir(resp, club, "quete", "joueur")).data ?? []).toHaveLength(1);
    expect(
      (await joueur.client.from("quete_profils").insert({ club_id: club, palier_depart: 1 })).error
    ).toBeNull();
    expect((await joueur.client.from("quete_profils").select("club_id").eq("club_id", club)).data).toHaveLength(1);
    const journee = { id: randomUUID(), club_id: club, jour: aujourdhuiAParis(), statut: "repos" };
    expect((await joueur.client.from("quete_journees").insert(journee)).error).toBeNull();
    const test = { id: randomUUID(), club_id: club, pompes: 10, squats: 10, gainage: 10, saut: 10, navette: 10, course: 10 };
    expect((await joueur.client.from("quete_tests").insert(test)).error).toBeNull();
    expect(
      (await joueur.client.from("quete_profils").update({ visible_classement: true }).eq("club_id", club).select("club_id"))
        .data ?? []
    ).toHaveLength(1);
    expect(nombre(await joueur.client.rpc("classement_quete", { p_club: club, p_equipe: null }))).toBeGreaterThan(0);
    expect(nombre(await entr.client.rpc("classement_quete", { p_club: club, p_equipe: null }))).toBeGreaterThan(0);

    // Refermé : il n'écrit plus, ne corrige plus, n'entre plus au classement…
    expect((await fermer(resp, club, "quete", "joueur")).error).toBeNull();
    expect(
      (await joueur.client.from("quete_tests").insert({ ...test, id: randomUUID() })).error
    ).not.toBeNull();
    const corrige = await joueur.client
      .from("quete_journees")
      .update({ statut: "repos" })
      .eq("id", journee.id)
      .select("id");
    expect(corrige.error !== null || (corrige.data ?? []).length === 0).toBe(true);
    const testCorrige = await joueur.client.from("quete_tests").update({ pompes: 11 }).eq("id", test.id).select("id");
    expect(testCorrige.error !== null || (testCorrige.data ?? []).length === 0).toBe(true);
    // … le classement ne rend plus rien qu'au responsable…
    expect(nombre(await joueur.client.rpc("classement_quete", { p_club: club, p_equipe: null }))).toBe(0);
    expect(nombre(await entr.client.rpc("classement_quete", { p_club: club, p_equipe: null }))).toBe(0);
    expect(nombre(await resp.client.rpc("classement_quete", { p_club: club, p_equipe: null }))).toBeGreaterThan(0);
    // … mais il s'en retire, voit encore ses données et les efface (une règle
    // de lecture empêcherait le `delete … where`, voir la 0025).
    const entrer = await joueur.client
      .from("quete_profils")
      .update({ visible_classement: true })
      .eq("club_id", club)
      .select("club_id");
    expect(entrer.error).not.toBeNull();
    const sortir = await joueur.client
      .from("quete_profils")
      .update({ visible_classement: false })
      .eq("club_id", club)
      .select("club_id");
    expect(sortir.error).toBeNull();
    expect(sortir.data ?? []).toHaveLength(1);
    expect((await joueur.client.from("quete_profils").select("club_id").eq("club_id", club)).data).toHaveLength(1);
    for (const table of ["quete_journees", "quete_tests", "quete_profils"]) {
      const efface = await joueur.client.from(table).delete().eq("club_id", club).select("club_id");
      expect(efface.error, table).toBeNull();
      expect(efface.data ?? [], table).toHaveLength(1);
    }
    await rouvrir(resp, club, "quete", "joueur");
  });

  it("Actus fermées au staff : l'entraîneur n'écrit ni ne lit plus ; le responsable si ; le joueur lit encore", async () => {
    // Contrôle positif : ouvertes, l'entraîneur écrit et lit.
    const parEntr = await entr.client
      .from("actualites")
      .insert({ club_id: club, titre: "Essai", texte: "Actu du coach", publie_le: new Date().toISOString() })
      .select("id");
    expect(parEntr.error).toBeNull();
    expect(nombre(await entr.client.from("actualites").select("id").eq("club_id", club))).toBeGreaterThan(0);

    expect((await fermer(resp, club, "actus", "entraineur")).error).toBeNull();
    const refusee = await entr.client
      .from("actualites")
      .insert({ club_id: club, titre: "Essai", texte: "Actu fermée" });
    expect(refusee.error).not.toBeNull();
    expect(nombre(await entr.client.from("actualites").select("id").eq("club_id", club))).toBe(0);
    const modifiee = await entr.client
      .from("actualites")
      .update({ titre: "Modifiée" })
      .eq("club_id", club)
      .select("id");
    expect(modifiee.error !== null || (modifiee.data ?? []).length === 0).toBe(true);

    const parResp = await resp.client
      .from("actualites")
      .insert({ club_id: club, titre: "Essai", texte: "Le responsable voit tout", publie_le: new Date().toISOString() });
    expect(parResp.error).toBeNull();
    expect(nombre(await resp.client.from("actualites").select("id").eq("club_id", club))).toBeGreaterThan(0);
    // Le membre qui n'est QUE joueur garde sa lecture (pas de case Joueur aux Actus).
    expect(nombre(await joueur.client.from("actualites").select("id").eq("club_id", club))).toBeGreaterThan(0);
    await rouvrir(resp, club, "actus", "entraineur");
  });

  it("Entraînement fermé au staff : exercices ni lus ni créés ; le responsable n'est pas fermé", async () => {
    // Contrôle positif.
    expect((await entr.client.from("exercices").insert(exercice(club, "Rondo ouvert"))).error).toBeNull();
    expect(nombre(await entr.client.from("exercices").select("id").eq("club_id", club))).toBe(1);

    expect((await fermer(resp, club, "entrainement", "entraineur")).error).toBeNull();
    expect(nombre(await entr.client.from("exercices").select("id").eq("club_id", club))).toBe(0);
    expect((await entr.client.from("exercices").insert(exercice(club, "Rondo fermé"))).error).not.toBeNull();

    expect((await resp.client.from("exercices").insert(exercice(club, "Rondo du responsable"))).error).toBeNull();
    expect(nombre(await resp.client.from("exercices").select("id").eq("club_id", club))).toBe(1);
    await rouvrir(resp, club, "entrainement", "entraineur");
  });

  it("Effectif fermé au staff : tactiques ni lues, ni enregistrées, ni effacées (fonctions comprises)", async () => {
    // Contrôle positif.
    const creee = await entr.client.rpc("enregistrer_tactique", tactique(seniors, "Ouverte"));
    expect(creee.error).toBeNull();
    expect(nombre(await entr.client.from("tactiques").select("id").eq("equipe_id", seniors))).toBe(1);

    expect((await fermer(resp, club, "effectif", "entraineur")).error).toBeNull();
    expect(nombre(await entr.client.from("tactiques").select("id").eq("equipe_id", seniors))).toBe(0);
    const refusee = await entr.client.rpc("enregistrer_tactique", tactique(seniors, "Fermée"));
    expect(refusee.error?.message).toContain("MODULE_FERME");
    const effacee = await entr.client.rpc("supprimer_tactique", { p_id: creee.data as string });
    expect(effacee.error?.message).toContain("MODULE_FERME");

    // Le responsable n'est jamais fermé.
    expect(nombre(await resp.client.from("tactiques").select("id").eq("equipe_id", seniors))).toBe(1);
    expect((await resp.client.rpc("enregistrer_tactique", tactique(seniors, "Du responsable"))).error).toBeNull();
    await rouvrir(resp, club, "effectif", "entraineur");
  });

  it("entraîneur ET joueur : son autre rôle ne contourne pas une fermeture", async () => {
    // Contrôles positifs : tout ouvert, il écrit partout.
    expect((await entrJoueur.client.from("exercices").insert(exercice(club, "Du coach-joueur"))).error).toBeNull();
    expect(
      (await entrJoueur.client
        .from("actualites")
        .insert({ club_id: club, titre: "Essai", texte: "Du coach-joueur", publie_le: new Date().toISOString() })).error
    ).toBeNull();

    // Colonne Staff fermée : son rôle de joueur ne lui rend ni les exercices,
    // ni les actus (écriture comme lecture), ni les tactiques.
    for (const ferme of ["entrainement", "actus", "effectif"]) {
      expect((await fermer(resp, club, ferme, "entraineur")).error, ferme).toBeNull();
    }
    expect(nombre(await entrJoueur.client.from("exercices").select("id").eq("club_id", club))).toBe(0);
    expect((await entrJoueur.client.from("exercices").insert(exercice(club, "Contournement"))).error).not.toBeNull();
    expect(nombre(await entrJoueur.client.from("actualites").select("id").eq("club_id", club))).toBe(0);
    expect(
      (await entrJoueur.client.from("actualites").insert({ club_id: club, titre: "Essai", texte: "Contournement" })).error
    ).not.toBeNull();
    expect(nombre(await entrJoueur.client.from("tactiques").select("id").eq("equipe_id", seniors))).toBe(0);
    expect(
      (await entrJoueur.client.rpc("enregistrer_tactique", tactique(seniors, "Contournement"))).error?.message
    ).toContain("MODULE_FERME");
    for (const ferme of ["entrainement", "actus", "effectif"]) await rouvrir(resp, club, ferme, "entraineur");

    // Colonne Joueur de la Quête fermée : son rôle d'entraîneur ne lui rouvre
    // pas l'écriture de SA quête.
    expect((await fermer(resp, club, "quete", "joueur")).error).toBeNull();
    expect(
      (await entrJoueur.client.from("quete_profils").insert({ club_id: club, palier_depart: 1 })).error
    ).not.toBeNull();
    await rouvrir(resp, club, "quete", "joueur");
    expect(
      (await entrJoueur.client.from("quete_profils").insert({ club_id: club, palier_depart: 1 })).error
    ).toBeNull();
  });

  it("onglets du supporter : Matchs, Classement, Actus et Le club fermés ne rendent plus rien", async () => {
    // Son actu à lui, publiée.
    const actu = await resp.client
      .from("actualites")
      .insert({ club_id: club, titre: "Essai", texte: "Pour les supporters", publie_le: new Date(Date.now() - 60_000).toISOString() });
    expect(actu.error).toBeNull();

    // Contrôles positifs : tout ouvert, chaque onglet a quelque chose à rendre.
    expect(nombre(await fan.client.rpc("supporter_matchs", { p_club: club }))).toBeGreaterThan(0);
    expect(nombre(await fan.client.rpc("supporter_actualites", { p_club: club }))).toBeGreaterThan(0);
    expect(nombre(await fan.client.rpc("supporter_classements", { p_club: club }))).toBeGreaterThan(0);
    expect(nombre(await fan.client.rpc("supporter_joueurs", { p_club: club }))).toBeGreaterThan(0);
    const buteurs = await fan.client.rpc("supporter_buteurs", { p_club: club });
    expect(buteurs.data).toContainEqual(expect.objectContaining({ nom: "Public", buts: 1 }));
    const ouverte = await fan.client.rpc("supporter_club", { p_club: club });
    expect(ouverte.data?.[0]).toMatchObject({ ligue: "Ligue d'essai", couleurs: "Vert et noir" });
    expect(ouverte.data?.[0]?.stades).toHaveLength(1);

    for (const onglet of ["matchs", "classement", "actus", "fiche-club"]) {
      expect((await fermer(resp, club, onglet, "supporter")).error).toBeNull();
    }
    expect(nombre(await fan.client.rpc("supporter_matchs", { p_club: club }))).toBe(0);
    expect(nombre(await fan.client.rpc("supporter_classements", { p_club: club }))).toBe(0);
    expect(nombre(await fan.client.rpc("supporter_actualites", { p_club: club }))).toBe(0);
    expect(nombre(await fan.client.rpc("supporter_joueurs", { p_club: club }))).toBe(0);
    expect(nombre(await fan.client.rpc("supporter_buteurs", { p_club: club }))).toBe(0);
    // La fiche garde le nom et la ville (l'en-tête), plus rien de l'onglet.
    const fermee = await fan.client.rpc("supporter_club", { p_club: club });
    expect(fermee.data).toHaveLength(1);
    expect(fermee.data?.[0]).toMatchObject({ ligue: null, district: null, couleurs: null, stades: [] });
    expect(fermee.data?.[0]?.nom).toContain("CLUB AUTORISATIONS");
    // Le supporter voit SES cases, pas celles des membres.
    const siennes = (await fan.client.rpc("mes_modules_fermes", { p_club: club })).data ?? [];
    expect(siennes.every((ligne: { role: string }) => ligne.role === "supporter")).toBe(true);
    expect(siennes).toHaveLength(4);

    for (const onglet of ["matchs", "classement", "actus", "fiche-club"]) {
      await rouvrir(resp, club, onglet, "supporter");
    }
    expect(nombre(await fan.client.rpc("supporter_matchs", { p_club: club }))).toBeGreaterThan(0);
  });

  it("un supporter n'apprend rien des cases d'un club qu'il ne suit pas, publié ou non", async () => {
    expect((await fermer(resp2, club2, "matchs", "supporter")).error).toBeNull();
    expect((await fermer(resp2, club3, "matchs", "supporter")).error).toBeNull();
    for (const autre of [club2, club3]) {
      const lues = await fan.client.rpc("mes_modules_fermes", { p_club: autre });
      expect(lues.data ?? []).toHaveLength(0);
      expect((await fan.client.rpc("module_ouvert", { p_club: autre, p_module: "matchs" })).data).toBe(false);
      expect(
        (await fan.client.rpc("module_ferme", { p_club: autre, p_module: "matchs", p_colonne: "supporter" })).data
      ).toBe(false);
    }
    // `module_ferme` ne répond qu'aux membres du club, pas même à son supporter.
    expect((await fermer(resp, club, "matchs", "supporter")).error).toBeNull();
    expect(
      (await fan.client.rpc("module_ferme", { p_club: club, p_module: "matchs", p_colonne: "supporter" })).data
    ).toBe(false);
    await rouvrir(resp, club, "matchs", "supporter");
  });

  it("chaque fermeture et réouverture est au journal du club, lu par le responsable seul", async () => {
    const { data } = await resp.client
      .from("audit_log")
      .select("action, table_cible")
      .eq("club_id", club)
      .eq("table_cible", "modules_fermes");
    const actions = (data ?? []).map((ligne: { action: string }) => ligne.action);
    expect(actions).toContain("creation");
    expect(actions).toContain("suppression");
    // Ni l'entraîneur, ni le joueur, ni le supporter, ni un autre club.
    for (const compte of [entr, joueur, entrJoueur, fan, resp2]) {
      const lu = await compte.client
        .from("audit_log")
        .select("id")
        .eq("club_id", club)
        .eq("table_cible", "modules_fermes");
      expect(lu.data ?? [], compte.email).toHaveLength(0);
    }
  });
});
