import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { listerEquipes } from "@/lib/club/depot";
import { estCodeErreurBase } from "@/lib/club/erreurs";
import { lireClubActif } from "@/lib/club/session";
import { creerUnEvenement } from "@/lib/evenements/actions";
import { estTypeEvenement } from "@/lib/evenements/types";
import { messageErreur, messageErreurBase } from "@/lib/messages";
import { personneConnectee } from "@/lib/supabase/serveur";
import { textes } from "@/textes/fr";

export const metadata: Metadata = { title: textes.meta.titreNouvelEvenement };
export const dynamic = "force-dynamic";

type Parametres = { erreur?: string; equipe?: string; type?: string };

/** Créer un entraînement ou un match (`?type=seance` le choisit d'avance). */
export default async function PageNouvelEvenement({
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
  // Programmer est un geste du staff : un joueur qui force l'adresse est renvoyé
  // (et la base refuserait de toute façon l'enregistrement).
  if (contexte.active?.role === "joueur") redirect("/entrainement");

  let equipes;
  try {
    equipes = await listerEquipes(clubId);
  } catch (souci) {
    return (
      <Cadre>
        <p className="message-erreur" data-test="message-erreur">
          {messageErreur(souci)}
        </p>
      </Cadre>
    );
  }

  if (equipes.length === 0) {
    return (
      <Cadre>
        <p className="message-attention" data-test="aucune-equipe">
          {textes.erreurs.aucuneEquipe}
        </p>
      </Cadre>
    );
  }

  return (
    <Cadre>
      {estCodeErreurBase(parametres.erreur) ? (
        <p className="message-erreur mb-4" data-test="message-erreur">
          {messageErreurBase(parametres.erreur)}
        </p>
      ) : null}

      <form
        action={creerUnEvenement}
        className="panneau space-y-4"
        data-test="formulaire-evenement"
      >
        <div>
          <label className="etiquette" htmlFor="type">
            {textes.evenements.champType}
          </label>
          <select
            id="type"
            name="type"
            className="champ"
            defaultValue={estTypeEvenement(parametres.type) ? parametres.type : "seance"}
            data-test="champ-type"
          >
            <option value="seance">{textes.evenements.seance}</option>
            <option value="match">{textes.evenements.match}</option>
          </select>
        </div>

        <div>
          <label className="etiquette" htmlFor="equipeId">
            {textes.evenements.champEquipe}
          </label>
          <select
            id="equipeId"
            name="equipeId"
            className="champ"
            defaultValue={parametres.equipe ?? equipes[0]?.id ?? ""}
            data-test="champ-equipe"
          >
            {equipes.map((equipe) => (
              <option key={equipe.id} value={equipe.id}>
                {equipe.nom}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-3">
          <div className="flex-1">
            <label className="etiquette" htmlFor="date">
              {textes.evenements.champDate}
            </label>
            <input
              id="date"
              name="date"
              type="date"
              className="champ"
              required
              data-test="champ-date"
            />
          </div>
          <div className="flex-1">
            <label className="etiquette" htmlFor="heure">
              {textes.evenements.champHeure}
            </label>
            <input id="heure" name="heure" type="time" className="champ" data-test="champ-heure" />
          </div>
        </div>

        <div>
          <label className="etiquette" htmlFor="lieu">
            {textes.evenements.champLieu}
          </label>
          <input id="lieu" name="lieu" className="champ" maxLength={120} data-test="champ-lieu" />
        </div>

        <div>
          <label className="etiquette" htmlFor="adversaire">
            {textes.evenements.champAdversaire}
          </label>
          <input
            id="adversaire"
            name="adversaire"
            className="champ"
            maxLength={80}
            data-test="champ-adversaire"
          />
        </div>

        <div>
          <label className="etiquette" htmlFor="domicile">
            {textes.evenements.champDomicile}
          </label>
          <select id="domicile" name="domicile" className="champ" defaultValue="">
            <option value="">{textes.evenements.lieuNonPrecise}</option>
            <option value="domicile">{textes.evenements.aDomicile}</option>
            <option value="exterieur">{textes.evenements.aLExterieur}</option>
          </select>
          <p className="mt-1 text-xs text-secondaire">{textes.evenements.champDomicileAide}</p>
        </div>

        <div>
          <label className="etiquette" htmlFor="objectif">
            {textes.evenements.champObjectif}
          </label>
          <textarea
            id="objectif"
            name="objectif"
            className="champ"
            rows={3}
            maxLength={500}
            data-test="champ-objectif"
          />
        </div>

        <button type="submit" className="bouton-principal" data-test="creer-evenement">
          {textes.evenements.creer}
        </button>
      </form>
    </Cadre>
  );
}

function Cadre({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pt-10 pb-28">
      <header className="mb-6">
        <Link href="/calendrier" className="text-sm text-secondaire underline">
          {textes.evenements.titreCalendrier}
        </Link>
        <h1 className="titre-ecran mt-2 text-accent">{textes.evenements.nouveau}</h1>
      </header>
      {children}
    </main>
  );
}
