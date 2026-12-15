/**
 * L'onglet Santé sur la vraie base (D83, migration 0015).
 *
 * Tout est lu et écrit AVEC LES DROITS DE LA PERSONNE CONNECTÉE : les quatre
 * tables sont privées au joueur (RLS). Aucune fonction ne prend l'identifiant
 * d'une personne : on ne lit que « mes » lignes. Jamais de photo : la base ne
 * reçoit que des nombres et un court libellé.
 */

import { ErreurBase, leverSiErreur, tableAbsente } from "@/lib/club/erreurs";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";

import type { ReservationTelephone } from "./operations";
import type { DonneesSante, PasSante, PoidsSante, RepasSante, SourceRepas } from "./types";

export type LectureSante = { etat: "base-pas-a-jour" } | { etat: "pret"; donnees: DonneesSante };

type LigneProfil = { taille_cm: number | null; active_le: string; photo_ia_le: string | null };
type LigneRepas = {
  id: string;
  jour: string;
  libelle: string;
  kcal: number;
  source: SourceRepas;
  cree_le: string;
};
// `numeric` arrive en texte ou en nombre selon le pilote : on relit.
type LignePoids = { id: string; jour: string; poids_kg: number | string };
type LignePas = { id: string; jour: string; pas: number };

export async function lireSante(clubId: string): Promise<LectureSante> {
  const supabase = await clientServeur();
  const [profils, repas, poids, pas] = await Promise.all([
    supabase.from("sante_profils").select("taille_cm, active_le, photo_ia_le").eq("club_id", clubId).returns<LigneProfil[]>(),
    supabase
      .from("sante_repas")
      .select("id, jour, libelle, kcal, source, cree_le")
      .eq("club_id", clubId)
      .order("jour", { ascending: false })
      .limit(400)
      .returns<LigneRepas[]>(),
    supabase
      .from("sante_poids")
      .select("id, jour, poids_kg")
      .eq("club_id", clubId)
      .order("jour", { ascending: true })
      .returns<LignePoids[]>(),
    supabase
      .from("sante_pas")
      .select("id, jour, pas")
      .eq("club_id", clubId)
      .order("jour", { ascending: true })
      .returns<LignePas[]>(),
  ]);
  for (const reponse of [profils, repas, poids, pas]) {
    if (tableAbsente(reponse.error)) return { etat: "base-pas-a-jour" };
    leverSiErreur(reponse.error);
  }
  const profil = profils.data?.[0];
  return {
    etat: "pret",
    donnees: {
      profil:
        profil === undefined
          ? null
          : {
              tailleCm: profil.taille_cm,
              activeLe: profil.active_le.slice(0, 10),
              photoIaLe: profil.photo_ia_le,
            },
      repas: (repas.data ?? []).map(
        (ligne): RepasSante => ({
          id: ligne.id,
          jour: ligne.jour,
          libelle: ligne.libelle,
          kcal: ligne.kcal,
          source: ligne.source,
          creeLe: ligne.cree_le,
        })
      ),
      poids: (poids.data ?? []).map(
        (ligne): PoidsSante => ({ id: ligne.id, jour: ligne.jour, poidsKg: Number(ligne.poids_kg) })
      ),
      pas: (pas.data ?? []).map((ligne): PasSante => ({ id: ligne.id, jour: ligne.jour, pas: ligne.pas })),
    },
  };
}

/** Ce que l'onglet lit sur MA fiche joueur : la taille (IMC) et la date de naissance (D84). */
export type MaFiche = { tailleCm: number | null; dateNaissance: string };

/**
 * MA fiche joueur dans ce club, reliée à mon compte et non archivée : sa
 * taille préremplit l'activation, sa date de naissance ouvre ou ferme l'onglet
 * (15 ans, D84). Le joueur lit sa propre fiche (T03) ; sans fiche, `null`.
 */
export async function maFiche(clubId: string): Promise<MaFiche | null> {
  const moi = (await personneConnectee())?.id;
  if (moi === undefined) return null;
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("joueurs")
    .select("taille_cm, date_naissance")
    .eq("club_id", clubId)
    .eq("user_id", moi)
    .is("archive_le", null)
    .returns<{ taille_cm: number | null; date_naissance: string }[]>();
  if (error !== null) return null;
  const fiche = data?.[0];
  return fiche === undefined ? null : { tailleCm: fiche.taille_cm, dateNaissance: fiche.date_naissance };
}

export async function activerSante(clubId: string, tailleCm: number | null): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.from("sante_profils").insert({ club_id: clubId, taille_cm: tailleCm });
  // Un suivi déjà activé (double toucher) n'est pas une erreur.
  if (error?.code === "23505") return;
  leverSiErreur(error);
}

export async function changerTaille(clubId: string, tailleCm: number | null): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("sante_profils")
    .update({ taille_cm: tailleCm })
    .eq("club_id", clubId)
    .select("club_id");
  leverSiErreur(error);
  // Une écriture refusée par la RLS ne lève rien : elle touche zéro ligne (D60).
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

export async function ajouterRepas(clubId: string, repas: Omit<RepasSante, "creeLe">): Promise<void> {
  const supabase = await clientServeur();
  const { error } = await supabase.from("sante_repas").insert({
    id: repas.id,
    club_id: clubId,
    jour: repas.jour,
    libelle: repas.libelle,
    kcal: repas.kcal,
    source: repas.source,
  });
  // Le même repas envoyé deux fois (même identifiant) : déjà enregistré, rien à faire.
  if (error?.code === "23505") return;
  leverSiErreur(error);
}

export async function supprimerRepas(clubId: string, id: string): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("sante_repas")
    .delete()
    .eq("club_id", clubId)
    .eq("id", id)
    .select("id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

/**
 * Une valeur par jour (poids, pas) : si ce jour existe déjà, on la corrige au
 * lieu d'en créer une seconde (deuxième toucher, autre téléphone).
 */
async function uneParJour(
  table: "sante_poids" | "sante_pas",
  clubId: string,
  id: string,
  jour: string,
  valeurs: { poids_kg: number } | { pas: number }
): Promise<void> {
  const supabase = await clientServeur();
  const { data: existantes, error: lecture } = await supabase
    .from(table)
    .select("id")
    .eq("club_id", clubId)
    .eq("jour", jour)
    .returns<{ id: string }[]>();
  leverSiErreur(lecture);
  const existante = existantes?.[0];
  if (existante !== undefined) {
    const { data, error } = await supabase.from(table).update(valeurs).eq("id", existante.id).select("id");
    leverSiErreur(error);
    if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
    return;
  }
  const { error } = await supabase.from(table).insert({ id, club_id: clubId, jour, ...valeurs });
  if (error?.code === "23505") return;
  leverSiErreur(error);
}

export async function enregistrerPoids(clubId: string, poids: PoidsSante): Promise<void> {
  await uneParJour("sante_poids", clubId, poids.id, poids.jour, { poids_kg: poids.poidsKg });
}

export async function enregistrerPas(clubId: string, pas: PasSante): Promise<void> {
  await uneParJour("sante_pas", clubId, pas.id, pas.jour, { pas: pas.pas });
}

/**
 * Effacer tout MON suivi dans ce club (RGPD) : supprimer le profil efface le
 * reste en cascade. On efface d'abord les lignes une à une, au cas où.
 */
export async function effacerMaSante(clubId: string): Promise<void> {
  const supabase = await clientServeur();
  for (const table of ["sante_repas", "sante_poids", "sante_pas", "sante_profils"] as const) {
    const { error } = await supabase.from(table).delete().eq("club_id", clubId);
    leverSiErreur(error);
  }
}

/** L'accord photo (D84) : la date est posée par la base, quelle que soit celle envoyée. */
export async function changerAccordPhoto(clubId: string, accepte: boolean): Promise<void> {
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("sante_profils")
    .update({ photo_ia_le: accepte ? new Date().toISOString() : null })
    .eq("club_id", clubId)
    .select("club_id");
  leverSiErreur(error);
  if ((data ?? []).length === 0) throw new ErreurBase("ACCES_REFUSE");
}

/** Compter une estimation (D84) : la base vérifie rôle, âge, accord et plafond du jour. */
export async function reserverEstimation(clubId: string): Promise<boolean> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("sante_reserver_estimation", { p_club: clubId });
  // Une panne lève : le joueur lit « ne répond pas », pas « plafond atteint ».
  leverSiErreur(error);
  return data === true;
}

/**
 * Compter une estimation par photo quand le suivi vit dans le téléphone
 * (D122, migration 0029) : la base ne connaît pas le suivi ; elle vérifie le
 * rôle, l'âge, l'accord photo noté (D123) et le compteur (8 par jour et par
 * personne, 400 pour toute la base). `"absent"` : la 0029 n'est pas jouée.
 */
export async function reserverEstimationTelephone(clubId: string): Promise<ReservationTelephone> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("sante_reserver_estimation_telephone", { p_club: clubId });
  if (tableAbsente(error)) return "absent";
  // Une panne lève : le joueur lit « ne répond pas », pas « plafond atteint ».
  leverSiErreur(error);
  return data === "ok" || data === "plafond" || data === "sans-accord" ? data : "ferme";
}

/**
 * Noter que le joueur donne ou retire son accord photo (D123, migration 0029).
 * Sans club (`null`), un retrait vaut pour tous les accords de la personne.
 * La base rend SA date (ISO), `null` quand donner n'est pas permis, et
 * `"absent"` quand la 0029 n'est pas jouée.
 */
export async function noterAccordPhoto(
  clubId: string | null,
  accord: boolean,
  texte: string
): Promise<string | null | "absent"> {
  const supabase = await clientServeur();
  const { data, error } = await supabase.rpc("sante_noter_accord_photo", {
    p_club: clubId,
    p_accord: accord,
    p_texte: texte,
  });
  if (tableAbsente(error)) return "absent";
  leverSiErreur(error);
  return typeof data === "string" && !Number.isNaN(Date.parse(data)) ? new Date(data).toISOString() : null;
}
