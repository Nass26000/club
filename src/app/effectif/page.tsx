import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ModuleEffectif, type Onglet } from "@/components/effectif/ModuleEffectif";
import { lireTactiques } from "@/lib/effectif/depotTactiques";
import type { Tactique } from "@/lib/effectif/tactique";
import { lireClubActif } from "@/lib/club/session";
import { changerFormation, proposer, reconcilier } from "@/lib/effectif/composition";
import { lireCompositionEnregistree, lireEffectif, type JoueurEffectif } from "@/lib/effectif/depot";
import type { Composition, LigneComposition } from "@/lib/effectif/types";
import { aujourdhuiAParis, matchDeReference, repartir } from "@/lib/joueurs/composition";
import { messageErreur } from "@/lib/messages";
import { listerConvocations, listerEvenements } from "@/lib/presence/depot";
import { lireFeuille } from "@/lib/presence/feuille";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreEffectif };
export const dynamic = "force-dynamic";

type Parametres = { equipe?: string; onglet?: string };

/**
 * E06 — le module Effectif (refonte du 29 novembre, D67 à D71).
 *
 * Une seule lecture sert les deux onglets. La composition affichée vient, dans
 * l'ordre : de la composition enregistrée (D68), de la feuille du prochain
 * match (D66), ou d'une proposition d'après les postes — marquée « non
 * enregistrée ». Le calendrier n'est donc plus nécessaire pour composer.
 */
export default async function PageEffectif({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const parametres = await searchParams;
  const { clubId, estResponsable, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">{textes.erreurs.basePasAJour}</p>
      </Cadre>
    );
  }
  if (clubId === null) redirect("/contexte?erreur=AUCUN_CLUB_ACTIF");

  let donnees;
  try {
    donnees = await lireEffectif(clubId, estResponsable);
  } catch (souci) {
    return (
      <Cadre>
        <p className="message-erreur" data-test="message-erreur">{messageErreur(souci)}</p>
      </Cadre>
    );
  }

  const equipe =
    donnees.equipes.find((element) => element.id === parametres.equipe) ??
    donnees.equipes.find((element) => donnees.equipesEncadrees.includes(element.id)) ??
    donnees.equipes[0] ??
    null;

  const joueursEquipe =
    equipe === null
      ? []
      : donnees.joueurs.filter(
          (joueur) => joueur.archiveLe === null && joueur.equipes.some((element) => element.id === equipe.id)
        );

  // Les tactiques de l'équipe (D72) ; `null` si la migration 0011 manque.
  let tactiques: Tactique[] | null = null;
  if (equipe !== null) {
    try {
      tactiques = await lireTactiques(equipe.id);
    } catch {
      tactiques = [];
    }
  }

  let composition =
    equipe === null ? null : await compositionInitiale(clubId, equipe.id, joueursEquipe, donnees.refonteDisponible);

  // Le dispositif de la tactique active est la formation de la composition.
  const active = tactiques?.find((tactique) => tactique.active);
  if (composition !== null && active !== undefined && composition.formation !== active.dispositif) {
    const postesDe = (id: string) => joueursEquipe.find((joueur) => joueur.id === id)?.postes ?? [];
    composition = {
      ...composition,
      formation: active.dispositif,
      lignes: changerFormation(composition.lignes, active.dispositif, postesDe),
    };
  }
  const ongletDemande = (["liste", "tactique", "consignes"] as const).find((o) => o === parametres.onglet);
  const ongletInitial: Onglet = ongletDemande ?? "gestion";

  return (
    <Cadre>
      <ModuleEffectif
        // Une équipe = un état neuf : jamais la tactique de l'équipe d'avant à l'écran.
        key={equipe?.id ?? "aucune"}
        donnees={donnees}
        equipe={equipe}
        composition={composition}
        ongletInitial={ongletInitial}
        tactiques={tactiques}
        estResponsable={estResponsable}
        demoPermise={estResponsable && process.env.NODE_ENV !== "production"}
      />
    </Cadre>
  );
}

async function compositionInitiale(
  clubId: string,
  equipeId: string,
  joueurs: readonly JoueurEffectif[],
  refonteDisponible: boolean
): Promise<Composition> {
  const ids = joueurs.map((joueur) => joueur.id);
  const postesDe = (id: string) => joueurs.find((joueur) => joueur.id === id)?.postes ?? [];

  // 1. La composition enregistrée, complétée des arrivées, purgée des départs.
  // Une lecture en échec n'est PAS « aucune composition » : on le marque, pour
  // qu'une proposition ne soit pas enregistrée par-dessus la vraie.
  let illisible = false;
  if (refonteDisponible) {
    try {
      const enregistree = await lireCompositionEnregistree(equipeId);
      if (enregistree !== null) {
        return { ...enregistree, lignes: reconcilier(enregistree.lignes, ids), origine: "enregistree" };
      }
    } catch {
      illisible = true;
    }
  }

  // 2. La feuille du prochain match (sinon du dernier), si des titulaires y sont cochés.
  const { evenements } = await listerEvenements(clubId, { equipeId }).catch(() => ({ evenements: [] }));
  const match = matchDeReference(evenements, aujourdhuiAParis());
  if (match !== null) {
    const [feuille, convocations] = await Promise.all([
      lireFeuille(match.id).catch(() => []),
      listerConvocations(match.id).catch(() => []),
    ]);
    const { titulaires, remplacants } = repartir(
      joueurs.map((joueur) => ({ id: joueur.id })),
      feuille,
      convocations
    );
    if (titulaires.length > 0) {
      const lignes: LigneComposition[] = [
        ...titulaires.slice(0, 11).map((joueur, index) => ({ joueur: joueur.id, statut: "titulaire" as const, emplacement: index })),
        ...titulaires.slice(11).map((joueur) => ({ joueur: joueur.id, statut: "remplacant" as const, emplacement: null })),
        ...remplacants.map((joueur) => ({ joueur: joueur.id, statut: "remplacant" as const, emplacement: null })),
      ];
      return {
        formation: "4-3-3",
        capitaine: null,
        lignes: reconcilier(changerFormation(lignes, "4-3-3", postesDe), ids),
        origine: "feuille",
        modifieLe: null,
        illisible,
      };
    }
  }

  // 3. Une proposition d'après les postes, à valider.
  return {
    formation: "4-3-3",
    capitaine: null,
    lignes: proposer(
      "4-3-3",
      joueurs.map((joueur) => ({
        id: joueur.id,
        postes: joueur.postes,
        disponible: joueur.disponibilite === null || joueur.disponibilite === "disponible",
      }))
    ),
    origine: "proposition",
    modifieLe: null,
    illisible,
  };
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-6 pb-28 large:max-w-3xl">
      <h1 className="titre-ecran mb-4 text-accent">{textes.module.titre}</h1>
      {children}
    </main>
  );
}
