// Prépare le club de démonstration de l'accès rapide (D105).
//
// Lancer :  npm run demo:preparer
//
// Crée (ou retrouve) les 4 comptes de démo, le club « XI Démo FC », son
// effectif (Karim Amrani et ses coéquipiers), 3 matchs joués, 1 match et
// 1 entraînement à venir, et publie l'espace supporter du club. Relancer la
// commande ne crée rien en double : elle retrouve ce qui existe déjà.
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

/** AAAA-MM-JJ, à `decalage` jours d'aujourd'hui. */
function jour(decalage) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + decalage);
  return date.toISOString().slice(0, 10);
}

async function preparerCalendrier(admin, clubId, equipeId) {
  const existants = verifier(
    await admin.client
      .from("evenements")
      .select("id, type, date, adversaire")
      .eq("club_id", clubId),
    "lecture du calendrier"
  );
  const aujourdhui = jour(0);

  for (const match of fixtures.matchsJoues) {
    if (existants.some((ligne) => ligne.type === "match" && ligne.adversaire === match.adversaire)) {
      noter(`match contre ${match.adversaire}`, "retrouve");
      continue;
    }
    const cree = verifier(
      await admin.client
        .from("evenements")
        .insert({
          club_id: clubId,
          equipe_id: equipeId,
          type: "match",
          date: jour(-match.joursAvant),
          heure: match.heure,
          lieu: match.lieu,
          adversaire: match.adversaire,
          domicile: match.domicile,
          competition: match.competition,
        })
        .select("id"),
      `match contre ${match.adversaire}`
    );
    // Le score se saisit après le match : une modification, comme dans l'application.
    verifier(
      await admin.client
        .from("evenements")
        .update({ score_pour: match.scorePour, score_contre: match.scoreContre })
        .eq("id", cree[0].id)
        .select("id"),
      `score du match contre ${match.adversaire}`
    );
    noter(`match contre ${match.adversaire} (${match.scorePour}-${match.scoreContre})`, "cree");
  }

  const avenir = fixtures.matchAVenir;
  if (existants.some((ligne) => ligne.type === "match" && ligne.adversaire === avenir.adversaire && ligne.date >= aujourdhui)) {
    noter(`match à venir contre ${avenir.adversaire}`, "retrouve");
  } else {
    verifier(
      await admin.client.from("evenements").insert({
        club_id: clubId,
        equipe_id: equipeId,
        type: "match",
        date: jour(avenir.joursApres),
        heure: avenir.heure,
        lieu: avenir.lieu,
        adversaire: avenir.adversaire,
        domicile: avenir.domicile,
        competition: avenir.competition,
      }),
      `match à venir contre ${avenir.adversaire}`
    );
    noter(`match à venir contre ${avenir.adversaire}`, "cree");
  }

  const seance = fixtures.entrainementAVenir;
  if (existants.some((ligne) => ligne.type === "seance" && ligne.date >= aujourdhui)) {
    noter("entraînement à venir", "retrouve");
  } else {
    verifier(
      await admin.client.from("evenements").insert({
        club_id: clubId,
        equipe_id: equipeId,
        type: "seance",
        date: jour(seance.joursApres),
        heure: seance.heure,
        lieu: seance.lieu,
        objectif: seance.objectif,
      }),
      "entraînement à venir"
    );
    noter("entraînement à venir", "cree");
  }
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

let nouveaux = 0;
for (const coequipier of fixtures.coequipiers) {
  if ((await ficheJoueur(admin, clubId, equipeId, coequipier)).cree) nouveaux += 1;
}
noter(
  `${fixtures.coequipiers.length} coéquipiers${nouveaux > 0 ? ` (${nouveaux} nouveaux)` : ""}`,
  nouveaux > 0 ? "cree" : "retrouve"
);

await preparerCalendrier(admin, clubId, equipeId);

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
