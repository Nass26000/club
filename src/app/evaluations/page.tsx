import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { BasePasAJour, ErreurDeLAdresse, MessageErreur } from "@/components/MessagesEtat";
import { CadreEvaluations } from "@/components/OngletsEvaluations";
import { lireClubActif } from "@/lib/club/session";
import { formaterDate, libelleStatutJournee, libelleTypeJournee } from "@/lib/affichage";
import { listerJournees } from "@/lib/evaluation/depot";
import type { Journee } from "@/lib/evaluation/types";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreJournees };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string };

/** E09 — la liste des journées d'évaluation. */
export default async function PageJournees({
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

  let journees: Journee[] = [];
  let basePasAJour = false;
  let souci: unknown = null;

  try {
    const lu = await listerJournees(clubId);
    journees = lu.journees;
    basePasAJour = lu.basePasAJour;
  } catch (probleme) {
    souci = probleme;
  }

  if (souci !== null) return <Cadre><MessageErreur souci={souci} /></Cadre>;
  if (basePasAJour) return <Cadre><BasePasAJour /></Cadre>;

  return (
    <Cadre>
      <ErreurDeLAdresse code={parametres.erreur} />

      <div className="flex gap-3">
        <Link href="/evaluations/nouvelle" className="bouton-principal" data-test="nouvelle-journee">
          {textes.journees.nouvelle}
        </Link>
      </div>

      {journees.length === 0 ? (
        <p className="panneau mt-4 text-sm text-secondaire" data-test="aucune-journee">
          {textes.journees.aucune}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {journees.map((journee) => (
            <li key={journee.id} data-test="ligne-journee">
              <Link href={`/evaluations/${journee.id}`} className="panneau block">
                <p className="font-semibold text-texte" data-test="libelle-journee">
                  {journee.libelle}
                </p>
                <p className="mt-1 text-sm text-secondaire">
                  {formaterDate(journee.date)} · {libelleTypeJournee(journee.type)}
                </p>
                <p
                  className={`mt-2 text-sm ${
                    journee.statut === "publiee" ? "text-accent" : "text-secondaire"
                  }`}
                  data-test="statut-journee"
                >
                  {libelleStatutJournee(journee.statut)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEvaluations onglet="journees" sousTitre={textes.journees.sousTitre}>
      {children}
    </CadreEvaluations>
  );
}
