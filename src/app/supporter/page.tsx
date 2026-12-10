import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { RejoindreSupporter, SupporterPasAJour } from "@/components/supporter/Garde";
import { ongletSupporterDemande, ongletSupporterOuvert } from "@/components/supporter/onglets";
import { lireAcces } from "@/lib/modules/acces";
import { exigerCompteSupporter } from "@/lib/supporter/garde";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSupporter };
export const dynamic = "force-dynamic";

type Parametres = { onglet?: string | string[]; erreur?: string | string[] };

function premier(valeur: string | string[] | undefined): string | undefined {
  return Array.isArray(valeur) ? valeur[0] : valeur;
}

/**
 * L'entrée de l'espace supporter (D87) : un compte est obligatoire (sinon la
 * connexion unique, côté supporter, D102). Le supporter arrive sur le club
 * qu'il suit, à l'onglet demandé (les tuiles du cercle XI passent par ici) ;
 * sans club, il en choisit un. Un onglet fermé par le responsable (D103) :
 * page introuvable, comme son adresse dans l'espace du club.
 */
export default async function PageSupporter({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const parametres = await searchParams;
  const { suivi } = await exigerCompteSupporter("/supporter");
  if (suivi === "pas-a-jour") return <SupporterPasAJour />;
  if (suivi === "non") return <RejoindreSupporter erreur={premier(parametres.erreur)} />;
  if (suivi.clubId === null) redirect("/supporter/choisir");

  // Les anciens onglets (`resultats`, `calendrier`) deviennent `matchs`.
  const demande = premier(parametres.onglet);
  const onglet = ongletSupporterDemande(demande);
  const acces = await lireAcces();
  if (!ongletSupporterOuvert(onglet, acces, suivi.clubId)) notFound();
  redirect(`/supporter/${suivi.clubId}${demande === undefined ? "" : `?onglet=${onglet}`}`);
}
