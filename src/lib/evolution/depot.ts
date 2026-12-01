/**
 * L'espace joueur sur la vraie base (D78).
 *
 * Tout est lu AVEC LES DROITS DU JOUEUR (client serveur, RLS) : sa fiche, ses
 * mesures publiées, les événements de ses équipes, son temps de jeu. Aucune
 * adresse ne prend d'identifiant : on part de « la fiche reliée à mon compte »,
 * on ne peut donc pas demander l'espace d'un autre.
 */

import { tableAbsente } from "@/lib/club/erreurs";
import { lireResultatsDuJoueur, type ResultatJoueur } from "@/lib/evaluation/fiche";
import { listerEvenements } from "@/lib/evenements/depot";
import { lireTempsDeJeu } from "@/lib/evenements/feuille";
import type { Evenement } from "@/lib/evenements/types";
import { aujourdhuiAParis } from "@/lib/joueurs/composition";
import { adressesPhotos, journaliserAccesFiche, lireJoueur } from "@/lib/joueurs/depot";
import { clientServeur, personneConnectee } from "@/lib/supabase/serveur";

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

  const supabase = await clientServeur();
  const { data: fiches, error } = await supabase
    .from("joueurs")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", moi)
    .returns<{ id: string }[]>();
  if (tableAbsente(error)) return { etat: "base-pas-a-jour" };

  const ficheId = (fiches ?? [])[0]?.id;
  if (ficheId === undefined) return { etat: "sans-fiche" };

  const fiche = await lireJoueur(ficheId, clubId);
  if (fiche === null) return { etat: "sans-fiche" };
  // Comme la fiche : la base ne journalise pas la lecture de SA propre fiche,
  // mais c'est à elle d'en décider, pas à l'écran.
  await journaliserAccesFiche(ficheId);

  const { joueur, rattachements } = fiche;
  const equipesActives = rattachements.filter((lien) => lien.jusqu === null);
  const idsEquipes = new Set(equipesActives.map((lien) => lien.equipeId));

  const [resultats, evenements, stats, photos] = await Promise.all([
    // Le centre d'évaluation absent ou muet : « non évalué » reste juste.
    lireResultatsDuJoueur(clubId, ficheId).catch((): ResultatJoueur[] => []),
    listerEvenements(clubId, { depuis: aujourdhuiAParis() }).catch(() => ({
      evenements: [] as Evenement[],
      basePasAJour: false,
    })),
    lireTempsDeJeu(ficheId).catch(() => null),
    adressesPhotos([joueur]),
  ]);

  // Les rendez-vous de SES équipes : un responsable qui a aussi une fiche
  // verrait sinon ceux de tout le club.
  const aVenir = evenements.evenements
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
        equipes: equipesActives.map((lien) => lien.equipeNom),
      },
      tests: regrouperParTest(resultats),
      aVenir,
      stats,
      ficheHref: `/joueurs/${ficheId}`,
      maquette: null,
    },
  };
}
