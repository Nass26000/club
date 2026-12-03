import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RejoindreSupporter, SupporterPasAJour } from "@/components/supporter/Garde";
import { exigerCompteSupporter } from "@/lib/supporter/garde";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreSupporter };
export const dynamic = "force-dynamic";

const ONGLETS = ["accueil", "actus", "resultats", "calendrier", "classement", "club"] as const;

type Parametres = { onglet?: string | string[]; erreur?: string | string[] };

function premier(valeur: string | string[] | undefined): string | undefined {
  return Array.isArray(valeur) ? valeur[0] : valeur;
}

/**
 * L'entrée de l'espace supporter (D87) : un compte est obligatoire. Le
 * supporter arrive sur le club qu'il suit, à l'onglet demandé (les liens du
 * menu ☰ et du cercle XI passent par ici) ; sans club, il en choisit un.
 */
export default async function PageSupporter({ searchParams }: { searchParams: Promise<Parametres> }) {
  const parametres = await searchParams;
  const { suivi } = await exigerCompteSupporter();
  if (suivi === "pas-a-jour") return <SupporterPasAJour />;
  if (suivi === "non") return <RejoindreSupporter erreur={premier(parametres.erreur)} />;
  if (suivi.clubId === null) redirect("/supporter/choisir");

  const onglet = premier(parametres.onglet);
  const suite = onglet !== undefined && (ONGLETS as readonly string[]).includes(onglet) ? `?onglet=${onglet}` : "";
  redirect(`/supporter/${suivi.clubId}${suite}`);
}
