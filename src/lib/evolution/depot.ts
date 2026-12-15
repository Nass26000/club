/**
 * L'espace joueur sur la vraie base (D78).
 *
 * Tout est lu AVEC LES DROITS DU JOUEUR (client serveur, RLS) : sa fiche, ses
 * mesures publiées, les événements de ses équipes, son temps de jeu. Aucune
 * adresse ne prend d'identifiant : on part de « la fiche reliée à mon compte »,
 * on ne peut donc pas demander l'espace d'un autre.
 */

import { estErreurBase } from "@/lib/club/erreurs";
import { listerJournees, listerProtocoles } from "@/lib/evaluation/depot";
import { lireResultatsDuJoueur, type ResultatJoueur } from "@/lib/evaluation/fiche";
import { listerEvenements } from "@/lib/evenements/depot";
import { lireTempsDeJeu } from "@/lib/evenements/feuille";
import type { Evenement } from "@/lib/evenements/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import {
  adressesPhotos,
  journaliserAccesFiche,
  lireEquipesActives,
  lireFicheDuCompte,
} from "@/lib/joueurs/depot";
import type { Joueur } from "@/lib/joueurs/types";
import { personneConnectee } from "@/lib/supabase/serveur";

import { regrouperParTest } from "./calculs";
import type { EspaceJoueur, RendezVousJoueur } from "./types";

/** On montre les prochains, pas toute la saison. */
export const RENDEZ_VOUS_AFFICHES = 6;

export type LectureEspace =
  | { etat: "sans-fiche" }
  | { etat: "base-pas-a-jour" }
  | { etat: "pret"; espace: EspaceJoueur };

export function enRendezVous(evenement: Evenement): RendezVousJoueur {
  return {
    id: evenement.id,
    type: evenement.type,
    date: evenement.date,
    heure: evenement.heure,
    lieu: evenement.lieu,
    objectif: evenement.objectif,
    adversaire: evenement.adversaire,
    domicile: evenement.domicile,
    equipeNom: evenement.equipeNom,
  };
}

export async function lireEspaceJoueur(clubId: string): Promise<LectureEspace> {
  const moi = (await personneConnectee())?.id;
  if (moi === undefined) return { etat: "sans-fiche" };

  // Tout ce qui ne dépend pas de la fiche part en même temps qu'elle (D120).
  // Les deux premières sont gardées pour la requête (`cache`) et relues plus bas
  // par `lireResultatsDuJoueur` : c'est là que leur échec compte, pas ici.
  listerJournees(clubId).catch(() => null);
  listerProtocoles(clubId).catch(() => null);
  const prochains = listerEvenements(clubId, { depuis: aujourdhuiAParis() })
    .then((lu) => lu.evenements)
    .catch((): Evenement[] => []);

  let joueur: Joueur | null;
  try {
    joueur = await lireFicheDuCompte(clubId, moi);
  } catch (souci) {
    if (estErreurBase(souci) && souci.code === "BASE_PAS_A_JOUR") {
      return { etat: "base-pas-a-jour" };
    }
    throw souci;
  }
  if (joueur === null) return { etat: "sans-fiche" };

  const [equipesActives, resultats, evenements, stats, photos] = await Promise.all([
    lireEquipesActives(joueur),
    // Le centre d'évaluation absent ou muet : « non évalué » reste juste.
    lireResultatsDuJoueur(clubId, joueur.id).catch((): ResultatJoueur[] => []),
    prochains,
    lireTempsDeJeu(joueur.id).catch(() => null),
    adressesPhotos([joueur]),
    // Comme la fiche : la base ne journalise pas la lecture de SA propre fiche,
    // mais c'est à elle d'en décider, pas à l'écran.
    journaliserAccesFiche(joueur.id),
  ]);

  // Les rendez-vous de SES équipes : un responsable qui a aussi une fiche
  // verrait sinon ceux de tout le club.
  const idsEquipes = new Set(equipesActives.map((equipe) => equipe.id));
  const aVenir = evenements
    .filter((evenement) => evenement.annuleLe === null && idsEquipes.has(evenement.equipeId))
    .slice(0, RENDEZ_VOUS_AFFICHES)
    .map(enRendezVous);

  return {
    etat: "pret",
    espace: {
      identite: {
        prenom: joueur.prenom,
        nom: joueur.nom,
        numero: joueur.numero,
        postes: joueur.postes,
        piedFort: joueur.piedFort,
        nationalite: joueur.nationalite,
        photo: photos.get(joueur.id) ?? null,
        equipes: equipesActives.map((equipe) => equipe.nom),
      },
      tests: regrouperParTest(resultats),
      aVenir,
      stats,
      ficheHref: `/joueurs/${joueur.id}`,
    },
  };
}
