import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CadreEcran, EnTeteModule } from "@/components/EnTeteModule";
import { BibliothequeExercices } from "@/components/entrainement/BibliothequeExercices";
import { OngletsEntrainement } from "@/components/entrainement/OngletsEntrainement";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { estStaff } from "@/lib/exercices/types";
import { listerMesExercices } from "@/lib/exercices/depot";
import type { Filtre } from "@/lib/exercices/selection";
import { estCategorie, type Exercice } from "@/lib/exercices/types";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreExercices };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; enregistre?: string; supprime?: string; filtre?: string };

/**
 * Entraînement > Exercices (D75) : le catalogue, l'entraînement proposé et les
 * exercices du coach. Staff seulement : un joueur qui force l'adresse revient
 * au programme. Le serveur ne fournit que « Mes exercices » ; tout le reste se
 * joue dans le téléphone.
 */
export default async function PageExercices({
  searchParams,
}: {
  searchParams: Promise<Parametres>;
}) {
  const personne = await personneConnectee();
  if (personne === null) redirect("/connexion");

  const parametres = await searchParams;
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
  if (clubId === null) redirect("/accueil");
  if (!estStaff(contexte.active?.role)) redirect("/entrainement");

  let mesExercices: Exercice[] = [];
  let tablePrete = true;
  let souci: unknown = null;
  try {
    const lus = await listerMesExercices(clubId);
    mesExercices = lus.exercices;
    tablePrete = lus.tablePrete;
  } catch (probleme) {
    souci = probleme;
  }

  const filtreInitial: Filtre =
    parametres.filtre === "mes"
      ? "mes"
      : estCategorie(parametres.filtre)
        ? parametres.filtre
        : "toutes";

  return (
    <Cadre>
      {parametres.enregistre === "1" ? (
        <p className="message-succes mb-4" role="status" data-test="exercice-enregistre">
          {textes.exercices.enregistre}
        </p>
      ) : null}
      {parametres.supprime === "1" ? (
        <p className="message-succes mb-4" role="status" data-test="exercice-supprime">
          {textes.exercices.supprime}
        </p>
      ) : null}
      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}
      {souci === null ? null : (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      )}

      <BibliothequeExercices
        mesExercices={mesExercices}
        tablePrete={tablePrete && souci === null}
        filtreInitial={filtreInitial}
      />
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <CadreEcran>
      <EnTeteModule module={textes.entrainement.titre} sousTitre={textes.exercices.sousTitre} />
      <OngletsEntrainement actif="exercices" />
      {children}
    </CadreEcran>
  );
}
