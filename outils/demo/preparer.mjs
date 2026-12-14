// Prépare le club de démonstration de l'accès rapide (D105).
//
// Lancer :  npm run demo:preparer
//
// Crée (ou retrouve) les 4 comptes de démo et le club « XI Démo FC », puis le
// remplit comme le vrai club (D118, `donnees.json` : rien de personnel) :
// 30 joueurs avec leur fiche et leurs notes, la composition, le calendrier de
// la saison, les feuilles de match, les entraînements, les tests, le
// classement ; et publie l'espace supporter. Relancer la commande ne crée rien
// en double : elle retrouve ce qui existe, et ne remplit que les cases vides.
//
// Garde-fous :
//   · refuse sans DEMO_LOGIN_ENABLED=true, sans DEMO_MOT_DE_PASSE (16 signes
//     au moins), sans DEMO_BASE_DEV=oui (on déclare que la base de .env.local
//     est celle de DÉVELOPPEMENT), et en production (VERCEL_ENV=production) ;
//   · s'arrête si le club touché porte le numéro d'affiliation du club
//     pilote (528941), dans les fixtures ou dans la base ;
//   · clé PUBLIQUE de Supabase seulement : tout passe par les mêmes droits
//     (RLS) que l'application, jamais par une clé de service ;
//   · s'arrête si le compte admin de démo est membre d'un AUTRE club ;
//   · n'affiche jamais le mot de passe.
// Les variables sont lues par Node (`--env-file-if-exists=.env.local`) : ce
// script ne lit aucun fichier lui-même.

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const fixtures = JSON.parse(
  readFileSync(new URL("../../src/lib/demo/fixtures.json", import.meta.url), "utf8")
);
const donnees = JSON.parse(readFileSync(new URL("./donnees.json", import.meta.url), "utf8"));

// ---------------------------------------------------------------------------
// Les garde-fous
// ---------------------------------------------------------------------------

function arreter(message) {
  console.error(`\n  ✗ ${message}\n`);
  process.exit(1);
}

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const CLE_PUBLIQUE = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const MOT_DE_PASSE = process.env.DEMO_MOT_DE_PASSE ?? "";

if (process.env.VERCEL_ENV === "production") {
  arreter("Refusé : jamais de comptes de démo en production (VERCEL_ENV=production).");
}
if (process.env.DEMO_BASE_DEV !== "oui") {
  arreter(
    "Refusé : ajoutez DEMO_BASE_DEV=oui dans .env.local, seulement si ce fichier pointe vers la base de DÉVELOPPEMENT (voir README.md)."
  );
}
if (process.env.DEMO_LOGIN_ENABLED !== "true") {
  arreter("Refusé : l'accès de démo est éteint. Ajoutez DEMO_LOGIN_ENABLED=true dans .env.local.");
}
if (MOT_DE_PASSE.length < 16) {
  arreter("Refusé : DEMO_MOT_DE_PASSE manque ou fait moins de 16 signes (voir README.md).");
}
if (URL_SUPABASE === "" || CLE_PUBLIQUE === "") {
  arreter("Refusé : les deux clés publiques Supabase manquent dans .env.local.");
}

// Le numéro d'affiliation du club pilote : jamais touché par la démo.
const AFFILIATION_DU_PILOTE = "528941";
if (String(fixtures.club.numeroAffiliation) === AFFILIATION_DU_PILOTE) {
  arreter("Arrêt : les fixtures portent le numéro d'affiliation du club pilote. Rien n'a été touché.");
}

/** Une adhésion en cours : pas de fin, ou une fin pas encore passée. */
function enCours(requete) {
  const aujourdhui = new Date().toISOString().slice(0, 10);
  return requete.or(`fin.is.null,fin.gte.${aujourdhui}`);
}

const journal = [];
function noter(quoi, etat) {
  journal.push(`  ${etat === "cree" ? "+ créé    " : "= retrouvé"}  ${quoi}`);
}

// ---------------------------------------------------------------------------
// Les comptes
// ---------------------------------------------------------------------------

function clientNeuf() {
  return createClient(URL_SUPABASE, CLE_PUBLIQUE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const attendre = (ms) => new Promise((suite) => setTimeout(suite, ms));
const limiteAtteinte = (message) => /rate limit|too many requests|429/iu.test(message ?? "");

/** Se connecter, sinon s'inscrire ; patiente si Supabase limite (comme tests/rls/aide.ts). */
async function ouvrirCompte(profil, essai = 0) {
  const email = fixtures.comptes[profil];
  const client = clientNeuf();
  const connexion = await client.auth.signInWithPassword({ email, password: MOT_DE_PASSE });
  if (connexion.error === null) {
    noter(`compte ${profil} (${email})`, "retrouve");
    return { client, id: connexion.data.user.id };
  }
  if (limiteAtteinte(connexion.error.message) && essai < 5) {
    const attente = 30_000 * (essai + 1);
    console.warn(`  Limite de Supabase atteinte : nouvel essai dans ${attente / 1000} s.`);
    await attendre(attente);
    return ouvrirCompte(profil, essai + 1);
  }

  const inscription = await client.auth.signUp({
    email,
    password: MOT_DE_PASSE,
    options: { data: { nom: fixtures.noms[profil] } },
  });
  if (inscription.error !== null) {
    if (limiteAtteinte(inscription.error.message) && essai < 5) {
      const attente = 30_000 * (essai + 1);
      console.warn(`  Limite de Supabase atteinte : nouvel essai dans ${attente / 1000} s.`);
      await attendre(attente);
      return ouvrirCompte(profil, essai + 1);
    }
    if (/already|registered|existe/iu.test(inscription.error.message)) {
      arreter(
        `Le compte ${email} existe avec un autre mot de passe. Remettez l'ancien DEMO_MOT_DE_PASSE, ou effacez ce compte dans Supabase (voir README.md).`
      );
    }
    arreter(`Inscription de ${email} impossible : ${inscription.error.message}`);
  }
  if (inscription.data.session === null) {
    arreter("Inscription sans session : la confirmation d'adresse doit rester désactivée (D15).");
  }
  noter(`compte ${profil} (${email})`, "cree");
  return { client, id: inscription.data.user.id };
}

function verifier(resultat, quoi) {
  if (resultat.error) arreter(`${quoi} : ${resultat.error.message}`);
  return resultat.data;
}

// ---------------------------------------------------------------------------
// Le club, par le compte admin (responsable)
// ---------------------------------------------------------------------------

async function preparerClub(admin) {
  const adhesions = verifier(
    await enCours(
      admin.client.from("adhesions").select("club_id, role, fin").eq("user_id", admin.id)
    ),
    "lecture des adhésions de l'admin"
  );
  const clubIds = [...new Set(adhesions.map((ligne) => ligne.club_id))];
  let clubId = null;
  if (clubIds.length > 0) {
    const clubs = verifier(
      await admin.client.from("clubs").select("id, nom").in("id", clubIds),
      "lecture des clubs de l'admin"
    );
    const autres = clubs.filter((club) => club.nom !== fixtures.club.nom);
    if (autres.length > 0) {
      arreter(
        `Arrêt : le compte admin de démo est membre d'un autre club (${autres.map((club) => club.nom).join(", ")}). Rien n'a été touché.`
      );
    }
    clubId = clubs.find((club) => club.nom === fixtures.club.nom)?.id ?? null;
  }

  if (clubId === null) {
    const aujourdhui = new Date().toISOString().slice(0, 10);
    clubId = verifier(
      await admin.client.rpc("creer_club", {
        p_nom: fixtures.club.nom,
        p_ville: fixtures.club.ville,
        p_pays: "France",
        p_avec_structure: true,
        p_saison_libelle: "Saison de démonstration",
        p_saison_debut: aujourdhui,
        p_equipe_seniors: fixtures.club.equipeSeniors,
        p_equipe_reserve: fixtures.club.equipeReserve,
      }),
      "création du club"
    );
    // Une seule équipe, comme le club pilote (D114).
    verifier(
      await admin.client
        .from("equipes")
        .delete()
        .eq("club_id", clubId)
        .eq("nom", fixtures.club.equipeReserve)
        .select("id"),
      "une seule équipe"
    );
    noter(`club « ${fixtures.club.nom} »`, "cree");
  } else {
    noter(`club « ${fixtures.club.nom} »`, "retrouve");
  }

  // Le numéro d'affiliation (fictif : 999000001), exigé pour publier.
  const fiche = verifier(
    await admin.client.from("clubs").select("numero_affiliation").eq("id", clubId).single(),
    "lecture de la fiche du club"
  );
  if (String(fiche.numero_affiliation ?? "") === AFFILIATION_DU_PILOTE) {
    arreter("Arrêt : ce club porte le numéro d'affiliation du club pilote. Rien n'a été touché.");
  }
  if (fiche.numero_affiliation !== fixtures.club.numeroAffiliation) {
    verifier(
      await admin.client
        .from("clubs")
        .update({ numero_affiliation: fixtures.club.numeroAffiliation })
        .eq("id", clubId)
        .select("id"),
      "numéro d'affiliation"
    );
    noter(`numéro d'affiliation ${fixtures.club.numeroAffiliation}`, "cree");
  }

  const equipes = verifier(
    await admin.client.from("equipes").select("id, categorie").eq("club_id", clubId),
    "lecture des équipes"
  );
  const seniors = equipes.find((equipe) => equipe.categorie === "seniors_r3");
  if (seniors === undefined) arreter("Le club de démo n'a pas d'équipe seniors.");
  return { clubId, equipeId: seniors.id };
}

/** Le membre a-t-il déjà ce rôle dans le club ? Sinon : invitation, puis `rejoindre_club`. */
async function rejoindre(admin, membre, clubId, role, quoi) {
  const deja = verifier(
    await enCours(
      membre.client
        .from("adhesions")
        .select("id")
        .eq("club_id", clubId)
        .eq("user_id", membre.id)
        .eq("role", role)
    ),
    `lecture des adhésions (${quoi})`
  );
  if (deja.length > 0) {
    noter(`${quoi} dans le club`, "retrouve");
    return;
  }
  const invitation = verifier(
    await admin.client
      .from("invitations")
      .insert({ club_id: clubId, role, perimetre: "club", equipe_id: null, cree_par: admin.id })
      .select("jeton"),
    `invitation (${quoi})`
  );
  const jeton = invitation[0]?.jeton;
  if (jeton === undefined) arreter(`Invitation (${quoi}) créée sans jeton lisible.`);
  verifier(await membre.client.rpc("rejoindre_club", { p_jeton: jeton }), `rejoindre le club (${quoi})`);
  noter(`${quoi} dans le club`, "cree");
}

/** Une fiche joueur, retrouvée par prénom et nom, sinon créée (`creer_joueur`). */
async function ficheJoueur(admin, clubId, equipeId, joueur) {
  const trouves = verifier(
    await admin.client
      .from("joueurs")
      .select("id, user_id")
      .eq("club_id", clubId)
      .eq("prenom", joueur.prenom)
      .eq("nom", joueur.nom),
    `lecture de la fiche de ${joueur.prenom} ${joueur.nom}`
  );
  if (trouves.length > 0) return { id: trouves[0].id, userId: trouves[0].user_id, cree: false };
  const id = verifier(
    await admin.client.rpc("creer_joueur", {
      p_club: clubId,
      p_prenom: joueur.prenom,
      p_nom: joueur.nom,
      p_date_naissance: joueur.dateNaissance,
      p_postes: joueur.postes,
      p_pied_fort: joueur.piedFort,
      p_numero: joueur.numero,
      p_equipe: equipeId,
    }),
    `création de la fiche de ${joueur.prenom} ${joueur.nom}`
  );
  return { id, userId: null, cree: true };
}

/** Par paquets : jamais une requête trop lourde pour la base. */
async function ecrire(client, table, lignes, quoi) {
  for (let debut = 0; debut < lignes.length; debut += 100) {
    verifier(
      await client
        .from(table)
        .upsert(lignes.slice(debut, debut + 100), { onConflict: "id", ignoreDuplicates: true }),
      quoi
    );
  }
}

/** Les adversaires de la première version de la démo (D105) : remplacés par la saison entière. */
const ANCIENS_ADVERSAIRES = ["AS Exemple", "FC Imaginaire", "US Fictive", "Olympique Démo"];

/** Combien de lignes cette table porte-t-elle pour le club ? */
async function compter(client, table, clubId, quoi) {
  const { count, error } = await client
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("club_id", clubId);
  if (error) arreter(`${quoi} : ${error.message}`);
  return count ?? 0;
}

/** La fiche du club : les cases vides seulement, et un stade. */
async function remplirFicheClub(admin, clubId) {
  const inventee = {
    ligue: "Ligue de démonstration",
    district: "District de démonstration",
    couleurs: "Vert et noir",
    nombre_equipes: 1,
  };
  const club = verifier(
    await admin.client.from("clubs").select(Object.keys(inventee).join(", ")).eq("id", clubId).single(),
    "lecture de la fiche du club"
  );
  const manque = Object.fromEntries(Object.entries(inventee).filter(([cle]) => club[cle] === null));
  if (Object.keys(manque).length > 0) {
    verifier(await admin.client.from("clubs").update(manque).eq("id", clubId).select("id"), "fiche du club");
  }
  if ((await compter(admin.client, "club_stades", clubId, "lecture des stades")) === 0) {
    verifier(
      await admin.client
        .from("club_stades")
        .insert({ club_id: clubId, nom: "Stade municipal", adresse: "1 rue de l'Exemple", ordre: 1 }),
      "stade du club"
    );
  }
  noter("fiche du club", Object.keys(manque).length > 0 ? "cree" : "retrouve");
}

/** La saison commence le 1er juillet : les matchs et les entraînements d'avant comptent. */
async function preparerSaison(admin, clubId) {
  verifier(
    await admin.client
      .from("saisons")
      .update({ debut: "2026-07-01" })
      .eq("club_id", clubId)
      .gt("debut", "2026-07-01")
      .select("id"),
    "début de la saison"
  );
}

/** Les cases VIDES des fiches : ce qu'on a changé en essayant la démo reste. */
async function remplirFiches(admin, clubId, parNom) {
  const fiches = verifier(
    await admin.client.from("joueurs").select("*").eq("club_id", clubId),
    "lecture des fiches"
  );
  let remplies = 0;
  for (const joueur of donnees.joueurs) {
    const fiche = fiches.find((ligne) => ligne.id === parNom.get(`${joueur.prenom} ${joueur.nom}`));
    if (fiche === undefined) continue;
    const manque = Object.fromEntries(
      Object.entries(joueur.fiche).filter(
        ([cle]) => fiche[cle] === null || (Array.isArray(fiche[cle]) && fiche[cle].length === 0)
      )
    );
    if (Object.keys(manque).length === 0) continue;
    verifier(
      await admin.client.from("joueurs").update(manque).eq("id", fiche.id).select("id"),
      `fiche de ${joueur.prenom} ${joueur.nom}`
    );
    remplies += 1;
  }
  noter(`${donnees.joueurs.length} fiches complètes`, remplies > 0 ? "cree" : "retrouve");
}

async function remplirNotes(admin, clubId, parNom) {
  const deja = (await compter(admin.client, "notes_joueur", clubId, "lecture des notes")) > 0;
  if (!deja) {
    // Les plus anciennes d'abord, sans numéro : la base date et signe chaque note.
    for (let debut = 0; debut < donnees.notes.length; debut += 100) {
      verifier(
        await admin.client.from("notes_joueur").insert(
          donnees.notes.slice(debut, debut + 100).map(({ joueur, ...note }) => ({
            club_id: clubId,
            joueur_id: parNom.get(joueur),
            ...note,
          }))
        ),
        "notes du staff"
      );
    }
  }
  noter(`${donnees.notes.length} notes du staff`, deja ? "retrouve" : "cree");
}

async function remplirComposition(admin, clubId, equipeId, parNom) {
  const deja = (await compter(admin.client, "compositions", clubId, "lecture de la composition")) > 0;
  if (!deja) {
    verifier(
      await admin.client.rpc("enregistrer_composition", {
        p_equipe: equipeId,
        p_formation: "4-3-3",
        p_capitaine: null,
        p_lignes: donnees.joueurs.map((joueur) => ({
          joueur: parNom.get(`${joueur.prenom} ${joueur.nom}`),
          statut: joueur.statut,
          emplacement: joueur.emplacement,
        })),
      }),
      "composition"
    );
  }
  noter("composition en 4-3-3", deja ? "retrouve" : "cree");
}

async function remplirCalendrier(admin, clubId, equipeId, parNom) {
  const avant = verifier(
    await admin.client.from("evenements").select("id, type, adversaire").eq("club_id", clubId),
    "lecture du calendrier"
  );
  const deja = new Set(avant.map((ligne) => ligne.id));

  // Les rendez-vous de la première version, et l'entraînement qu'elle posait.
  const anciens = avant.filter(
    (ligne) =>
      ANCIENS_ADVERSAIRES.includes(ligne.adversaire) ||
      (ligne.type === "seance" && !ligne.id.startsWith("de300000-") && deja.size <= 6)
  );
  if (anciens.length > 0) {
    verifier(
      await admin.client.from("evenements").delete().in("id", anciens.map((ligne) => ligne.id)).select("id"),
      "anciens rendez-vous"
    );
    noter(`${anciens.length} anciens rendez-vous remplacés`, "cree");
  }

  const commun = { club_id: clubId, equipe_id: equipeId };
  const matchs = donnees.matchs.filter((match) => !deja.has(match.id));
  await ecrire(
    admin.client,
    "evenements",
    matchs.map((match) => ({
      ...commun,
      type: "match",
      id: match.id,
      date: match.date,
      heure: match.heure,
      competition: match.competition,
      adversaire: match.adversaire,
      domicile: match.domicile,
    })),
    "matchs"
  );
  // Le score se saisit après le match : une modification, comme dans l'application.
  for (const match of matchs.filter((ligne) => ligne.scorePour !== null)) {
    verifier(
      await admin.client
        .from("evenements")
        .update({ score_pour: match.scorePour, score_contre: match.scoreContre, bilan: match.bilan })
        .eq("id", match.id)
        .select("id"),
      `score du match contre ${match.adversaire}`
    );
  }
  noter(`${donnees.matchs.length} matchs de la saison`, matchs.length > 0 ? "cree" : "retrouve");

  const seances = donnees.seances.filter((seance) => !deja.has(seance.id));
  await ecrire(
    admin.client,
    "evenements",
    seances.map((seance) => ({ ...commun, type: "seance", ...seance })),
    "entraînements"
  );
  noter(`${donnees.seances.length} entraînements`, seances.length > 0 ? "cree" : "retrouve");

  const nouvelles = new Set(matchs.map((match) => match.id));
  const feuilles = donnees.feuilles.filter((ligne) => nouvelles.has(ligne.evenement_id));
  await ecrire(
    admin.client,
    "feuille_match",
    feuilles.map(({ joueur, ...ligne }) => ({ club_id: clubId, joueur_id: parNom.get(joueur), ...ligne })),
    "feuilles de match"
  );
  noter("feuilles des matchs joués", feuilles.length > 0 ? "cree" : "retrouve");
}

async function remplirClassement(admin, clubId, equipeId) {
  const deja = (await compter(admin.client, "classements", clubId, "lecture du classement")) > 0;
  if (!deja) {
    const { competition, journee, arreteLe, lignes } = donnees.classement;
    verifier(
      await admin.client.rpc("enregistrer_classement", {
        p_equipe: equipeId,
        p_competition: competition,
        p_journee: journee,
        p_arrete_le: arreteLe,
        p_lignes: lignes,
      }),
      "classement"
    );
  }
  noter("classement", deja ? "retrouve" : "cree");
}

/** Les tests : le responsable les prépare, le coach tient les ateliers et saisit. */
async function remplirTests(admin, coach, clubId, parNom) {
  const journees = verifier(
    await admin.client.from("journees_eval").select("id, statut").eq("club_id", clubId),
    "lecture des journées de tests"
  );
  const aFaire = [];
  for (const journee of donnees.journees) {
    const ateliers = donnees.ateliers.filter((atelier) => atelier.journee_id === journee.id).map(({ id }) => id);
    const attendues = donnees.tentatives.filter((mesure) => ateliers.includes(mesure.atelier_id)).length;
    const { count, error } = await admin.client
      .from("tentatives")
      .select("id", { count: "exact", head: true })
      .eq("club_id", clubId)
      .in("atelier_id", ateliers);
    verifier({ data: [], error }, "lecture des mesures");
    const publiee = journees.some((ligne) => ligne.id === journee.id && ligne.statut === "publiee");
    if (publiee && (count ?? 0) >= attendues) continue;
    // Une journée publiée est figée : le responsable la rouvre pour la compléter.
    if (publiee) {
      verifier(
        await admin.client.from("journees_eval").update({ statut: "en_cours" }).eq("id", journee.id).select("id"),
        `réouverture de « ${journee.libelle} »`
      );
    }
    aFaire.push(journee);
  }
  if (aFaire.length > 0) {
    await ecrire(
      admin.client,
      "protocoles",
      donnees.protocoles.map((test) => ({ club_id: clubId, ...test })),
      "tests"
    );
    for (const journee of aFaire) {
      await ecrire(admin.client, "journees_eval", [{ club_id: clubId, ...journee }], "journée de tests");
      const ateliers = donnees.ateliers.filter((atelier) => atelier.journee_id === journee.id);
      await ecrire(
        admin.client,
        "ateliers",
        ateliers.map((atelier) => ({ club_id: clubId, ...atelier })),
        "ateliers"
      );
      // Seul le responsable nomme l'évaluateur, par la fonction de la base (D48).
      for (const atelier of ateliers) {
        verifier(
          await admin.client.rpc("nommer_evaluateur", { p_atelier: atelier.id, p_evaluateur: coach.id }),
          "évaluateur d'un atelier"
        );
      }
      const siens = new Set(ateliers.map((atelier) => atelier.id));
      await ecrire(
        coach.client,
        "tentatives",
        donnees.tentatives
          .filter((mesure) => siens.has(mesure.atelier_id))
          .map(({ joueur, ...mesure }) => ({ club_id: clubId, joueur_id: parNom.get(joueur), ...mesure })),
        "mesures"
      );
      verifier(
        await admin.client.from("journees_eval").update({ statut: "publiee" }).eq("id", journee.id).select("id"),
        `publication de « ${journee.libelle} »`
      );
    }
  }
  noter(`${donnees.journees.length} journées de tests`, aFaire.length > 0 ? "cree" : "retrouve");
}

// ---------------------------------------------------------------------------
// Le déroulé
// ---------------------------------------------------------------------------

console.log("\n  CLUB XI — préparation du club de démonstration (D105)\n");

const admin = await ouvrirCompte("admin");
const { clubId, equipeId } = await preparerClub(admin);

const coach = await ouvrirCompte("coach");
await rejoindre(admin, coach, clubId, "entraineur", "coach");

const joueur = await ouvrirCompte("joueur");
await rejoindre(admin, joueur, clubId, "joueur", "joueur");

// Karim Amrani, relié au compte du joueur de démo.
const karim = await ficheJoueur(admin, clubId, equipeId, fixtures.karim);
noter("fiche de Karim Amrani", karim.cree ? "cree" : "retrouve");
if (karim.userId !== joueur.id) {
  verifier(
    await admin.client.rpc("rattacher_compte_au_joueur", { p_joueur: karim.id, p_compte: joueur.id }),
    "rattacher Karim Amrani au compte joueur"
  );
  noter("fiche de Karim reliée au compte joueur", "cree");
}
// Son nom peut paraître dans l'espace supporter : c'est LUI qui l'accepte.
verifier(
  await joueur.client.rpc("accepter_nom_public", { p_joueur: karim.id, p_accord: true }),
  "accord de Karim pour l'espace supporter"
);

// Les 30 joueurs, Karim compris : chacun retrouvé par son prénom et son nom.
const parNom = new Map([["Karim Amrani", karim.id]]);
let nouveaux = 0;
for (const joueur of donnees.joueurs) {
  const nom = `${joueur.prenom} ${joueur.nom}`;
  if (parNom.has(nom)) continue;
  const fiche = await ficheJoueur(admin, clubId, equipeId, { ...joueur, numero: null });
  parNom.set(nom, fiche.id);
  if (fiche.cree) nouveaux += 1;
}
noter(
  `${parNom.size} joueurs${nouveaux > 0 ? ` (${nouveaux} nouveaux)` : ""}`,
  nouveaux > 0 ? "cree" : "retrouve"
);

await remplirFicheClub(admin, clubId);
await preparerSaison(admin, clubId);
await remplirFiches(admin, clubId, parNom);
await remplirNotes(admin, clubId, parNom);
await remplirComposition(admin, clubId, equipeId, parNom);
await remplirCalendrier(admin, clubId, equipeId, parNom);
await remplirClassement(admin, clubId, equipeId);
await remplirTests(admin, coach, clubId, parNom);

// L'espace supporter du club, publié (il exige le numéro d'affiliation).
// Depuis la 0027 (D112), le club doit d'abord être validé par CLUB XI.
const publication = await admin.client.rpc("publier_espace_supporter", { p_club: clubId, p_publie: true });
if (publication.error !== null && /supporter_club_non_valide/u.test(publication.error.message)) {
  verifier(
    await admin.client.rpc("demander_validation_club", { p_club: clubId }),
    "demande de validation du club"
  );
  arreter(
    "Le club de démo attend sa validation : Réglages › Clubs à valider, avec un compte validateur. Puis relancez la commande."
  );
}
verifier(publication, "publication de l'espace supporter");
noter("espace supporter publié", "retrouve");

const supporter = await ouvrirCompte("supporter");
verifier(await supporter.client.rpc("devenir_supporter", { p_quinze_ans: true }), "devenir supporter");
verifier(await supporter.client.rpc("suivre_club", { p_club: clubId }), "suivre le club de démo");
noter("supporter qui suit le club", "retrouve");

console.log(journal.join("\n"));
console.log(
  "\n  ✓ Prêt. Sur /connexion, la zone « Accès rapide (démo) » ouvre les 4 comptes.\n" +
    "    (Le mot de passe n'est jamais affiché : il reste dans DEMO_MOT_DE_PASSE.)\n"
);
