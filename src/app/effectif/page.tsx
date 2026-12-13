import { EnTeteModule } from "@/components/EnTeteModule";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ModuleEffectif, type Onglet } from "@/components/effectif/ModuleEffectif";
import { BasePasAJour, MessageErreur } from "@/components/MessagesEtat";
import { lireTactiques } from "@/lib/effectif/depotTactiques";
import { lireClubActif } from "@/lib/club/session";
import { exigerModule } from "@/lib/modules/acces";
import { lireEvenementsComportement } from "@/lib/comportement/depot";
import { changerFormation, proposer, reconcilier } from "@/lib/effectif/composition";
import { lireCompositionEnregistree, lireEffectif, type JoueurEffectif } from "@/lib/effectif/depot";
import type { Composition, LigneComposition } from "@/lib/effectif/types";
import { aujourdhuiAParis, matchDeReference, repartir } from "@/lib/joueurs/composition";
import { listerEvenements } from "@/lib/evenements/depot";
import { lireFeuille } from "@/lib/evenements/feuille";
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
  // Non connecté : la connexion ; module hors de son espace ou fermé : 404 (D104).
  await exigerModule("effectif", { suite: "/effectif" });

  const parametres = await searchParams;
  const { clubId, estResponsable, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <BasePasAJour />
      </Cadre>
    );
  }
  if (clubId === null) redirect("/accueil");

  let donnees;
  // Les événements de comportement (D100) : la base ne rend que ceux des
  // joueurs que la personne encadre ; un joueur n'en lit aucun.
  // Une panne n'est pas « aucun événement » : l'écran le dit (D100).
  let evenements: Awaited<ReturnType<typeof lireEvenementsComportement>> | "erreur";
  try {
    [donnees, evenements] = await Promise.all([
      lireEffectif(clubId, estResponsable),
      lireEvenementsComportement(clubId).catch(() => "erreur" as const),
    ]);
  } catch (souci) {
    return (
      <Cadre>
        <MessageErreur souci={souci} />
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

  // Les tactiques de l'équipe (D72).
  const [tactiques, compositionLue] =
    equipe === null
      ? [[], null]
      : await Promise.all([
          lireTactiques(equipe.id).catch(() => []),
          compositionInitiale(clubId, equipe.id, joueursEquipe),
        ]);
  let composition: Composition | null = compositionLue;

  // Le dispositif de la tactique active est la formation de la composition.
  const active = tactiques.find((tactique) => tactique.active);
  if (composition !== null && active !== undefined && composition.formation !== active.dispositif) {
    const postesDe = (id: string) => joueursEquipe.find((joueur) => joueur.id === id)?.postes ?? [];
    composition = {
      ...composition,
      formation: active.dispositif,
      lignes: changerFormation(composition.lignes, active.dispositif, postesDe),
    };
  }
  const ongletDemande = (["liste", "tactique", "consignes", "evenements"] as const).find(
    (o) => o === parametres.onglet
  );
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
        evenements={Array.isArray(evenements) ? [...evenements] : evenements}
      />
    </Cadre>
  );
}

async function compositionInitiale(
  clubId: string,
  equipeId: string,
  joueurs: readonly JoueurEffectif[]
): Promise<Composition> {
  const ids = joueurs.map((joueur) => joueur.id);
  const postesDe = (id: string) => joueurs.find((joueur) => joueur.id === id)?.postes ?? [];

  // 1. La composition enregistrée, complétée des arrivées, purgée des départs.
  // Une lecture en échec n'est PAS « aucune composition » : on le marque, pour
  // qu'une proposition ne soit pas enregistrée par-dessus la vraie.
  let illisible = false;
  try {
    const enregistree = await lireCompositionEnregistree(equipeId);
    if (enregistree !== null) {
      const lignes = reconcilier(enregistree.lignes, ids);
      return { ...enregistree, lignes, origine: "enregistree" };
    }
  } catch {
    illisible = true;
  }

  // 2. La feuille du prochain match (sinon du dernier), si des titulaires y sont cochés.
  const { evenements } = await listerEvenements(clubId, { equipeId }).catch(() => ({ evenements: [] }));
  const match = matchDeReference(evenements, aujourdhuiAParis());
  if (match !== null) {
    const feuille = await lireFeuille(match.id).catch(() => []);
    const { titulaires, remplacants } = repartir(joueurs, feuille);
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
      <EnTeteModule module={textes.module.titre} sousTitre={textes.module.sousTitre} />
      {children}
    </main>
  );
}
