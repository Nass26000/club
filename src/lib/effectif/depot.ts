/**
 * Le dépôt du module Effectif refondu : UNE lecture pour les deux onglets
 * (gestion d'équipe et liste), et les écritures de la composition, des notes,
 * de l'archivage.
 *
 * Discipline du projet : les filtres `club_id` choisissent quoi afficher, la
 * RLS décide de ce qui est permis. Pas de jointure imbriquée : quelques
 * requêtes simples, lancées EN MÊME TEMPS, rassemblées ici (pas de N+1).
 */

import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import type { Equipe } from "@/lib/club/types";
import {
  adressesPhotos,
  cheminPhoto,
  COMPARTIMENT_PHOTOS,
  nomsDesProfils,
} from "@/lib/joueurs/depot";
import type { Joueur, PiedFort, Poste } from "@/lib/joueurs/types";
import type { TempsDeJeu } from "@/lib/evenements/feuille";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { lireToutesLesLignes } from "@/lib/supabase/pages";
import { clientServeur } from "@/lib/supabase/serveur";

import type { SaisieFiche } from "./fiche";
import {
  estAttribut,
  estFormation,
  type Acceleration,
  type Attribut,
  type Composition,
  type Disponibilite,
  type LigneComposition,
  type NoteActuelle,
  type Objectif,
  type StatutAdministratif,
  type StyleJeu,
} from "./types";

/** La fiche de base, sans le consentement au partage : il appartient au joueur (D36). */
export type JoueurEffectif = Omit<Joueur, "consentementPartageLe"> & {
  poidsKg: number | null;
  photo: string | null;
  numeroLicence: string | null;
  dateArrivee: string | null;
  statutAdministratif: StatutAdministratif | null;
  archiveLe: string | null;
  disponibilite: Disponibilite | null;
  reprisePrevue: string | null;
  forme: number | null;
  moral: number | null;
  conditionPct: number | null;
  energiePct: number | null;
  roleSportif: string | null;
  objectifTactique: Objectif | null;
  typeAcceleration: Acceleration | null;
  stylesJeu: StyleJeu[];
  etatMajLe: string | null;
  equipes: { id: string; nom: string }[];
  notes: Partial<Record<Attribut, NoteActuelle>>;
  tempsDeJeu: TempsDeJeu | null;
  /** Affichage seulement : la base décide (politique de modification). */
  peutModifier: boolean;
};

export type DonneesEffectif = {
  joueurs: JoueurEffectif[];
  equipes: Equipe[];
  /** Les équipes que la personne encadre : composition modifiable. */
  equipesEncadrees: string[];
};

/** Les dates de consentement, telles qu'en base. */
type Consentements = Pick<Joueur, "consentementDonneesLe" | "consentementRepresentantLe">;

type LigneJoueur = {
  id: string;
  club_id: string;
  user_id: string | null;
  prenom: string;
  nom: string;
  date_naissance: string;
  postes: Poste[];
  pied_fort: PiedFort;
  numero: number | null;
  taille_cm: number | null;
  nationalite: string | null;
  photo_le: string | null;
  poids_kg: number | null;
  numero_licence: string | null;
  date_arrivee: string | null;
  statut_administratif: StatutAdministratif | null;
  archive_le: string | null;
  disponibilite: Disponibilite | null;
  reprise_prevue: string | null;
  forme: number | null;
  moral: number | null;
  condition_pct: number | null;
  energie_pct: number | null;
  role_sportif: string | null;
  objectif_tactique: Objectif | null;
  type_acceleration: Acceleration | null;
  styles_jeu: StyleJeu[] | null;
  etat_maj_le: string | null;
  consentement_donnees_le: string | null;
  representant_legal_nom: string | null;
  representant_legal_contact: string | null;
  consentement_representant_le: string | null;
};

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

export async function lireEffectif(
  clubId: string,
  estResponsable: boolean
): Promise<DonneesEffectif> {
  const supabase = await clientServeur();
  const aujourdhui = aujourdhuiAParis();

  const [joueursLus, equipesLues, liens, notesLues, temps] = await Promise.all([
    supabase
      .from("joueurs")
      .select(
        "id, club_id, user_id, prenom, nom, date_naissance, postes, pied_fort, numero, " +
          "taille_cm, nationalite, photo_le, poids_kg, numero_licence, date_arrivee, " +
          "statut_administratif, archive_le, disponibilite, reprise_prevue, forme, moral, " +
          "condition_pct, energie_pct, role_sportif, objectif_tactique, type_acceleration, " +
          "styles_jeu, etat_maj_le, consentement_donnees_le, representant_legal_nom, " +
          "representant_legal_contact, consentement_representant_le"
      )
      .eq("club_id", clubId)
      .order("numero", { ascending: true, nullsFirst: false })
      .order("nom", { ascending: true })
      .returns<LigneJoueur[]>(),
    supabase
      .from("equipes")
      .select("id, club_id, saison_id, nom, categorie")
      .eq("club_id", clubId)
      // L'équipe première d'abord, comme dans `listerEquipes`.
      .order("categorie", { ascending: false })
      .order("nom", { ascending: true })
      .returns<
        { id: string; club_id: string; saison_id: string | null; nom: string; categorie: Equipe["categorie"] }[]
      >(),
    supabase
      .from("joueurs_equipes")
      .select("joueur_id, equipe_id")
      .eq("club_id", clubId)
      .lte("depuis", aujourdhui)
      .or(`jusqu.is.null,jusqu.gte.${aujourdhui}`)
      .returns<{ joueur_id: string; equipe_id: string }[]>(),
    // 18 qualités par joueur : au-delà de 55 joueurs, une seule lecture serait coupée.
    lireToutesLesLignes((de, a) =>
      supabase
        .from("v_notes_actuelles")
        .select("joueur_id, attribut, note, note_precedente, evalue_le")
        .eq("club_id", clubId)
        .order("joueur_id", { ascending: true })
        .order("attribut", { ascending: true })
        .range(de, a)
        .returns<
          { joueur_id: string; attribut: string; note: number; note_precedente: number | null; evalue_le: string }[]
        >()
    ),
    supabase
      .from("v_temps_jeu")
      .select(
        "joueur_id, matchs_joues, matchs_titulaire, minutes, buts, passes_d, cartons_jaunes, cartons_rouges"
      )
      .eq("club_id", clubId)
      .returns<
        {
          joueur_id: string;
          matchs_joues: number;
          matchs_titulaire: number;
          minutes: number;
          buts: number;
          passes_d: number;
          cartons_jaunes: number;
          cartons_rouges: number;
        }[]
      >(),
  ]);

  leverSiErreur(joueursLus.error);
  leverSiErreur(equipesLues.error);
  leverSiErreur(notesLues.error);
  // Sans ces deux lectures, l'écran montrerait des joueurs « sans équipe » ou
  // « aucun match » : une erreur vaut mieux qu'un affichage faux.
  leverSiErreur(liens.error);
  if (!tableAbsente(temps.error)) leverSiErreur(temps.error);

  const equipes: Equipe[] = (equipesLues.data ?? []).map((ligne) => ({
    id: ligne.id,
    clubId: ligne.club_id,
    saisonId: ligne.saison_id,
    nom: ligne.nom,
    categorie: ligne.categorie,
  }));
  const nomEquipe = new Map(equipes.map((equipe) => [equipe.id, equipe.nom]));

  const equipesParJoueur = new Map<string, { id: string; nom: string }[]>();
  for (const lien of liens.data ?? []) {
    const liste = equipesParJoueur.get(lien.joueur_id) ?? [];
    if (!liste.some((element) => element.id === lien.equipe_id)) {
      liste.push({ id: lien.equipe_id, nom: nomEquipe.get(lien.equipe_id) ?? "" });
    }
    equipesParJoueur.set(lien.joueur_id, liste);
  }

  const notesParJoueur = new Map<string, Partial<Record<Attribut, NoteActuelle>>>();
  for (const ligne of notesLues.data) {
    if (!estAttribut(ligne.attribut)) continue;
    const notes = notesParJoueur.get(ligne.joueur_id) ?? {};
    notes[ligne.attribut] = {
      attribut: ligne.attribut,
      note: ligne.note,
      precedente: ligne.note_precedente,
      evalueLe: ligne.evalue_le,
    };
    notesParJoueur.set(ligne.joueur_id, notes);
  }

  const tempsParJoueur = new Map(
    (temps.data ?? []).map((ligne) => [
      ligne.joueur_id,
      {
        matchsJoues: ligne.matchs_joues,
        matchsTitulaire: ligne.matchs_titulaire,
        minutes: ligne.minutes,
        buts: ligne.buts,
        passesD: ligne.passes_d,
        cartonsJaunes: ligne.cartons_jaunes,
        cartonsRouges: ligne.cartons_rouges,
      },
    ])
  );

  // Les équipes que la personne encadre : une question par équipe (deux au
  // pilote), posée à la base plutôt que déduite du rôle affiché.
  const brutes = joueursLus.data ?? [];
  const [encadrees, photos] = await Promise.all([
    Promise.all(
      equipes.map(async (equipe) => {
        const { data } = await supabase.rpc("encadre_l_equipe", { p_equipe: equipe.id });
        return data === true ? equipe.id : null;
      })
    ),
    adressesPhotos(
      brutes.map((ligne) => ({ id: ligne.id, clubId: ligne.club_id, photoLe: ligne.photo_le }))
    ),
  ]);
  const equipesEncadrees = encadrees.filter((id): id is string => id !== null);

  const joueurs = brutes.map((ligne): JoueurEffectif => {
    const siennes = equipesParJoueur.get(ligne.id) ?? [];
    return {
      id: ligne.id,
      clubId: ligne.club_id,
      userId: ligne.user_id,
      prenom: ligne.prenom,
      nom: ligne.nom,
      dateNaissance: ligne.date_naissance,
      postes: ligne.postes,
      piedFort: ligne.pied_fort,
      numero: ligne.numero,
      tailleCm: ligne.taille_cm,
      poidsKg: ligne.poids_kg,
      nationalite: ligne.nationalite,
      photo: photos.get(ligne.id) ?? null,
      photoLe: ligne.photo_le,
      numeroLicence: ligne.numero_licence,
      dateArrivee: ligne.date_arrivee,
      statutAdministratif: ligne.statut_administratif,
      archiveLe: ligne.archive_le,
      disponibilite: ligne.disponibilite,
      reprisePrevue: ligne.reprise_prevue,
      forme: ligne.forme,
      moral: ligne.moral,
      conditionPct: ligne.condition_pct,
      energiePct: ligne.energie_pct,
      roleSportif: ligne.role_sportif,
      objectifTactique: ligne.objectif_tactique,
      typeAcceleration: ligne.type_acceleration,
      stylesJeu: ligne.styles_jeu ?? [],
      etatMajLe: ligne.etat_maj_le,
      consentementDonneesLe: ligne.consentement_donnees_le,
      representantLegalNom: ligne.representant_legal_nom,
      representantLegalContact: ligne.representant_legal_contact,
      consentementRepresentantLe: ligne.consentement_representant_le,
      equipes: siennes,
      notes: notesParJoueur.get(ligne.id) ?? {},
      tempsDeJeu: tempsParJoueur.get(ligne.id) ?? null,
      peutModifier: estResponsable || siennes.some((equipe) => equipesEncadrees.includes(equipe.id)),
    };
  });

  return { joueurs, equipes, equipesEncadrees };
}

/** La composition enregistrée d'une équipe, ou `null`. */
export async function lireCompositionEnregistree(
  equipeId: string
): Promise<Omit<Composition, "origine"> | null> {
  const supabase = await clientServeur();
  const { data: composition, error } = await supabase
    .from("compositions")
    .select("id, formation, capitaine_id, modifie_le")
    .eq("equipe_id", equipeId)
    .maybeSingle<{ id: string; formation: string; capitaine_id: string | null; modifie_le: string }>();
  leverSiErreur(error);
  if (composition === null || !estFormation(composition.formation)) return null;

  const { data: lignes, error: erreurLignes } = await supabase
    .from("composition_joueurs")
    .select("joueur_id, statut, emplacement")
    .eq("composition_id", composition.id)
    .returns<{ joueur_id: string; statut: LigneComposition["statut"]; emplacement: number | null }[]>();
  leverSiErreur(erreurLignes);

  return {
    formation: composition.formation,
    capitaine: composition.capitaine_id,
    modifieLe: composition.modifie_le,
    lignes: (lignes ?? []).map((ligne) => ({
      joueur: ligne.joueur_id,
      statut: ligne.statut,
      emplacement: ligne.emplacement,
    })),
  };
}

// ---------------------------------------------------------------------------
// Écritures
// ---------------------------------------------------------------------------

export async function enregistrerComposition(
  equipeId: string,
  composition: Pick<Composition, "formation" | "capitaine" | "lignes">
): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.rpc("enregistrer_composition", {
    p_equipe: equipeId,
    p_formation: composition.formation,
    p_capitaine: composition.capitaine,
    p_lignes: composition.lignes,
  });
  leverSiErreur(error);
}

function colonnesFiche(fiche: SaisieFiche, existant: Consentements | null) {
  const maintenant = new Date().toISOString();
  return {
    prenom: fiche.prenom,
    nom: fiche.nom,
    date_naissance: fiche.dateNaissance,
    postes: fiche.postes,
    pied_fort: fiche.piedFort,
    numero: fiche.numero,
    taille_cm: fiche.tailleCm,
    nationalite: fiche.nationalite,
    poids_kg: fiche.poidsKg,
    numero_licence: fiche.numeroLicence,
    date_arrivee: fiche.dateArrivee,
    statut_administratif: fiche.statutAdministratif,
    disponibilite: fiche.disponibilite,
    reprise_prevue: fiche.reprisePrevue,
    forme: fiche.forme,
    moral: fiche.moral,
    condition_pct: fiche.conditionPct,
    energie_pct: fiche.energiePct,
    role_sportif: fiche.roleSportif,
    objectif_tactique: fiche.objectifTactique,
    type_acceleration: fiche.typeAcceleration,
    styles_jeu: fiche.stylesJeu.length === 0 ? null : fiche.stylesJeu,
    // Un consentement garde sa date d'origine : on ne la réécrit pas à chaque enregistrement.
    consentement_donnees_le: fiche.consentementDonnees
      ? (existant?.consentementDonneesLe ?? maintenant)
      : null,
    representant_legal_nom: fiche.representantLegalNom,
    representant_legal_contact: fiche.representantLegalContact,
    consentement_representant_le: fiche.consentementRepresentant
      ? (existant?.consentementRepresentantLe ?? maintenant)
      : null,
  };
}

/**
 * Crée la fiche complète d'un seul tenant, par `creer_joueur_complet()` : si
 * une partie est refusée (licence en double…), rien n'est créé. Jamais de
 * fiche à moitié, jamais de doublon au second essai.
 */
export async function creerFicheComplete(
  clubId: string,
  equipeId: string | null,
  fiche: SaisieFiche
): Promise<string> {
  const supabase = await clientServeur();
  const colonnes = colonnesFiche(fiche, null);
  const { data, error } = await supabase.rpc("creer_joueur_complet", {
    p_club: clubId,
    p_prenom: fiche.prenom,
    p_nom: fiche.nom,
    p_date_naissance: fiche.dateNaissance,
    p_postes: fiche.postes,
    p_pied_fort: fiche.piedFort,
    p_numero: fiche.numero,
    p_equipe: equipeId,
    p_reste: {
      ...colonnes,
      consentement_donnees: fiche.consentementDonnees,
      consentement_representant: fiche.consentementRepresentant,
    },
  });
  leverSiErreur(error);
  if (typeof data !== "string") throw new ErreurBase("ACCES_REFUSE");
  return data;
}

/** Les dates de consentement EN BASE : jamais celles qu'envoie le navigateur. */
export async function lireConsentements(joueurId: string): Promise<Consentements | null> {
  const supabase = await clientServeur();
  const { data } = await supabase
    .from("joueurs")
    .select("consentement_donnees_le, consentement_representant_le")
    .eq("id", joueurId)
    .maybeSingle<{ consentement_donnees_le: string | null; consentement_representant_le: string | null }>();
  if (data === null) return null;
  return {
    consentementDonneesLe: data.consentement_donnees_le,
    consentementRepresentantLe: data.consentement_representant_le,
  };
}

export async function modifierFicheComplete(
  joueurId: string,
  fiche: SaisieFiche,
  existant: Consentements | null
): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .update(colonnesFiche(fiche, existant))
    .eq("id", joueurId)
    .select("id");
  leverSiErreur(error);
  // Une écriture refusée par la RLS ne lève rien : elle touche zéro ligne (D60).
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

/** Ne change que le rôle et l'objectif : le geste « Modifier le rôle » de la pop-up. */
export async function modifierRole(
  joueurId: string,
  role: string | null,
  objectif: Objectif | null
): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .update({ role_sportif: role, objectif_tactique: objectif })
    .eq("id", joueurId)
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

export async function changerArchivage(joueurId: string, archiver: boolean): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .update({ archive_le: archiver ? new Date().toISOString() : null })
    .eq("id", joueurId)
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

/** Suppression définitive : la photo d'abord (RGPD), puis la fiche. Responsable seulement (RLS). */
export async function supprimerDefinitivement(clubId: string, joueurId: string): Promise<void> {
  const supabase = await clientServeur();
  // Le droit d'abord : un entraîneur peut retirer une photo, pas supprimer une
  // fiche. Sans ce contrôle, sa tentative effaçait la photo puis échouait.
  const { data: responsable } = await supabase.rpc("a_role", { p_club: clubId, p_role: "responsable" });
  if (responsable !== true) throw new ErreurBase("ACCES_REFUSE");
  // `remove` ne lève pas, il rend son erreur : sans photo retirée, on garde la
  // fiche, sinon plus personne n'aurait le droit d'effacer le fichier (RGPD).
  const { error: erreurPhoto } = await supabase.storage
    .from(COMPARTIMENT_PHOTOS)
    .remove([cheminPhoto(clubId, joueurId)]);
  if (erreurPhoto !== null) throw new ErreurBase("ACCES_REFUSE");
  const { data, error } = await supabase
    .from("joueurs")
    .delete()
    .eq("id", joueurId)
    .eq("club_id", clubId)
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

export async function ajouterNotes(
  clubId: string,
  joueurId: string,
  notes: readonly { attribut: Attribut; note: number }[],
  evalueLe: string
): Promise<void> {
  if (notes.length === 0) return;
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("notes_joueur")
    .insert(
      notes.map((note) => ({
        club_id: clubId,
        joueur_id: joueurId,
        attribut: note.attribut,
        note: note.note,
        evalue_le: evalueLe,
      }))
    )
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length !== notes.length) throw new ErreurBase("ACCES_REFUSE");
}

export type NoteHistorique = { attribut: Attribut; note: number; evalueLe: string; auteur: string | null };

/** L'historique des notes d'un joueur, du plus récent au plus ancien. */
export async function lireHistoriqueNotes(joueurId: string): Promise<NoteHistorique[]> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("notes_joueur")
    .select("attribut, note, evalue_le, auteur_id")
    .eq("joueur_id", joueurId)
    .order("evalue_le", { ascending: false })
    .order("cree_le", { ascending: false })
    .limit(200)
    .returns<{ attribut: string; note: number; evalue_le: string; auteur_id: string | null }[]>();
  if (error !== null) return [];

  const noms = await nomsDesProfils((data ?? []).map((ligne) => ligne.auteur_id));

  return (data ?? [])
    .filter((ligne) => estAttribut(ligne.attribut))
    .map((ligne) => ({
      attribut: ligne.attribut as Attribut,
      note: ligne.note,
      evalueLe: ligne.evalue_le,
      auteur: ligne.auteur_id === null ? null : (noms.get(ligne.auteur_id) ?? null),
    }));
}

/** Les postes de quelques joueurs : pour replacer les titulaires quand le dispositif change. */
export async function lirePostes(joueurIds: readonly string[]): Promise<Map<string, Poste[]>> {
  if (joueurIds.length === 0) return new Map();
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .select("id, postes")
    .in("id", [...joueurIds])
    .returns<{ id: string; postes: Poste[] }[]>();
  // Sans les postes, les titulaires seraient replacés au hasard par-dessus la vraie composition.
  leverSiErreur(error);
  return new Map((data ?? []).map((ligne) => [ligne.id, ligne.postes]));
}
