"use server";

/**
 * La fenêtre joueur de l'onglet « Gestion d'équipe » : tout ce qui ne tient
 * pas déjà dans la page (mesures, temps de jeu), demandé à l'appui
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
 *     lente, pas leur somme ;
 *   · le garde du module (D104) : l'Effectif pour le staff, l'Évolution pour
 *     le joueur (sa propre fiche), comme la fiche complète `/joueurs/<id>`.
 */

import { lireClubActif } from "@/lib/club/session";
import { listerDimensionsDuClub } from "@/lib/evaluation/depot";
import { lireResultatsDuJoueur } from "@/lib/evaluation/fiche";
import { couverture, profilParDimension } from "@/lib/evaluation/profil";
import { lireTempsDeJeu, type TempsDeJeu } from "@/lib/evenements/feuille";
import { estIdentifiant } from "@/lib/forme";
import { exigerModuleAction, moduleDeLaFiche } from "@/lib/modules/acces";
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
  tempsDeJeu: TempsDeJeu | null;
};

export async function lireApercuJoueur(joueurId: string): Promise<ApercuJoueur | null> {
  if (!estIdentifiant(joueurId)) return null;
  if ((await exigerModuleAction(await moduleDeLaFiche())) === null) return null;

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

  const [evaluation, tempsDeJeu] = await Promise.all([
    lireEvaluation(clubId, joueurId),
    lireTempsDeJeu(joueurId).catch(() => null),
  ]);

  return { ...evaluation, tempsDeJeu };
}

/**
 * La fenêtre s'est ouverte : on l'écrit au journal. La base vérifie elle-même
 * que la fiche est visible, et n'écrit pas deux fois la même consultation en
 * dix minutes (ni celle du titulaire sur sa propre fiche).
 */
export async function noterOuverture(joueurId: string): Promise<void> {
  if (!estIdentifiant(joueurId)) return;
  if ((await exigerModuleAction(await moduleDeLaFiche())) === null) return;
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
