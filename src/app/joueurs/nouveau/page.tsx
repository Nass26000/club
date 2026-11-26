import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { FormulaireJoueur } from "@/components/FormulaireJoueur";
import { listerEquipes } from "@/lib/club/depot";
import { estCodeErreurBase, estErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { creerFiche } from "@/lib/joueurs/actions";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreNouveauJoueur };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string };

/** Création d'une fiche joueur (M02-F01). */
export default async function PageNouveauJoueur({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const { erreur } = await searchParams;
  const { clubId, contexte } = await lireClubActif();

  if (contexte.basePasAJour) {
    return (
      <Cadre>
        <p className="message-attention" data-test="base-pas-a-jour">
          {textes.erreurs.basePasAJour}
        </p>
      </Cadre>
    );
  }
  if (clubId === null) redirect("/contexte?erreur=AUCUN_CLUB_ACTIF");

  let equipes;
  try {
    equipes = await listerEquipes(clubId);
  } catch (souci) {
    const pasAJour = estErreurBase(souci) && souci.code === "BASE_PAS_A_JOUR";
    return (
      <Cadre>
        <p
          className={pasAJour ? "message-attention" : "message-erreur"}
          data-test={pasAJour ? "base-pas-a-jour" : "message-erreur"}
        >
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }

  const aujourdhui = new Date().toISOString().slice(0, 10);

  return (
    <Cadre>
      {estCodeErreurBase(erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(erreur)}
        </p>
      ) : null}

      <form action={creerFiche} className="panneau space-y-4" data-test="formulaire-joueur">
        <FormulaireJoueur joueur={null} equipes={equipes} aujourdhui={aujourdhui} />

        <button type="submit" className="bouton-principal" data-test="creer-joueur">
          {textes.fiche.creer}
        </button>
      </form>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/effectif" className="text-sm text-secondaire underline">
          {textes.fiche.retourEffectif}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.fiche.titreNouveau}</h1>
        <p className="mt-1 text-sm text-secondaire">{textes.fiche.sousTitreNouveau}</p>
      </header>
      {children}
    </main>
  );
}
