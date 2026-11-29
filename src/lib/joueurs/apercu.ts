"use server";

/**
 * La fenêtre joueur de l'onglet « Gestion d'équipe » : tout ce qui ne tient
 * pas déjà dans la page (mesures, présence, temps de jeu), demandé à l'appui
 * sur la carte.
 *
 * Trois règles :
 *   · la base décide : une fiche qu'on n'a pas le droit de voir rend `null`,
 *     sans dire si elle existe (T03) ;
 *   · l'OUVERTURE est journalisée (`noterOuverture`), comme celle de la fiche
 *     complète (CLAUDE.md : « accès aux fiches journalisés »). Pas la lecture :
 *     elle part dès que le doigt touche la carte, et faire défiler un bandeau
 *     du doigt inscrirait au journal des fiches que personne n'a ouvertes ;
 *   · les lectures partent toutes en même temps : la fenêtre attend la plus
 *     lente, pas leur somme.
 */

import { lireClubActif } from "@/lib/club/session";
import { listerDimensionsDuClub } from "@/lib/evaluation/depot";
import { lireResultatsDuJoueur } from "@/lib/evaluation/fiche";
import { couverture, profilParDimension } from "@/lib/evaluation/profil";
import { lireTempsDeJeu, type TempsDeJeu } from "@/lib/presence/feuille";
import { tauxDepuisComptes } from "@/lib/presence/types";
import { clientServeur } from "@/lib/supabase/serveur";

import { journaliserAccesFiche } from "./depot";

export type LigneApercu = {
  dimension: string;
  /** `null` = non évalué (gris). */
  mesure: {
    testNom: string;
    valeur: number;
    unite: string;
    erreurType: number;
    erreurTypeMesuree: boolean;
    decimales: number;
    date: string;
  } | null;
};

export type ApercuJoueur = {
  profil: LigneApercu[];
  mesurees: number;
  total: number;
  /** Faux si le centre d'évaluation n'est pas lisible (migration absente). */
  profilLisible: boolean;
  presence: {
    tauxSaison: number | null;
    tauxQuatreSemaines: number | null;
    serie: number;
    seancesConvoque: number;
  };
  tempsDeJeu: TempsDeJeu | null;
};

const IDENTIFIANT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

export async function lireApercuJoueur(joueurId: string): Promise<ApercuJoueur | null> {
  if (typeof joueurId !== "string" || !IDENTIFIANT.test(joueurId)) return null;

  const { clubId } = await lireClubActif();
  if (clubId === null) return null;

  const supabase = await clientServeur();

  // La fiche est-elle visible, dans le club actif ? C'est la RLS qui répond.
  const { data: visible } = await supabase
    .from("joueurs")
    .select("id")
    .eq("id", joueurId)
    .eq("club_id", clubId)
    .maybeSingle<{ id: string }>();
  if (visible === null) return null;

  const [evaluation, presence, tempsDeJeu] = await Promise.all([
    lireEvaluation(clubId, joueurId),
    lirePresence(joueurId),
    lireTempsDeJeu(joueurId).catch(() => null),
  ]);

  return { ...evaluation, presence, tempsDeJeu };
}

/**
 * La fenêtre s'est ouverte : on l'écrit au journal. La base vérifie elle-même
 * que la fiche est visible, et n'écrit pas deux fois la même consultation en
 * dix minutes (ni celle du titulaire sur sa propre fiche).
 */
export async function noterOuverture(joueurId: string): Promise<void> {
  if (typeof joueurId !== "string" || !IDENTIFIANT.test(joueurId)) return;
  await journaliserAccesFiche(joueurId);
}

async function lireEvaluation(
  clubId: string,
  joueurId: string
): Promise<Pick<ApercuJoueur, "profil" | "mesurees" | "total" | "profilLisible">> {
  try {
    const [resultats, dimensions] = await Promise.all([
      lireResultatsDuJoueur(clubId, joueurId),
      listerDimensionsDuClub(clubId),
    ]);
    const profil = profilParDimension(dimensions, resultats);
    const vues = couverture(profil);
    return {
      profil: profil.map((ligne) => ({
        dimension: ligne.dimension,
        mesure:
          ligne.mesure === null
            ? null
            : {
                testNom: ligne.mesure.testNom,
                valeur: ligne.mesure.valeur,
                unite: ligne.mesure.unite,
                erreurType: ligne.mesure.erreurType,
                erreurTypeMesuree: ligne.mesure.erreurTypeMesuree,
                decimales: ligne.mesure.decimales,
                date: ligne.mesure.date,
              },
      })),
      mesurees: vues.mesurees,
      total: vues.total,
      profilLisible: true,
    };
  } catch {
    // Centre d'évaluation absent ou refusé : « non évalué » reste l'état juste.
    return { profil: [], mesurees: 0, total: 0, profilLisible: false };
  }
}

async function lirePresence(joueurId: string): Promise<ApercuJoueur["presence"]> {
  const vide = { tauxSaison: null, tauxQuatreSemaines: null, serie: 0, seancesConvoque: 0 };
  try {
    const supabase = await clientServeur();
    const [{ data: comptes }, { data: serie }] = await Promise.all([
      supabase
        .from("v_taux_presence")
        .select("seances_convoque, seances_presentes, seances_4s, presentes_4s")
        .eq("joueur_id", joueurId)
        .maybeSingle<{
          seances_convoque: number;
          seances_presentes: number;
          seances_4s: number;
          presentes_4s: number;
        }>(),
      supabase
        .from("v_series_presence")
        .select("serie")
        .eq("joueur_id", joueurId)
        .maybeSingle<{ serie: number }>(),
    ]);
    if (comptes === null) return { ...vide, serie: serie?.serie ?? 0 };
    return {
      tauxSaison: tauxDepuisComptes(comptes.seances_presentes, comptes.seances_convoque),
      tauxQuatreSemaines: tauxDepuisComptes(comptes.presentes_4s, comptes.seances_4s),
      serie: serie?.serie ?? 0,
      seancesConvoque: comptes.seances_convoque,
    };
  } catch {
    return vide;
  }
}
