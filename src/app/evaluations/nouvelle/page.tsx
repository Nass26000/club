import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { libelleTypeJournee } from "@/lib/affichage";
import { enregistrerJournee } from "@/lib/evaluation/actions";
import { estStaffDuClub } from "@/lib/evaluation/depot";
import { TYPES_JOURNEE } from "@/lib/evaluation/types";
import { messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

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

  // Écran d'organisation : la base refuserait de toute façon, mais un joueur
  // n'a rien à faire devant un formulaire qui finira par un refus.
  if (!(await estStaffDuClub(clubId))) redirect("/accueil");

  return (
    <Cadre>
      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      <form action={enregistrerJournee} className="space-y-4" data-test="formulaire-journee">
        <div>
          <label className="etiquette" htmlFor="libelle">
            {textes.journees.champLibelle}
          </label>
          <input
            id="libelle"
            name="libelle"
            type="text"
            required
            maxLength={80}
            className="champ"
          />
        </div>

        <div>
          <label className="etiquette" htmlFor="date">
            {textes.journees.champDate}
          </label>
          <input id="date" name="date" type="date" required className="champ" />
        </div>

        <div>
          <label className="etiquette" htmlFor="type">
            {textes.journees.champType}
          </label>
          <select id="type" name="type" className="champ" defaultValue="retest">
            {TYPES_JOURNEE.map((type) => (
              <option key={type} value={type}>
                {libelleTypeJournee(type)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="etiquette" htmlFor="lieu">
            {textes.journees.champLieu}
          </label>
          <input id="lieu" name="lieu" type="text" maxLength={120} className="champ" />
        </div>

        <div>
          <label className="etiquette" htmlFor="conditions">
            {textes.journees.champConditions}
          </label>
          <textarea
            id="conditions"
            name="conditions"
            rows={3}
            maxLength={500}
            className="champ"
          />
        </div>

        <button type="submit" className="bouton-principal" data-test="enregistrer-journee">
          {textes.journees.enregistrer}
        </button>
      </form>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/evaluations" className="text-sm text-secondaire underline">
          {textes.journees.titre}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.journees.nouvelle}</h1>
      </header>
      {children}
    </main>
  );
}
