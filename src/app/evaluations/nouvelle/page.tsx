import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BasePasAJour, ErreurDeLAdresse } from "@/components/MessagesEtat";
import { CadreEvaluations } from "@/components/OngletsEvaluations";
import { lireClubActif } from "@/lib/club/session";
import { enregistrerJournee } from "@/lib/evaluation/actions";
import { estStaffDuClub } from "@/lib/evaluation/depot";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

import { ChampsJournee } from "../ChampsJournee";

export const metadata: Metadata = { title: textes.meta.titreNouvelleJournee };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string };

/** E09 — créer une journée d'évaluation. */
export default async function PageNouvelleJournee({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const parametres = await searchParams;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) return <Cadre><BasePasAJour /></Cadre>;
  if (clubId === null) redirect("/accueil");

  // Écran d'organisation : la base refuserait de toute façon, mais un joueur
  // n'a rien à faire devant un formulaire qui finira par un refus.
  if (!(await estStaffDuClub(clubId))) redirect("/accueil");

  return (
    <Cadre>
      <ErreurDeLAdresse code={parametres.erreur} />

      <form action={enregistrerJournee} className="space-y-4" data-test="formulaire-journee">
        <ChampsJournee />

        <button type="submit" className="bouton-principal" data-test="enregistrer-journee">
          {textes.journees.enregistrer}
        </button>
      </form>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return <CadreEvaluations titre={textes.journees.nouvelle}>{children}</CadreEvaluations>;
}
